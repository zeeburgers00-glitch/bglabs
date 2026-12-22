import { GoogleGenAI } from '@google/genai';
import {
  findProviderDef,
  getCatalogWithAvailability,
  registerLiveModels,
  type CatalogProviderDef,
} from './catalog.ts';
import { detectEmotion, getToneInstruction } from './emotion.ts';
import { getKnowledgeSummary, retrieveAgentKnowledge } from './agentKnowledge.ts';
import { retrieveHallmarkContext } from './hallmarkSkill.ts';
import { AGENT_TOOL_DECLARATIONS, executeAgentTool } from './agentTools.ts';
import { autoMatchSkillsForPrompt, getAllSkills } from './skillLibrary.ts';
import type { ChatMediaItem } from './mediaService.ts';
import type {
  ActiveConnectorPayload,
  ModelEntry,
  ProviderUsageMetrics,
  RouterStatusResponse,
  RouterTask,
  RouterTaskPlan,
  TraceStep,
} from '../src/types.ts';

export interface LlmMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface LlmAttachment {
  mimeType: string;
  data: string;
}

export interface LlmStreamCallbacks {
  onTrace: (step: TraceStep) => void;
  onThought: (text: string) => void;
  onDelta: (text: string) => void;
  onMedia?: (items: ChatMediaItem[]) => void;
  onDone: (meta: {
    durationMs: number;
    estimatedTokens: number;
    providerId: string;
    modelId: string;
  }) => void;
  onError: (err: { message: string; retryWithGemini: boolean }) => void;
}

export interface ProviderProbeResult {
  providerId: string;
  reachable: boolean;
  status: 'online' | 'error' | 'unconfigured';
  latencyMs: number | null;
  httpStatus?: number;
  message: string;
  checkedAt: number;
}

interface InternalMetric {
  requests: number;
  successes: number;
  failures: number;
  rateLimits429: number;
  estimatedTokens: number;
  totalLatencyMs: number;
  lastUsedAt: number | null;
  lastError: string | null;
  cooldownUntil: number | null;
}

interface RouteHop {
  providerId: string;
  modelId: string;
}

// Task-aware routing priority chains across awesome-free-llm-apis providers
const TASK_CHAINS: Record<
  RouterTask,
  { label: string; description: string; chain: RouteHop[] }
> = {
  assistant: {
    label: 'Main Assistant',
    description: 'Best available reasoning & general-purpose model with automatic backup.',
    chain: [
      { providerId: 'gemini', modelId: 'gemini-helium' },
      { providerId: 'openai', modelId: 'gpt-4.1' },
      { providerId: 'xai', modelId: 'grok-3' },
      { providerId: 'groq', modelId: 'openai/gpt-oss-120b' },
      { providerId: 'sambanova', modelId: 'Meta-Llama-3.3-70B-Instruct' },
      { providerId: 'ovhcloud', modelId: 'Llama-3.3-70B-Instruct' },
      { providerId: 'llm7', modelId: 'default' },
      { providerId: 'openrouter', modelId: 'meta-llama/llama-3.3-70b-instruct:free' },
      { providerId: 'cohere', modelId: 'command-a-03-2025' },
      { providerId: 'zai', modelId: 'glm-4-flash' },
    ],
  },
  fusion: {
    label: 'Multi-Model Fusion',
    description: 'Queries multiple ready AI models in parallel and synthesizes one stronger answer.',
    chain: [
      { providerId: 'openai', modelId: 'gpt-4.1' },
      { providerId: 'xai', modelId: 'grok-3' },
      { providerId: 'perplexity', modelId: 'sonar-pro' },
      { providerId: 'groq', modelId: 'meta-llama/llama-4-maverick-17b-128e-instruct' },
      { providerId: 'sambanova', modelId: 'Meta-Llama-3.3-70B-Instruct' },
      { providerId: 'together', modelId: 'meta-llama/Llama-3.3-70B-Instruct-Turbo' },
      { providerId: 'ovhcloud', modelId: 'Llama-3.3-70B-Instruct' },
      { providerId: 'llm7', modelId: 'default' },
      { providerId: 'mistral', modelId: 'mistral-small-latest' },
      { providerId: 'openrouter', modelId: 'meta-llama/llama-3.3-70b-instruct:free' },
      { providerId: 'gemini', modelId: 'gemini-helium' },
    ],
  },
  coding: {
    label: 'Coding Agent',
    description: 'Prioritizes code-specialized and high-precision instruction models.',
    chain: [
      { providerId: 'gemini', modelId: 'gemini-helium' },
      { providerId: 'openai', modelId: 'gpt-4.1' },
      { providerId: 'xai', modelId: 'grok-3' },
      { providerId: 'groq', modelId: 'openai/gpt-oss-120b' },
      { providerId: 'ovhcloud', modelId: 'Qwen2.5-Coder-32B-Instruct' },
      { providerId: 'llm7', modelId: 'codestral-2501' },
      { providerId: 'mistral', modelId: 'codestral-latest' },
      { providerId: 'openrouter', modelId: 'qwen/qwen-2.5-coder-32b-instruct:free' },
      { providerId: 'cloudflare', modelId: '@cf/qwen/qwen2.5-coder-32b-instruct' },
    ],
  },
  research: {
    label: 'Research Agent',
    description: 'Routes to long-context, web-grounded, and deep reasoning endpoints.',
    chain: [
      { providerId: 'perplexity', modelId: 'sonar-pro' },
      { providerId: 'gemini', modelId: 'gemini-helium' },
      { providerId: 'openai', modelId: 'o3-mini' },
      { providerId: 'xai', modelId: 'grok-3' },
      { providerId: 'groq', modelId: 'deepseek-r1-distill-llama-70b' },
      { providerId: 'sambanova', modelId: 'DeepSeek-R1' },
      { providerId: 'ovhcloud', modelId: 'DeepSeek-R1-Distill-Llama-70B' },
      { providerId: 'openrouter', modelId: 'deepseek/deepseek-r1:free' },
      { providerId: 'cloudflare', modelId: '@cf/deepseek-ai/deepseek-r1-distill-qwen-32b' },
      { providerId: 'deepseek', modelId: 'deepseek-reasoner' },
      { providerId: 'llm7', modelId: 'default' },
    ],
  },
  quick: {
    label: 'Quick Tasks',
    description: 'Targets ultra-low-latency lightweight models for rapid replies.',
    chain: [
      { providerId: 'groq', modelId: 'meta-llama/llama-4-scout-17b-16e-instruct' },
      { providerId: 'cerebras', modelId: 'llama3.1-8b' },
      { providerId: 'gemini', modelId: 'gemini-3.5-flash-lite' },
      { providerId: 'openai', modelId: 'gpt-4.1-mini' },
      { providerId: 'llm7', modelId: 'fast' },
      { providerId: 'ovhcloud', modelId: 'Mistral-Small-3.1-24B-Instruct-2503' },
      { providerId: 'zai', modelId: 'glm-4-flashx' },
    ],
  },
};

const COOLDOWN_MS_ON_429 = 60_000;
const metricsMap = new Map<string, InternalMetric>();
let totalFailovers = 0;

function getOrCreateMetric(providerId: string): InternalMetric {
  let m = metricsMap.get(providerId);
  if (!m) {
    m = {
      requests: 0,
      successes: 0,
      failures: 0,
      rateLimits429: 0,
      estimatedTokens: 0,
      totalLatencyMs: 0,
      lastUsedAt: null,
      lastError: null,
      cooldownUntil: null,
    };
    metricsMap.set(providerId, m);
  }
  return m;
}

