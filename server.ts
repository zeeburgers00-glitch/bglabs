import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  getCatalogWithAvailability,
  syncCatalogFromRepo,
} from './server/catalog.ts';
import {
  dispatchChatStream,
  executeCompletion,
  fetchLiveProviderModels,
  getRouterStatus,
  probeProviderEndpoint,
  resetRouterMetrics,
  type LlmAttachment,
  type LlmMessage,
} from './server/llmService.ts';
import {
  JARVIS_TOOL_SPECS,
  runVerifiedTool,
} from './server/jarvisSkills.ts';
import { getAllSkills, searchSkills } from './server/skillLibrary.ts';
import { getKnowledgeSummary, searchKnowledgeRepos } from './server/agentKnowledge.ts';
import { getConnectorsWithStatus, verifyConnector } from './server/connectors.ts';
import { dealHallmarkThemes, getHallmarkThemes } from './server/hallmarkSkill.ts';
import { getMediaCapabilities, searchPexelsMedia } from './server/mediaService.ts';
import {
  fetchWebPage,
  researchWebBackground,
  searchWebBackground,
} from './server/browserTool.ts';
import type { ActiveConnectorPayload, RouterTask } from './src/types.ts';
import { createJarvisPlan } from './server/core/taskPlanner.ts';
import { evaluateJarvisPermission } from './server/core/permissionPolicy.ts';
import { listAgentProfiles, getAgentProfile } from './server/core/agentFactory.ts';
import { listAuditEvents, recordAuditEvent } from './server/core/auditLog.ts';
import { TaskExecutionEngine } from './server/core/taskExecution.ts';
import { listWorkflowTemplates, getWorkflowTemplate } from './server/core/workflowRegistry.ts';

const jarvisExecutionEngine = new TaskExecutionEngine(200);

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

interface ChatRequestBody {
  providerId?: string;
  modelId?: string;
  mode?: 'agent' | 'chat';
  task?: RouterTask;
  systemPrompt?: string;
  activeConnectors?: ActiveConnectorPayload[];
  messages?: LlmMessage[];
  attachment?: LlmAttachment | null;
}

const VALID_TASKS = new Set<RouterTask>(['assistant', 'fusion', 'coding', 'research', 'quick']);
function parseTask(val: unknown): RouterTask {
  return typeof val === 'string' && VALID_TASKS.has(val as RouterTask)
    ? (val as RouterTask)
    : 'assistant';
}

function sendSse(res: Response, event: string, data: unknown) {
  if (res.writableEnded) return;
  res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

function parseValidMessages(raw: unknown): LlmMessage[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (m): m is LlmMessage =>
        Boolean(m) &&
        (m.role === 'user' || m.role === 'assistant') &&
        typeof m.content === 'string' &&
        m.content.trim().length > 0,
    )
    .map((m) => ({ role: m.role, content: m.content }));
}

function parseValidAttachment(raw: ChatRequestBody['attachment']): LlmAttachment | null {
  if (
    raw &&
    typeof raw.mimeType === 'string' &&
    raw.mimeType.startsWith('image/') &&
    typeof raw.data === 'string' &&
    raw.data.length > 0 &&
    raw.data.length < 7_000_000
  ) {
    return { mimeType: raw.mimeType, data: raw.data };
  }
  return null;
}