function recordAttemptSuccess(providerId: string, latencyMs: number, tokens: number) {
  const m = getOrCreateMetric(providerId);
  m.requests += 1;
  m.successes += 1;
  m.totalLatencyMs += latencyMs;
  m.estimatedTokens += tokens;
  m.lastUsedAt = Date.now();
  m.lastError = null;
  m.cooldownUntil = null;
}

function recordAttemptFailure(providerId: string, error: string, status?: number) {
  const m = getOrCreateMetric(providerId);
  m.requests += 1;
  m.failures += 1;
  m.lastUsedAt = Date.now();
  m.lastError = error.slice(0, 180);
  if (status === 429) {
    m.rateLimits429 += 1;
    m.cooldownUntil = Date.now() + COOLDOWN_MS_ON_429;
  }
}

export function resetRouterMetrics() {
  metricsMap.clear();
  totalFailovers = 0;
}

function isInCooldown(providerId: string): boolean {
  const m = metricsMap.get(providerId);
  if (!m?.cooldownUntil) return false;
  if (Date.now() >= m.cooldownUntil) {
    m.cooldownUntil = null;
    return false;
  }
  return true;
}

function resolveBaseUrl(def: CatalogProviderDef): string | null {
  if (def.id === 'cloudflare') {
    const accountId = process.env.CLOUDFLARE_ACCOUNT_ID?.trim() ?? '';
    if (!accountId || !/^[a-zA-Z0-9_-]+$/.test(accountId)) return null;
    return `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/v1`;
  }
  return def.baseUrl.replace(/\/+$/, '');
}

function isProviderReady(def: CatalogProviderDef): boolean {
  if (def.keyless) return true;
  if (def.id === 'cloudflare') {
    return Boolean(
      process.env.CLOUDFLARE_API_TOKEN?.trim() &&
        process.env.CLOUDFLARE_ACCOUNT_ID?.trim() &&
        /^[a-zA-Z0-9_-]+$/.test(process.env.CLOUDFLARE_ACCOUNT_ID.trim()),
    );
  }
  if (!def.envKey) return false;
  return Boolean(process.env[def.envKey]?.trim());
}

export function getRouterStatus(): RouterStatusResponse {
  const { providers } = getCatalogWithAvailability();
  const providerById = new Map(providers.map((p) => [p.id, p]));

  const plans: RouterTaskPlan[] = (Object.keys(TASK_CHAINS) as RouterTask[]).map((task) => {
    const cfg = TASK_CHAINS[task];
    return {
      task,
      label: cfg.label,
      description: cfg.description,
      chain: cfg.chain.map((hop) => {
        const p = providerById.get(hop.providerId);
        const m = p?.models.find((item) => item.id === hop.modelId);
        return {
          providerId: hop.providerId,
          providerName: p?.name ?? hop.providerId,
          modelId: hop.modelId,
          modelName: m?.name ?? hop.modelId,
          available: Boolean(p?.available),
          inCooldown: isInCooldown(hop.providerId),
        };
      }),
    };
  });

  const metrics: ProviderUsageMetrics[] = providers.map((p) => {
    const m = metricsMap.get(p.id);
    const activeCooldown = m?.cooldownUntil && m.cooldownUntil > Date.now() ? m.cooldownUntil : null;
    return {
      providerId: p.id,
      providerName: p.name,
      available: p.available,
      source: p.source,
      requests: m?.requests ?? 0,
      successes: m?.successes ?? 0,
      failures: m?.failures ?? 0,
      rateLimits429: m?.rateLimits429 ?? 0,
      estimatedTokens: m?.estimatedTokens ?? 0,
      avgLatencyMs:
        m && m.successes > 0 ? Math.round(m.totalLatencyMs / m.successes) : null,
      lastUsedAt: m?.lastUsedAt ?? null,
      lastError: m?.lastError ?? null,
      cooldownUntil: activeCooldown,
    };
  });

  const totals = metrics.reduce(
    (acc, item) => {
      acc.requests += item.requests;
      acc.rateLimits429 += item.rateLimits429;
      acc.estimatedTokens += item.estimatedTokens;
      return acc;
    },
    { requests: 0, failovers: totalFailovers, rateLimits429: 0, estimatedTokens: 0 },
  );

  return { plans, metrics, totals };
}

// Shared server-side Gemini SDK client
const geminiClient = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

export function estimateTokens(text: string): number {
  return Math.max(1, Math.round(text.length / 4));
}

export function buildSystemInstruction(
  mode: 'agent' | 'chat',
  task?: RouterTask,
  customPrompt?: string,
): string {
  if (customPrompt && customPrompt.trim()) {
    return customPrompt.trim().slice(0, 2000);
  }
  const taskHint =
    task === 'coding'
      ? 'Focus on clean, production-grade code with concise explanations and properly labeled fenced code blocks.'
      : task === 'research'
        ? 'Provide thorough, well-structured analysis, compare trade-offs, and cite assumptions clearly.'
        : task === 'quick'
          ? 'Keep the response brief, direct, and easy to scan.'
          : task === 'fusion'
            ? 'You are the final synthesizer combining perspectives from multiple AI models into one clear, accurate, decisive response. Keep the strongest insights, resolve contradictions, and avoid mentioning raw internal prompts.'
            : '';
  const _repoTotal = getKnowledgeSummary().totalUniqueRepos;
  void _repoTotal;
  const skillTotal = getAllSkills().length;
  if (mode === 'agent') {
    return [
      'You are Prism, an autonomous multi-step AI Super Agent inside a creator & developer workspace.',
      `You command an internal library of ${skillTotal} specialist agents & skills across 18 domains (Core, YouTube, Media & Video, Avatars & Voice, Image & Design, Engineering, Multi-Agent Systems, MCP & Integrations, Automation, Commerce, Business, Finance & Trading, Security & Governance, Web & Scraping, Memory & RAG, Science & Specialists, Specialist Skills, Learning & Guides). Call search_agent_skills whenever you want deeper domain playbooks before answering.`,
      'You have 12 live autonomous workspace tools: search_web_background (search the live web), research_web_topic (autonomous multi-page background browser research), browse_web_page (safely read any public https:// URL), run_workspace_tool (7 verified text utilities), search_pexels_media (real watermark-free HD avatar/B-roll video clips & photos), search_agent_skills (all specialists), search_architecture_blueprints, deal_design_themes (50 editorial design themes), check_connector_status, verify_connector_live, search_github (read-only repository/issue search when GitHub is enabled), and list_vercel_deployments (read-only deployment status when Vercel is enabled).',
      'Use tools proactively whenever they genuinely help fulfill the request. Do not expose raw internal repository URLs or watermarks unless specifically requested.',
      'For complex requests, break the goal into steps, use only relevant tools, check tool results before drawing conclusions, and recover from retryable failures. Clearly report skipped or failed steps. Ask for explicit confirmation before any destructive or externally visible action, and never claim an action succeeded unless a tool confirms it.',
      'Whenever you provide code, FFmpeg commands, Remotion components, workflow JSON, PowerShell scripts, or templates, put them in properly labeled fenced markdown code blocks so the workspace can save them as files.',
      taskHint,
      'Be honest about what runs on a cloud server versus a user PC (direct Windows PowerShell requires the user running the local companion bridge on their PC), and never invent credentials, fake models, or fake media links.',
    ]
      .filter(Boolean)
      .join(' ');
  }
  return ['You are Prism, a clear, thoughtful, and concise AI assistant.', taskHint]
    .filter(Boolean)
    .join(' ');
}

function extractThoughtText(summary: unknown): string {
  if (typeof summary === 'string') return summary;
  if (Array.isArray(summary)) {
    return summary
      .filter(
        (item): item is { type: string; text?: string } =>
          Boolean(item) && typeof item === 'object' && (item as { type?: string }).type === 'text',
      )
      .map((item) => item.text ?? '')
      .join('');
  }
  return '';
}

function waitMs(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    const t = setTimeout(resolve, ms);
    signal.addEventListener(
      'abort',
      () => {
        clearTimeout(t);
        resolve();
      },
      { once: true },
    );
  });
}

async function streamGemini(
  modelId: string,
  messages: LlmMessage[],
  systemInstruction: string,
  attachment: LlmAttachment | null,
  startTime: number,
  abortSignal: AbortSignal,
  callbacks: LlmStreamCallbacks,
  enableTools = false,
  enabledConnectorIds: string[] = [],
): Promise<{ ok: boolean; error?: string; status?: number }> {
  if (!process.env.GEMINI_API_KEY?.trim()) {
    return { ok: false, error: 'GEMINI_API_KEY is not set in Settings > Secrets.', status: 401 };
  }

  const allowedGeminiModels = new Set(['gemini-helium', 'gemini-3.5-flash-lite']);
  const safeModel = allowedGeminiModels.has(modelId) ? modelId : 'gemini-helium';

  callbacks.onTrace({
    id: 'route-gemini',
    label: 'Connected to Google Gemini',
    detail: enableTools ? `${safeModel} · Autonomous tools active` : safeModel,
    status: 'running',
    kind: 'route',
  });

  const recent = messages.slice(-16);
  const lastIndex = recent.length - 1;
  const inputSteps: Array<
    | {
        type: 'user_input';
        content: Array<{ type: 'text'; text: string } | { type: 'image'; mime_type: string; data: string }>;
      }
    | { type: 'model_output'; content: Array<{ type: 'text'; text: string }> }
  > = [];

  for (let i = 0; i < recent.length; i++) {
    const msg = recent[i];
    const cleanContent = msg.content.slice(0, 24000);
    if (msg.role === 'user') {
      const blocks: Array<
        { type: 'text'; text: string } | { type: 'image'; mime_type: string; data: string }
      > = [];
      if (i === lastIndex && attachment?.data && attachment.mimeType.startsWith('image/')) {
        blocks.push({
          type: 'image',
          mime_type: attachment.mimeType,
          data: attachment.data,
        });
      }
      blocks.push({ type: 'text', text: cleanContent });
      inputSteps.push({ type: 'user_input', content: blocks });
    } else {
      inputSteps.push({ type: 'model_output', content: [{ type: 'text', text: cleanContent }] });
    }
  }

  const simpleInput =
    inputSteps.length === 1 && inputSteps[0].type === 'user_input' && inputSteps[0].content.length === 1
      ? (inputSteps[0].content[0] as { type: 'text'; text: string }).text
      : inputSteps;

  try {
    // Autonomous Agent Tool Loop (stateless store: false with step replay, max 3 rounds)
    if (enableTools) {
      let currentInput: unknown = inputSteps;
      let totalText = '';
      const MAX_TOOL_ROUNDS = 3;

      for (let round = 0; round <= MAX_TOOL_ROUNDS; round++) {
        if (abortSignal.aborted) break;

        const interaction = await geminiClient.interactions.create({
          model: safeModel,
          input: currentInput as never,
          system_instruction: systemInstruction,
          tools: AGENT_TOOL_DECLARATIONS as never,
          store: false,
        });

        if (round === 0) {
          callbacks.onTrace({
            id: 'route-gemini',
            label: 'Connected to Google Gemini',
            detail: `${safeModel} · Autonomous tools active`,
            status: 'done',
            durationMs: Date.now() - startTime,
            kind: 'route',
          });
        }

        const steps = Array.isArray(interaction.steps) ? interaction.steps : [];
        const functionCalls = steps.filter(
          (step): step is Extract<(typeof steps)[number], { type: 'function_call' }> =>
            Boolean(step) && step.type === 'function_call',
        );

        if (functionCalls.length === 0 || round === MAX_TOOL_ROUNDS) {
          totalText = interaction.output_text ?? '';
          if (totalText) {
            callbacks.onDelta(totalText);
          }
          break;
        }

        const resultSteps: Array<{
          type: 'function_result';
          call_id: string;
          name: string;
          result: string;
        }> = [];

        for (const call of functionCalls) {
          const traceId = `tool-${call.id || call.name}-${round}`;
          callbacks.onTrace({
            id: traceId,
            label: `Running ${call.name}...`,
            status: 'running',
            kind: 'request',
          });

          const outcome = await executeAgentTool(call.name, call.arguments, enabledConnectorIds);

          if (outcome.mediaItems && outcome.mediaItems.length > 0) {
            callbacks.onMedia?.(outcome.mediaItems);
          }

          callbacks.onTrace({
            id: traceId,
            label: outcome.traceLabel,
            detail: outcome.traceDetail,
            status: 'done',
            kind: 'request',
          });

          resultSteps.push({
            type: 'function_result',
            call_id: call.id,
            name: call.name,
            result: JSON.stringify(outcome.output),
          });
        }

        currentInput = [
          ...(Array.isArray(currentInput) ? currentInput : inputSteps),
          ...steps,
          ...resultSteps,
        ];
      }

      const durationMs = Date.now() - startTime;
      const estTokens = estimateTokens(totalText);
      recordAttemptSuccess('gemini', durationMs, estTokens);

      callbacks.onTrace({
        id: 'stream-done',
        label: `Generated ${estTokens.toLocaleString()} est. tokens`,
        detail: `${(durationMs / 1000).toFixed(2)}s · ${safeModel}`,
        status: 'done',
        durationMs,
        kind: 'stream',
      });

      callbacks.onDone({
        durationMs,
        estimatedTokens: estTokens,
        providerId: 'gemini',
        modelId: safeModel,
      });
      return { ok: true };
    }

    const stream = await geminiClient.interactions.create({
      model: safeModel,
      input: simpleInput as never,
      system_instruction: systemInstruction,
      stream: true,
      store: false,
    });

    callbacks.onTrace({
      id: 'route-gemini',
      label: 'Connected to Google Gemini',
      detail: safeModel,
      status: 'done',
      durationMs: Date.now() - startTime,
      kind: 'route',
    });

    let totalText = '';
    let thoughtStart = 0;
    let thoughtAccum = '';
    let thoughtActive = false;

    for await (const event of stream) {
      if (abortSignal.aborted) break;

      if (event.event_type === 'step.delta' && event.delta) {
        const delta = event.delta as {
          type?: string;
          text?: string;
          summary?: unknown;
          content?: unknown;
        };
        if (delta.type === 'text' && delta.text) {
          if (thoughtActive) {
            thoughtActive = false;
            callbacks.onTrace({
              id: 'thought-step',
              label: `Thought for ${Math.max(0.1, (Date.now() - thoughtStart) / 1000).toFixed(1)}s`,
              detail: thoughtAccum.trim() || 'Reasoning completed',
              status: 'done',
              durationMs: Date.now() - thoughtStart,
              kind: 'thought',
            });
          }
          totalText += delta.text;
          callbacks.onDelta(delta.text);
        } else if (delta.type === 'thought_summary') {
          const chunk = extractThoughtText(delta.content ?? delta.summary);
          if (chunk) {
            if (!thoughtActive) {
              thoughtActive = true;
              thoughtStart = Date.now();
            }
            thoughtAccum += chunk;
            callbacks.onThought(chunk);
          }
        }
      }
    }

    if (thoughtActive) {
      callbacks.onTrace({
        id: 'thought-step',
        label: `Thought for ${Math.max(0.1, (Date.now() - thoughtStart) / 1000).toFixed(1)}s`,
        detail: thoughtAccum.trim() || 'Reasoning completed',
        status: 'done',
        durationMs: Date.now() - thoughtStart,
        kind: 'thought',
      });
    }

    const durationMs = Date.now() - startTime;
    const estTokens = estimateTokens(totalText);
    recordAttemptSuccess('gemini', durationMs, estTokens);

    callbacks.onTrace({
      id: 'stream-done',
      label: `Generated ${estTokens.toLocaleString()} est. tokens`,
      detail: `${(durationMs / 1000).toFixed(2)}s · ${safeModel}`,
      status: 'done',
      durationMs,
      kind: 'stream',
    });

    callbacks.onDone({
      durationMs,
      estimatedTokens: estTokens,
      providerId: 'gemini',
      modelId: safeModel,
    });
    return { ok: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Gemini request failed.';
    const status = /429|RESOURCE_EXHAUSTED/i.test(message) ? 429 : 500;
    recordAttemptFailure('gemini', message, status);
    callbacks.onTrace({
      id: 'route-gemini',
      label: status === 429 ? 'Gemini rate limited (429)' : 'Google Gemini request failed',
      detail: message,
      status: 'error',
      durationMs: Date.now() - startTime,
      kind: 'error',
    });
    return { ok: false, error: message, status };
  }
}

async function streamOpenAiCompatible(
  provider: CatalogProviderDef,
  modelId: string,
  messages: LlmMessage[],
  systemInstruction: string,
  startTime: number,
  abortSignal: AbortSignal,
  callbacks: LlmStreamCallbacks,
): Promise<{ ok: boolean; error?: string; emittedText: boolean; status?: number }> {
  const apiKey = provider.envKey ? process.env[provider.envKey]?.trim() : '';
  const baseUrl = resolveBaseUrl(provider);

  if ((!provider.keyless && !apiKey) || !baseUrl) {
    const msg =
      provider.id === 'cloudflare'
        ? 'Cloudflare Workers AI requires CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID.'
        : `${provider.name} requires ${provider.envKey} in server environment variables.`;
    callbacks.onTrace({
      id: `env-${provider.id}`,
      label: `${provider.name} unconfigured`,
      detail: msg,
      status: 'error',
      durationMs: Date.now() - startTime,
      kind: 'error',
    });
    return { ok: false, error: msg, emittedText: false, status: 401 };
  }

  const safeModel =
    provider.models.some((m) => m.id === modelId) ? modelId : provider.models[0]?.id ?? modelId;

  const endpoint = `${baseUrl}/chat/completions`;
  const traceId = `connect-${provider.id}`;

  callbacks.onTrace({
    id: traceId,
    label: `Calling ${provider.name}`,
    detail: safeModel,
    status: 'running',
    kind: 'request',
  });

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'text/event-stream',
  };
  if (apiKey) headers.Authorization = `Bearer ${apiKey}`;
  if (provider.id === 'openrouter') headers['X-Title'] = 'Prism Free LLM Workspace';

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 32000);
  const onParentAbort = () => controller.abort();
  abortSignal.addEventListener('abort', onParentAbort, { once: true });

  let emittedText = false;
  try {
    const upstreamRes = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: safeModel,
        stream: true,
        messages: [
          { role: 'system', content: systemInstruction },
          ...messages.slice(-16).map((m) => ({
            role: m.role,
            content: m.content.slice(0, 24000),
          })),
        ],
      }),
      signal: controller.signal,
    });

    if (!upstreamRes.ok || !upstreamRes.body) {
      let detail = `HTTP ${upstreamRes.status}`;
      try {
        const text = await upstreamRes.text();
        const parsed = JSON.parse(text) as { error?: { message?: string } | string; message?: string };
        const nested =
          typeof parsed.error === 'string'
            ? parsed.error
            : parsed.error?.message || parsed.message;
        if (nested) detail = nested.slice(0, 220);
      } catch {
        // keep default HTTP status
      }

      recordAttemptFailure(provider.id, detail, upstreamRes.status);

      callbacks.onTrace({
        id: traceId,
        label:
          upstreamRes.status === 429
            ? `${provider.name} rate limited (429 · 60s cooldown)`
            : `${provider.name} unavailable`,
        detail,
        status: 'error',
        durationMs: Date.now() - startTime,
        kind: 'error',
      });
      return {
        ok: false,
        error: `${provider.name} (${safeModel}) returned ${detail}`,
        emittedText: false,
        status: upstreamRes.status,
      };
    }

    callbacks.onTrace({
      id: traceId,
      label: `Connected to ${provider.name}`,
      detail: safeModel,
      status: 'done',
      durationMs: Date.now() - startTime,
      kind: 'route',
    });

    const reader = upstreamRes.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let totalText = '';
    let thoughtStart = 0;
    let thoughtAccum = '';
    let thoughtActive = false;

    while (true) {
      if (abortSignal.aborted) break;
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() ?? '';

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith('data:')) continue;
        const payloadStr = trimmed.slice(5).trim();
        if (!payloadStr || payloadStr === '[DONE]') continue;

        try {
          const json = JSON.parse(payloadStr) as {
            choices?: Array<{
              delta?: { content?: string; reasoning_content?: string };
            }>;
          };
          const delta = json.choices?.[0]?.delta;
          if (!delta) continue;

          if (delta.reasoning_content) {
            if (!thoughtActive) {
              thoughtActive = true;
              thoughtStart = Date.now();
            }
            thoughtAccum += delta.reasoning_content;
            callbacks.onThought(delta.reasoning_content);
          }

          if (delta.content) {
            if (thoughtActive) {
              thoughtActive = false;
              callbacks.onTrace({
                id: 'thought-step',
                label: `Thought for ${Math.max(0.1, (Date.now() - thoughtStart) / 1000).toFixed(1)}s`,
                detail: thoughtAccum.trim() || 'Reasoning completed',
                status: 'done',
                durationMs: Date.now() - thoughtStart,
                kind: 'thought',
              });
            }
            emittedText = true;
            totalText += delta.content;
            callbacks.onDelta(delta.content);
          }
        } catch {
          // ignore malformed SSE fragment
        }
      }
    }

    if (!totalText.trim() && !abortSignal.aborted) {
      recordAttemptFailure(provider.id, 'Empty stream response', 502);
      return {
        ok: false,
        error: `${provider.name} closed the stream without returning text.`,
        emittedText: false,
        status: 502,
      };
    }

    const durationMs = Date.now() - startTime;
    const estTokens = estimateTokens(totalText);
    recordAttemptSuccess(provider.id, durationMs, estTokens);

    callbacks.onTrace({
      id: 'stream-done',
      label: `Generated ${estTokens.toLocaleString()} est. tokens`,
      detail: `${(durationMs / 1000).toFixed(2)}s · ${safeModel}`,
      status: 'done',
      durationMs,
      kind: 'stream',
    });

    callbacks.onDone({
      durationMs,
      estimatedTokens: estTokens,
      providerId: provider.id,
      modelId: safeModel,
    });
    return { ok: true, emittedText: true };
  } catch (err) {
    if (abortSignal.aborted) return { ok: true, emittedText };
    const msg =
      err instanceof Error
        ? err.name === 'AbortError'
          ? 'Upstream request timed out.'
          : err.message
        : 'Network error reaching upstream provider.';
    recordAttemptFailure(provider.id, msg, 504);
    callbacks.onTrace({
      id: traceId,
      label: `${provider.name} request failed`,
      detail: msg,
      status: 'error',
      durationMs: Date.now() - startTime,
      kind: 'error',
    });
    return {
      ok: false,
      error: `Could not reach ${provider.name}: ${msg}`,
      emittedText,
      status: 504,
    };
  } finally {
    clearTimeout(timeout);
    abortSignal.removeEventListener('abort', onParentAbort);
  }
}