function parseValidConnectors(raw: unknown): ActiveConnectorPayload[] {
  if (!Array.isArray(raw)) return [];
  const out: ActiveConnectorPayload[] = [];
  for (const item of raw.slice(0, 20)) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Partial<ActiveConnectorPayload>;
    if (typeof obj.id !== 'string' || typeof obj.name !== 'string') continue;
    out.push({
      id: obj.id.slice(0, 64),
      name: obj.name.slice(0, 60),
      category: typeof obj.category === 'string' ? obj.category.slice(0, 40) : 'Custom',
      description: typeof obj.description === 'string' ? obj.description.slice(0, 200) : '',
      capabilities: Array.isArray(obj.capabilities)
        ? obj.capabilities
            .filter((c): c is string => typeof c === 'string')
            .slice(0, 6)
            .map((c) => c.slice(0, 40))
        : [],
      envKeys: Array.isArray(obj.envKeys)
        ? obj.envKeys
            .filter((k): k is string => typeof k === 'string' && /^[A-Z0-9_]{1,64}$/.test(k))
            .slice(0, 6)
        : [],
      configured: Boolean(obj.configured),
    });
  }
  return out;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '10mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  // JARVIS Core v1: bounded task planning with approval-aware risk classification.
  app.post('/api/jarvis/core/plan', (req: Request, res: Response) => {
    try {
      const plan = createJarvisPlan(req.body?.goal);
      res.status(200).json({ ok: true, plan });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Invalid task goal.';
      res.status(400).json({ ok: false, error: message });
    }
  });

  app.post('/api/jarvis/core/permission-check', (req: Request, res: Response) => {
    const body = req.body ?? {};
    const capabilities = new Set(['reason', 'research', 'coding', 'file', 'browser', 'security', 'communication']);
    if (typeof body.capability !== 'string' || !capabilities.has(body.capability)) {
      res.status(400).json({ ok: false, error: 'A valid capability is required.' });
      return;
    }
    if (typeof body.action !== 'string') {
      res.status(400).json({ ok: false, error: 'action must be a string.' });
      return;
    }
    const result = evaluateJarvisPermission({
      capability: body.capability,
      action: body.action,
      risk: body.risk === 'low' || body.risk === 'medium' || body.risk === 'high' ? body.risk : undefined,
      targetOwnedOrAuthorized: body.targetOwnedOrAuthorized === true,
    });
    recordAuditEvent({
      actor: 'api-user',
      action: body.action.slice(0, 160),
      resource: body.capability,
      outcome: result.decision === 'allow' ? 'allowed' : result.decision === 'deny' ? 'denied' : 'approval_required',
    });
    res.json({ ok: true, permission: result });
  });

  app.get('/api/jarvis/core/agents', (req: Request, res: Response) => {
    const query = typeof req.query.q === 'string' ? req.query.q : '';
    const category = typeof req.query.category === 'string' ? req.query.category : '';
    const limit = Number(req.query.limit ?? 50);
    const offset = Number(req.query.offset ?? 0);
    res.json(listAgentProfiles({ query, category, limit, offset }));
  });

  app.get('/api/jarvis/core/agents/:id', (req: Request, res: Response) => {
    const profile = getAgentProfile(String(req.params.id || ''));
    if (!profile) {
      res.status(404).json({ ok: false, error: 'Agent profile not found.' });
      return;
    }
    res.json({ ok: true, agent: profile });
  });

  app.get('/api/jarvis/core/workflows', (req: Request, res: Response) => {
    const query = typeof req.query.q === 'string' ? req.query.q : '';
    res.json(listWorkflowTemplates(query));
  });

  app.get('/api/jarvis/core/workflows/:id', (req: Request, res: Response) => {
    const workflow = getWorkflowTemplate(String(req.params.id || ''));
    if (!workflow) {
      res.status(404).json({ ok: false, error: 'Workflow template not found.' });
      return;
    }
    res.json({ ok: true, workflow });
  });

  app.get('/api/jarvis/core/audit', (req: Request, res: Response) => {
    const limit = Number(req.query.limit ?? 100);
    res.json({ events: listAuditEvents(Number.isFinite(limit) ? limit : 100) });
  });

  app.get('/api/jarvis/core/status', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      core: 'task-planner-v1',
      execution: 'planning-only',
      approvalRequiredFor: ['external actions', 'destructive actions', 'file operations', 'communication'],
      maxPlanSteps: 8,
    });
  });

  app.get('/api/providers', (_req: Request, res: Response) => {
    res.json(getCatalogWithAvailability());
  });

  app.post('/api/catalog/sync', async (_req: Request, res: Response) => {
    const result = await syncCatalogFromRepo();
    res.json({
      ...result,
      ...getCatalogWithAvailability(),
    });
  });

  // Live Multi-Provider AI Router task plans, quotas, and cooldowns
  app.get('/api/router/status', (_req: Request, res: Response) => {
    res.json(getRouterStatus());
  });

  app.post('/api/router/reset', (_req: Request, res: Response) => {
    resetRouterMetrics();
    res.json(getRouterStatus());
  });

  // Unified white-labeled specialist skill library & verified pure-text tools
  app.get('/api/skills', (req: Request, res: Response) => {
    const query = typeof req.query.q === 'string' ? req.query.q : '';
    const category = typeof req.query.category === 'string' ? req.query.category : '';
    const limit = Number(req.query.limit ?? 48);
    const offset = Number(req.query.offset ?? 0);
    res.json(
      searchSkills({
        query,
        category,
        limit: Number.isFinite(limit) ? limit : 48,
        offset: Number.isFinite(offset) ? offset : 0,
      }),
    );
  });

  app.get('/api/jarvis/agents', (_req: Request, res: Response) => {
    const all = getAllSkills();
    res.json({ agents: all, total: all.length });
  });

  app.get('/api/jarvis/tools', (_req: Request, res: Response) => {
    res.json({ tools: JARVIS_TOOL_SPECS });
  });

  app.post('/api/jarvis/tools/run', (req: Request, res: Response) => {
    const toolId = req.body && typeof req.body.toolId === 'string' ? req.body.toolId.trim() : '';
    const inputText =
      req.body && typeof req.body.inputText === 'string' ? req.body.inputText : '';
    if (!toolId) {
      res.status(400).json({ error: 'toolId is required.' });
      return;
    }
    const outcome = runVerifiedTool(toolId, inputText);
    if (!outcome.ok) {
      res.status(400).json(outcome);
      return;
    }
    res.json(outcome);
  });

  // Server-side indexed agent knowledge (YouTube, Image, Video, Editing, Voice, MCP/Skills)
  app.get('/api/knowledge/summary', (_req: Request, res: Response) => {
    res.json(getKnowledgeSummary());
  });

  app.post('/api/knowledge/search', (req: Request, res: Response) => {
    const query = req.body && typeof req.body.query === 'string' ? req.body.query : '';
    const rawLimit = req.body && typeof req.body.limit === 'number' ? req.body.limit : 25;
    const limit = Math.max(1, Math.min(100, Math.floor(rawLimit)));
    res.json({ repos: searchKnowledgeRepos(query, limit) });
  });

  // Built-in Connectors & Plugins catalog with server env readiness booleans (never secret values)
  app.get('/api/connectors', (_req: Request, res: Response) => {
    res.json(getConnectorsWithStatus());
  });

  app.post('/api/connectors/:id/verify', async (req: Request, res: Response) => {
    const id = String(req.params.id || '').trim();
    const result = await verifyConnector(id);
    res.json(result);
  });

  // Free watermark-free HD stock/avatar video & photo search via Pexels API
  app.get('/api/media/status', (_req: Request, res: Response) => {
    res.json(getMediaCapabilities());
  });

  app.post('/api/media/pexels', async (req: Request, res: Response) => {
    const query = req.body && typeof req.body.query === 'string' ? req.body.query : '';
    const type = req.body && req.body.type === 'photos' ? 'photos' : 'videos';
    const orientation =
      req.body &&
      (req.body.orientation === 'portrait' ||
        req.body.orientation === 'landscape' ||
        req.body.orientation === 'square')
        ? req.body.orientation
        : undefined;
    const perPage = req.body && typeof req.body.perPage === 'number' ? req.body.perPage : 6;
    const result = await searchPexelsMedia({ query, type, orientation, perPage });
    res.status(result.ok ? 200 : result.configured ? 502 : 400).json(result);
  });

  // Safe public web page reader for Browser Control
  app.post('/api/browser/fetch', async (req: Request, res: Response) => {
    const url = req.body && typeof req.body.url === 'string' ? req.body.url.trim() : '';
    if (!url) {
      res.status(400).json({ ok: false, error: 'URL is required.' });
      return;
    }
    const result = await fetchWebPage(url);
    res.status(result.ok ? 200 : 400).json(result);
  });

  // Live background browser web search
  app.post('/api/browser/search', async (req: Request, res: Response) => {
    const query = req.body && typeof req.body.query === 'string' ? req.body.query.trim() : '';
    const maxResults =
      req.body && typeof req.body.maxResults === 'number' ? req.body.maxResults : 6;
    if (!query) {
      res.status(400).json({ ok: false, error: 'Search query is required.' });
      return;
    }
    const result = await searchWebBackground(query, maxResults);
    res.status(result.ok ? 200 : 502).json(result);
  });

  // Autonomous background multi-page research (search + read top public pages in parallel)
  app.post('/api/browser/research', async (req: Request, res: Response) => {
    const query = req.body && typeof req.body.query === 'string' ? req.body.query.trim() : '';
    const maxPages =
      req.body && typeof req.body.maxPages === 'number' ? req.body.maxPages : 3;
    if (!query) {
      res.status(400).json({ ok: false, error: 'Research query is required.' });
      return;
    }
    const result = await researchWebBackground(query, maxPages);
    res.status(result.ok ? 200 : 502).json(result);
  });

  // Design theme 50-theme catalog & dealer
  app.get('/api/hallmark/themes', (_req: Request, res: Response) => {
    const themes = getHallmarkThemes();
    res.json({ count: themes.length, themes });
  });

  app.post('/api/hallmark/deal', (req: Request, res: Response) => {
    const prompt = req.body && typeof req.body.prompt === 'string' ? req.body.prompt : '';
    res.json({ themes: dealHallmarkThemes(prompt, 3) });
  });

  // Live latency/reachability probe across allowlisted free LLM providers
  app.post('/api/providers/probe', async (req: Request, res: Response) => {
    const providerId =
      req.body && typeof req.body.providerId === 'string' ? req.body.providerId.trim() : '';

    if (providerId) {
      const result = await probeProviderEndpoint(providerId);
      res.json({ results: [result] });
      return;
    }

    const readyProviders = getCatalogWithAvailability().providers.filter((p) => p.available);
    const results = await Promise.all(
      readyProviders.slice(0, 8).map((p) => probeProviderEndpoint(p.id)),
    );
    res.json({ results });
  });

  // Live model discovery from an allowlisted OpenAI-compatible provider's /models route
  app.get('/api/providers/:providerId/models', async (req: Request, res: Response) => {
    const providerId = String(req.params.providerId || '').trim();
    const result = await fetchLiveProviderModels(providerId);
    res.json(result);
  });

  // Non-streaming completion endpoint backed by the unified LLM service
  app.post('/api/complete', async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as ChatRequestBody;
    const providerId = typeof body.providerId === 'string' ? body.providerId : 'auto';
    const modelId = typeof body.modelId === 'string' ? body.modelId : 'gemini-helium';
    const mode = body.mode === 'agent' ? 'agent' : 'chat';
    const messages = parseValidMessages(body.messages);

    if (messages.length === 0) {
      res.status(400).json({ error: 'At least one non-empty message is required.' });
      return;
    }

    const result = await executeCompletion({
      providerId,
      modelId,
      mode,
      task: parseTask(body.task),
      systemPrompt: body.systemPrompt,
      messages,
    });

    if (!result.ok) {
      res.status(502).json({ error: result.error || 'Upstream provider error.' });
      return;
    }
    res.json(result);
  });

  // Streaming SSE chat endpoint supporting direct model switching and Auto Free Router fallback
  app.post('/api/chat', async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as ChatRequestBody;
    const providerId = typeof body.providerId === 'string' ? body.providerId : 'gemini';
    const modelId = typeof body.modelId === 'string' ? body.modelId : 'gemini-helium';
    const mode = body.mode === 'agent' ? 'agent' : 'chat';
    const task = parseTask(body.task);
    const messages = parseValidMessages(body.messages);

    if (messages.length === 0) {
      res.status(400).json({ error: 'At least one non-empty message is required.' });
      return;
    }

    const attachment = parseValidAttachment(body.attachment);

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const abortController = new AbortController();
    req.on('close', () => {
      if (!res.writableEnded) abortController.abort();
    });

    try {
      await dispatchChatStream(
        {
          providerId,
          modelId,
          mode,
          task,
          systemPrompt: body.systemPrompt,
          activeConnectors: parseValidConnectors(body.activeConnectors),
          messages,
          attachment,
          abortSignal: abortController.signal,
        },
        {
          onTrace: (step) => sendSse(res, 'trace', step),
          onThought: (text) => sendSse(res, 'thought', { text }),
          onDelta: (text) => sendSse(res, 'delta', { text }),
          onMedia: (items) => sendSse(res, 'media', { items }),
          onDone: (meta) => sendSse(res, 'done', meta),
          onError: (err) => sendSse(res, 'error', err),
        },
      );
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unexpected server error while generating reply.';
      sendSse(res, 'error', {
        message,
        retryWithGemini: providerId !== 'gemini',
      });
    } finally {
      if (!res.writableEnded) {
        res.end();
      }
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Prism server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