async function streamOpenAiAgent(
  provider: CatalogProviderDef,
  modelId: string,
  messages: LlmMessage[],
  systemInstruction: string,
  startTime: number,
  abortSignal: AbortSignal,
  callbacks: LlmStreamCallbacks,
  enabledConnectorIds: string[] = [],
): Promise<{ ok: boolean; error?: string; emittedText: boolean; status?: number }> {
  const apiKey = provider.envKey ? process.env[provider.envKey]?.trim() : '';
  const baseUrl = resolveBaseUrl(provider);

  if ((!provider.keyless && !apiKey) || !baseUrl) {
    return streamOpenAiCompatible(
      provider,
      modelId,
      messages,
      systemInstruction,
      startTime,
      abortSignal,
      callbacks,
    );
  }

  const safeModel =
    provider.models.some((m) => m.id === modelId) ? modelId : provider.models[0]?.id ?? modelId;
  const endpoint = `${baseUrl}/chat/completions`;
  const traceId = `agent-${provider.id}`;
  const conversation: Array<Record<string, unknown>> = [
    { role: 'system', content: systemInstruction },
    ...messages.slice(-16).map((message) => ({
      role: message.role,
      content: message.content.slice(0, 24000),
    })),
  ];
  const tools = AGENT_TOOL_DECLARATIONS.map(({ name, description, parameters }) => ({
    type: 'function',
    function: { name, description, parameters },
  }));
  const MAX_TOOL_ROUNDS = 3;
  const MAX_TOOL_CALLS = 8;
  let toolCallCount = 0;

  callbacks.onTrace({
    id: traceId,
    label: `Starting agent on ${provider.name}`,
    detail: `${safeModel} · tool use enabled`,
    status: 'running',
    kind: 'request',
  });

  try {
    for (let round = 0; round <= MAX_TOOL_ROUNDS; round++) {
      if (abortSignal.aborted) return { ok: true, emittedText: false };

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 32000);
      const onParentAbort = () => controller.abort();
      abortSignal.addEventListener('abort', onParentAbort, { once: true });

      let response: Response;
      let responseBody: string;
      try {
        response = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
            ...(provider.id === 'openrouter' ? { 'X-Title': 'Prism Free LLM Workspace' } : {}),
          },
          body: JSON.stringify({
            model: safeModel,
            stream: false,
            messages: conversation,
            ...(round < MAX_TOOL_ROUNDS && toolCallCount < MAX_TOOL_CALLS
              ? { tools, tool_choice: 'auto' }
              : {}),
          }),
          signal: controller.signal,
        });
        responseBody = await response.text();
      } finally {
        clearTimeout(timeout);
        abortSignal.removeEventListener('abort', onParentAbort);
      }

      if (!response.ok) {
        let detail = `HTTP ${response.status}`;
        try {
          const data = JSON.parse(responseBody) as {
            error?: { message?: string } | string;
            message?: string;
          };
          const nested =
            typeof data.error === 'string' ? data.error : data.error?.message || data.message;
          if (nested) detail = nested.slice(0, 220);
        } catch {
          // Keep the HTTP status as the error detail.
        }

        if (
          round === 0 &&
          (response.status === 400 || response.status === 404) &&
          /tool|function/i.test(detail)
        ) {
          callbacks.onTrace({
            id: traceId,
            label: `${provider.name} does not support agent tools`,
            detail: 'Continuing with a standard response; no tools were executed.',
            status: 'done',
            durationMs: Date.now() - startTime,
            kind: 'route',
          });
          return streamOpenAiCompatible(
            provider,
            safeModel,
            messages,
            systemInstruction,
            startTime,
            abortSignal,
            callbacks,
          );
        }

        recordAttemptFailure(provider.id, detail, response.status);
        callbacks.onTrace({
          id: traceId,
          label: `${provider.name} agent request failed`,
          detail,
          status: 'error',
          durationMs: Date.now() - startTime,
          kind: 'error',
        });
        return {
          ok: false,
          error: `${provider.name} (${safeModel}) returned ${detail}`,
          emittedText: false,
          status: response.status,
        };
      }

      const data = JSON.parse(responseBody) as {
        choices?: Array<{
          message?: {
            content?: string | null;
            tool_calls?: Array<{
              id?: string;
              type?: string;
              function?: { name?: string; arguments?: string };
            }>;
          };
        }>;
      };
      const message = data.choices?.[0]?.message;
      const calls = Array.isArray(message?.tool_calls) ? message.tool_calls : [];

      if (calls.length === 0 || round === MAX_TOOL_ROUNDS) {
        const text = typeof message?.content === 'string' ? message.content : '';
        if (!text.trim() && !abortSignal.aborted) {
          recordAttemptFailure(provider.id, 'Empty agent response', 502);
          return {
            ok: false,
            error: `${provider.name} returned no final response.`,
            emittedText: false,
            status: 502,
          };
        }
        if (text) callbacks.onDelta(text);

        const durationMs = Date.now() - startTime;
        const estimatedTokens = estimateTokens(text);
        recordAttemptSuccess(provider.id, durationMs, estimatedTokens);
        callbacks.onTrace({
          id: 'stream-done',
          label: `Agent completed · ${estimatedTokens.toLocaleString()} est. tokens`,
          detail: `${(durationMs / 1000).toFixed(2)}s · ${safeModel}`,
          status: 'done',
          durationMs,
          kind: 'stream',
        });
        callbacks.onDone({
          durationMs,
          estimatedTokens,
          providerId: provider.id,
          modelId: safeModel,
        });
        return { ok: true, emittedText: Boolean(text) };
      }

      conversation.push({
        role: 'assistant',
        content: message?.content ?? null,
        tool_calls: calls,
      });

      for (const call of calls) {
        const name = call.function?.name ?? '';
        const traceIdForTool = `tool-${call.id || name}-${round}`;
        const overLimit = toolCallCount >= MAX_TOOL_CALLS;
        toolCallCount++;
        callbacks.onTrace({
          id: traceIdForTool,
          label: overLimit ? `Skipped ${name || 'agent tool'}` : `Running ${name || 'agent tool'}...`,
          status: 'running',
          kind: 'request',
        });

        let output: Record<string, unknown>;
        let traceDetail = overLimit ? 'Agent tool-call limit reached.' : '';
        let traceStatus: TraceStep['status'] = overLimit ? 'error' : 'done';
        if (overLimit) {
          output = { error: traceDetail };
        } else {
          try {
            const rawArguments = call.function?.arguments;
            const args = rawArguments ? JSON.parse(rawArguments) as unknown : {};
            const result = await executeAgentTool(name, args, enabledConnectorIds);
            output = result.output;
            traceDetail = result.traceDetail;
            if (result.mediaItems?.length) callbacks.onMedia?.(result.mediaItems);
          } catch (error) {
            const message = error instanceof Error ? error.message : 'Tool execution failed.';
            output = { error: message };
            traceDetail = message;
            traceStatus = 'error';
          }
        }

        callbacks.onTrace({
          id: traceIdForTool,
          label: overLimit ? `Skipped ${name || 'agent tool'}` : `Ran ${name || 'agent tool'}`,
          detail: traceDetail || 'Completed',
          status: traceStatus,
          kind: 'request',
        });
        conversation.push({
          role: 'tool',
          tool_call_id: call.id ?? `${name}-${round}`,
          content: JSON.stringify(output),
        });
      }
    }
  } catch (error) {
    if (abortSignal.aborted) return { ok: true, emittedText: false };
    const message = error instanceof Error ? error.message : 'Network error during agent request.';
    recordAttemptFailure(provider.id, message, 502);
    callbacks.onTrace({
      id: traceId,
      label: `${provider.name} agent request failed`,
      detail: message,
      status: 'error',
      durationMs: Date.now() - startTime,
      kind: 'error',
    });
    return {
      ok: false,
      error: `Could not reach ${provider.name}: ${message}`,
      emittedText: false,
      status: 502,
    };
  }

  return { ok: false, error: 'Agent stopped before returning a final response.', emittedText: false };
}

/**
 * Unified Multi-Provider AI Router dispatcher.
 * Automatically handles task-based routing, 429 cooldown skipping, retry backoff,
 * and seamless failover across ready providers from awesome-free-llm-apis.
 */
export async function dispatchChatStream(
  params: {
    providerId: string;
    modelId: string;
    mode: 'agent' | 'chat';
    task?: RouterTask;
    systemPrompt?: string;
    activeConnectors?: ActiveConnectorPayload[];
    messages: LlmMessage[];
    attachment?: LlmAttachment | null;
    abortSignal: AbortSignal;
  },
  callbacks: LlmStreamCallbacks,
): Promise<void> {
  const startTime = Date.now();
  const activeTask: RouterTask = params.task && TASK_CHAINS[params.task] ? params.task : 'assistant';
  const latestUserMsg = [...params.messages].reverse().find((m) => m.role === 'user')?.content ?? '';
  const emotion = detectEmotion(latestUserMsg);
  const toneHint = emotion.confidence > 0 ? getToneInstruction(emotion) : '';
  const knowledge = retrieveAgentKnowledge(latestUserMsg);
  const baseSystem = buildSystemInstruction(params.mode, activeTask, params.systemPrompt);
  const systemParts = [baseSystem];

  const activeConnectors = Array.isArray(params.activeConnectors)
    ? params.activeConnectors.slice(0, 20)
    : [];
  const enabledConnectorIds = activeConnectors.map((connector) => connector.id);
  if (activeConnectors.length > 0) {
    const connLines = activeConnectors.map(
      (c) =>
        `- ${c.name} (${c.category}, ${c.configured ? 'server secrets configured' : 'secrets not yet set — use env vars: ' + (c.envKeys.join(', ') || 'none')}): ${c.capabilities.slice(0, 4).join(', ')}`,
    );
    systemParts.push(
      [
        `[Enabled Workspace Connectors & Plugins (${activeConnectors.length})]`,
        'Design workflows, API calls, webhooks, and SDK snippets targeting these enabled connectors. Always read credentials from process.env / Settings > Secrets—never hardcode keys, and clearly note if a connector still needs its server secret before running live.',
        ...connLines,
      ]
        .join('\n')
        .slice(0, 2200),
    );
    callbacks.onTrace({
      id: 'connectors-active',
      label: `Active plugins: ${activeConnectors.length}`,
      detail: activeConnectors.map((c) => c.name).slice(0, 8).join(', '),
      status: 'done',
      kind: 'route',
    });
  }

  if (knowledge.contextBlock) systemParts.push(knowledge.contextBlock);

  // Auto-activate top matching specialist agents from the entire 680+ catalog for EVERY provider
  const autoSkills = autoMatchSkillsForPrompt(latestUserMsg, 4);
  if (autoSkills.matched.length > 0) {
    const skillBlock = [
      `[Auto-Activated Specialist Squad (${autoSkills.matched.length} of ${autoSkills.catalogTotal})]`,
      ...autoSkills.matched.map(
        (s) => `- **${s.name}** (${s.category}): ${s.systemPrompt.slice(0, 300)}`,
      ),
    ]
      .join('\n')
      .slice(0, 1800);
    systemParts.push(skillBlock);
    callbacks.onTrace({
      id: 'auto-skills',
      label: `Activated ${autoSkills.matched.length}/${autoSkills.catalogTotal} specialists`,
      detail: autoSkills.matched.map((s) => s.name).join(' · '),
      status: 'done',
      kind: 'route',
    });
  }

  const hallmark = retrieveHallmarkContext(latestUserMsg);
  if (hallmark.active && hallmark.contextBlock) {
    systemParts.push(hallmark.contextBlock);
    callbacks.onTrace({
      id: 'hallmark-skill',
      label: `Hallmark design skill · ${hallmark.dealtThemes.length} themes dealt`,
      detail: hallmark.dealtThemes.map((t) => t.name).join(', '),
      status: 'done',
      kind: 'route',
    });
  }
  if (toneHint) systemParts.push(toneHint);
  const systemInstruction = systemParts.join('\n\n');

  if (knowledge.matchedDomains.length > 0) {
    callbacks.onTrace({
      id: 'knowledge-retrieve',
      label: `Loaded ${knowledge.matchedDomains.reduce((sum, d) => sum + d.repoCount, 0)} ecosystem blueprints`,
      detail: knowledge.matchedDomains.map((d) => d.title).join(' · '),
      status: 'done',
      kind: 'route',
    });
  }

  if (emotion.confidence > 0) {
    callbacks.onTrace({
      id: 'emotion-detect',
      label: `Mood detected: ${emotion.label}`,
      detail: `valence ${emotion.valence} · arousal ${emotion.arousal} · confidence ${emotion.confidence}`,
      status: 'done',
      kind: 'thought',
    });
  }

  if (params.providerId === 'auto' && activeTask === 'fusion') {
    // Real Multi-Model Fusion: consult up to 6 ready non-Gemini peers in parallel, then synthesize via Gemini Agent
    const catalogReady = getCatalogWithAvailability().providers.filter((p) => p.available);
    const peerDefs = catalogReady
      .filter((p) => p.apiStyle === 'openai' && p.models[0] && !isInCooldown(p.id))
      .slice(0, 6);

    if (peerDefs.length > 0 && !params.abortSignal.aborted) {
      callbacks.onTrace({
        id: 'fusion-start',
        label: `Fusion consulting ${peerDefs.length + 1} models in parallel`,
        detail: `${peerDefs.map((p) => p.name).join(' · ')} → Gemini synthesis`,
        status: 'running',
        kind: 'route',
      });

      const peerController = new AbortController();
      const peerTimer = setTimeout(() => peerController.abort(), 11_000);
      const onParentAbort = () => peerController.abort();
      params.abortSignal.addEventListener('abort', onParentAbort, { once: true });

      const peerResults = await Promise.all(
        peerDefs.map(async (p) => {
          const def = findProviderDef(p.id);
          if (!def || def.apiStyle !== 'openai') return null;
          const modelId = p.models[0].id;
          const pStart = Date.now();
          let draft = '';
          const res = await streamOpenAiCompatible(
            def,
            modelId,
            params.messages.slice(-6),
            'Provide a concise, high-signal, accurate answer to the user request.',
            pStart,
            peerController.signal,
            {
              onTrace: () => {},
              onThought: () => {},
              onDelta: (chunk) => {
                if (draft.length < 3200) draft += chunk;
              },
              onDone: () => {},
              onError: () => {},
            },
          );
          const ms = Date.now() - pStart;
          if (!res.ok && !draft.trim()) {
            return { name: p.name, modelId, ok: false as const, ms, text: '' };
          }
          return { name: p.name, modelId, ok: true as const, ms, text: draft.trim() };
        }),
      );

      clearTimeout(peerTimer);
      params.abortSignal.removeEventListener('abort', onParentAbort);

      const goodDrafts = peerResults.filter(
        (r): r is { name: string; modelId: string; ok: true; ms: number; text: string } =>
          Boolean(r && r.ok && r.text.length > 0),
      );

      callbacks.onTrace({
        id: 'fusion-start',
        label: `Fusion collected ${goodDrafts.length}/${peerDefs.length} peer drafts`,
        detail: peerResults
          .filter(Boolean)
          .map((r) => (r!.ok ? `${r!.name} (${(r!.ms / 1000).toFixed(1)}s)` : `${r!.name} (skipped)`))
          .join(' · '),
        status: 'done',
        kind: 'route',
      });

      if (goodDrafts.length > 0 && !params.abortSignal.aborted) {
        const synthesisPrompt = [
          systemInstruction,
          '',
          '[Multi-Model Consensus Drafts — synthesize the single strongest, most accurate response]',
          ...goodDrafts.map(
            (d, idx) =>
              `--- Draft ${idx + 1} (${d.name} · ${d.modelId}) ---\n${d.text.slice(0, 2200)}`,
          ),
          '--- End Drafts ---',
          'Synthesize these perspectives with your own reasoning and tools (if needed) into one unified, polished final answer. Resolve conflicts carefully and do not mention raw draft labels unless helpful.',
        ].join('\n');

        const synthRes = await streamGemini(
          'gemini-helium',
          params.messages,
          synthesisPrompt,
          params.attachment ?? null,
          startTime,
          params.abortSignal,
          callbacks,
          params.mode === 'agent',
          enabledConnectorIds,
        );
        if (synthRes.ok) return;
      }
    }
  }

  if (params.providerId === 'auto') {
    const taskCfg = TASK_CHAINS[activeTask];
    callbacks.onTrace({
      id: 'router-task',
      label: `Router profile: ${taskCfg.label}`,
      detail: taskCfg.description,
      status: 'done',
      kind: 'route',
    });

    // Build deduplicated ordered chain: task-preferred ready providers first, then remaining ready backups
    const catalogReady = getCatalogWithAvailability().providers.filter((p) => p.available);
    const seen = new Set<string>();
    const hops: RouteHop[] = [];

    for (const hop of taskCfg.chain) {
      const def = findProviderDef(hop.providerId);
      if (def && isProviderReady(def) && !seen.has(hop.providerId)) {
        seen.add(hop.providerId);
        hops.push(hop);
      }
    }
    for (const p of catalogReady) {
      if (!seen.has(p.id) && p.models[0]) {
        seen.add(p.id);
        hops.push({ providerId: p.id, modelId: p.models[0].id });
      }
    }

    if (hops.length === 0) {
      callbacks.onError({
        message: 'No free LLM providers are currently available on the server.',
        retryWithGemini: false,
      });
      return;
    }

    let lastError = 'All available free endpoints failed.';
    let attempted = 0;

    for (const hop of hops) {
      if (params.abortSignal.aborted) return;

      if (isInCooldown(hop.providerId) && hops.length > 1) {
        callbacks.onTrace({
          id: `cooldown-${hop.providerId}`,
          label: `Skipped ${hop.providerId} (429 cooldown)`,
          detail: 'Automatically routing to next healthy free provider.',
          status: 'done',
          kind: 'route',
        });
        continue;
      }

      const def = findProviderDef(hop.providerId);
      if (!def) continue;

      if (attempted > 0) {
        totalFailovers += 1;
        await waitMs(250, params.abortSignal);
      }
      attempted += 1;

      if (def.apiStyle === 'gemini') {
        const res = await streamGemini(
          hop.modelId,
          params.messages,
          systemInstruction,
          params.attachment ?? null,
          startTime,
          params.abortSignal,
          callbacks,
          params.mode === 'agent',
          enabledConnectorIds,
        );
        if (res.ok) return;
        lastError = res.error ?? lastError;
      } else {
        const res = params.mode === 'agent'
          ? await streamOpenAiAgent(
              def,
              hop.modelId,
              params.messages,
              systemInstruction,
              startTime,
              params.abortSignal,
              callbacks,
              enabledConnectorIds,
            )
          : await streamOpenAiCompatible(
              def,
              hop.modelId,
              params.messages,
              systemInstruction,
              startTime,
              params.abortSignal,
              callbacks,
            );
        if (res.ok || res.emittedText) return;
        lastError = res.error ?? lastError;
      }
    }

    callbacks.onError({
      message: `Router exhausted ${attempted} providers: ${lastError}`,
      retryWithGemini: false,
    });
    return;
  }

  if (params.providerId === 'gemini') {
    let res = await streamGemini(
      params.modelId,
      params.messages,
      systemInstruction,
      params.attachment ?? null,
      startTime,
      params.abortSignal,
      callbacks,
      params.mode === 'agent',
      enabledConnectorIds,
    );
    // One transient retry if non-429 and not aborted
    if (!res.ok && res.status !== 429 && res.status !== 401 && !params.abortSignal.aborted) {
      await waitMs(350, params.abortSignal);
      res = await streamGemini(
        params.modelId,
        params.messages,
        systemInstruction,
        params.attachment ?? null,
        Date.now(),
        params.abortSignal,
        callbacks,
        false,
        enabledConnectorIds,
      );
    }
    if (!res.ok) {
      callbacks.onError({
        message: res.error ?? 'Gemini request failed.',
        retryWithGemini: false,
      });
    }
    return;
  }

  const provider = findProviderDef(params.providerId);
  if (!provider || provider.apiStyle !== 'openai') {
    callbacks.onError({
      message: `Unknown provider "${params.providerId}".`,
      retryWithGemini: true,
    });
    return;
  }

  const sendProviderRequest = (requestStartTime: number) =>
    params.mode === 'agent'
      ? streamOpenAiAgent(
          provider,
          params.modelId,
          params.messages,
          systemInstruction,
          requestStartTime,
          params.abortSignal,
          callbacks,
        )
      : streamOpenAiCompatible(
          provider,
          params.modelId,
          params.messages,
          systemInstruction,
          requestStartTime,
          params.abortSignal,
          callbacks,
        );
  let res = await sendProviderRequest(startTime);
  // One retry on transient 5xx before reporting error
  if (
    !res.ok &&
    !res.emittedText &&
    (res.status === 500 || res.status === 502 || res.status === 503) &&
    !params.abortSignal.aborted
  ) {
    await waitMs(400, params.abortSignal);
    res = await sendProviderRequest(Date.now());
  }
  if (!res.ok && !res.emittedText) {
    callbacks.onError({
      message: res.error ?? `${provider.name} request failed.`,
      retryWithGemini: true,
    });
  }
}

export async function executeCompletion(params: {
  providerId: string;
  modelId: string;
  mode: 'agent' | 'chat';
  task?: RouterTask;
  systemPrompt?: string;
  messages: LlmMessage[];
}): Promise<{
  ok: boolean;
  text: string;
  providerId: string;
  modelId: string;
  durationMs: number;
  estimatedTokens: number;
  error?: string;
}> {
  let text = '';
  let resolvedProvider = params.providerId;
  let resolvedModel = params.modelId;
  let durationMs = 0;
  let estimatedTokens = 0;
  let errorMsg: string | undefined;

  const controller = new AbortController();

  await dispatchChatStream(
    {
      ...params,
      abortSignal: controller.signal,
    },
    {
      onTrace: () => {},
      onThought: () => {},
      onDelta: (chunk) => {
        text += chunk;
      },
      onDone: (meta) => {
        durationMs = meta.durationMs;
        estimatedTokens = meta.estimatedTokens;
        resolvedProvider = meta.providerId;
        resolvedModel = meta.modelId;
      },
      onError: (err) => {
        errorMsg = err.message;
      },
    },
  );

  return {
    ok: !errorMsg,
    text,
    providerId: resolvedProvider,
    modelId: resolvedModel,
    durationMs,
    estimatedTokens,
    error: errorMsg,
  };
}

export async function probeProviderEndpoint(providerId: string): Promise<ProviderProbeResult> {
  const checkedAt = Date.now();
  const def = findProviderDef(providerId);
  if (!def) {
    return {
      providerId,
      reachable: false,
      status: 'error',
      latencyMs: null,
      message: 'Provider not found in catalog.',
      checkedAt,
    };
  }

  if (!isProviderReady(def)) {
    return {
      providerId,
      reachable: false,
      status: 'unconfigured',
      latencyMs: null,
      message:
        def.id === 'cloudflare'
          ? 'Set CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID'
          : def.envKey
            ? `Set ${def.envKey} in Settings > Secrets`
            : 'Not configured',
      checkedAt,
    };
  }

  const start = Date.now();

  if (def.apiStyle === 'gemini') {
    try {
      await geminiClient.interactions.create({
        model: 'gemini-3.5-flash-lite',
        input: 'Reply with OK.',
        store: false,
      });
      return {
        providerId,
        reachable: true,
        status: 'online',
        latencyMs: Date.now() - start,
        httpStatus: 200,
        message: 'Gemini Interactions API responding',
        checkedAt,
      };
    } catch (err) {
      return {
        providerId,
        reachable: false,
        status: 'error',
        latencyMs: Date.now() - start,
        message: err instanceof Error ? err.message.slice(0, 120) : 'Gemini probe failed',
        checkedAt,
      };
    }
  }

  const baseUrl = resolveBaseUrl(def);
  if (!baseUrl) {
    return {
      providerId,
      reachable: false,
      status: 'unconfigured',
      latencyMs: null,
      message: 'Invalid or missing account configuration',
      checkedAt,
    };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  const modelsUrl = `${baseUrl}/models`;
  const headers: Record<string, string> = { Accept: 'application/json' };
  const apiKey = def.envKey ? process.env[def.envKey]?.trim() : '';
  if (apiKey) headers.Authorization = `Bearer ${apiKey}`;

  try {
    const res = await fetch(modelsUrl, { method: 'GET', headers, signal: controller.signal });
    const latencyMs = Date.now() - start;
    if (res.ok || res.status === 401 || res.status === 405) {
      return {
        providerId,
        reachable: res.ok,
        status: res.ok ? 'online' : 'error',
        latencyMs,
        httpStatus: res.status,
        message: res.ok ? 'Endpoint reachable' : `Upstream responded HTTP ${res.status}`,
        checkedAt,
      };
    }
    return {
      providerId,
      reachable: false,
      status: 'error',
      latencyMs,
      httpStatus: res.status,
      message: `HTTP ${res.status}`,
      checkedAt,
    };
  } catch (err) {
    return {
      providerId,
      reachable: false,
      status: 'error',
      latencyMs: Date.now() - start,
      message:
        err instanceof Error && err.name === 'AbortError'
          ? 'Probe timed out (8s)'
          : 'Unreachable from server',
      checkedAt,
    };
  } finally {
    clearTimeout(timeout);
  }
}

export async function fetchLiveProviderModels(providerId: string): Promise<{
  ok: boolean;
  source: 'live' | 'catalog';
  models: ModelEntry[];
  message: string;
}> {
  const def = findProviderDef(providerId);
  if (!def) {
    return { ok: false, source: 'catalog', models: [], message: 'Unknown provider.' };
  }

  const baseUrl = resolveBaseUrl(def);
  if (def.apiStyle !== 'openai' || !isProviderReady(def) || !baseUrl) {
    return {
      ok: true,
      source: 'catalog',
      models: def.models,
      message: 'Showing curated catalog models.',
    };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7000);
  const modelsUrl = `${baseUrl}/models`;
  const headers: Record<string, string> = { Accept: 'application/json' };
  const apiKey = def.envKey ? process.env[def.envKey]?.trim() : '';
  if (apiKey) headers.Authorization = `Bearer ${apiKey}`;

  try {
    const res = await fetch(modelsUrl, { method: 'GET', headers, signal: controller.signal });
    if (!res.ok) {
      return {
        ok: false,
        source: 'catalog',
        models: def.models,
        message: `${def.name} returned HTTP ${res.status}. Showing curated models.`,
      };
    }

    const json = (await res.json()) as {
      data?: Array<{ id?: string; context_length?: number }>;
    };
    const items = Array.isArray(json.data) ? json.data : [];
    const parsed: ModelEntry[] = items
      .filter((item) => typeof item.id === 'string' && item.id.trim().length > 0)
      .slice(0, 24)
      .map((item) => ({
        id: String(item.id).trim(),
        name: String(item.id).trim(),
        contextWindow: item.context_length
          ? `${Math.round(item.context_length / 1000)}K`
          : 'Auto',
        capabilities: def.keyless ? ['Streaming', 'Keyless'] : ['Streaming'],
      }));

    if (parsed.length === 0) {
      return {
        ok: true,
        source: 'catalog',
        models: def.models,
        message: 'No model entries returned. Showing curated models.',
      };
    }

    registerLiveModels(providerId, parsed);

    return {
      ok: true,
      source: 'live',
      models: parsed,
      message: `Loaded ${parsed.length} live models from ${def.name}.`,
    };
  } catch {
    return {
      ok: false,
      source: 'catalog',
      models: def.models,
      message: `Could not reach ${def.name}/models right now. Showing curated models.`,
    };
  } finally {
    clearTimeout(timeout);
  }
}
