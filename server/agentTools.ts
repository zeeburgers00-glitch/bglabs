import { JARVIS_TOOL_SPECS, runVerifiedTool } from './jarvisSkills.ts';
import { discoverRepoSkills, searchSkills } from './skillLibrary.ts';
import { searchKnowledgeRepos } from './agentKnowledge.ts';
import { dealHallmarkThemes } from './hallmarkSkill.ts';
import { getConnectorsWithStatus, verifyConnector } from './connectors.ts';
import { searchPexelsMedia, type ChatMediaItem } from './mediaService.ts';
import {
  fetchWebPage,
  researchWebBackground,
  searchWebBackground,
} from './browserTool.ts';

export interface AgentToolDeclaration {
  type: 'function';
  name: string;
  description: string;
  parameters: {
    type: 'object';
    properties: Record<string, unknown>;
    required?: string[];
  };
}

/**
 * Autonomous server-side tool declarations exposed to Prism in Agent mode.
 * Allows the active chat model to control skills, verified text tools, Pexels
 * media/avatar clip search, design themes, blueprints, and connector status.
 */
export const AGENT_TOOL_DECLARATIONS: AgentToolDeclaration[] = [
  {
    type: 'function',
    name: 'run_workspace_tool',
    description:
      'Execute one of the 7 verified pure-text workspace tools: text.word_count, text.character_count, text.line_count, text.uppercase, text.lowercase, text.trim, or text.slugify.',
    parameters: {
      type: 'object',
      properties: {
        toolId: {
          type: 'string',
          description:
            'Exact tool ID: text.word_count | text.character_count | text.line_count | text.uppercase | text.lowercase | text.trim | text.slugify',
        },
        inputText: {
          type: 'string',
          description: 'The text to process with the tool.',
        },
      },
      required: ['toolId', 'inputText'],
    },
  },
  {
    type: 'function',
    name: 'search_pexels_media',
    description:
      'Search Pexels for real, watermark-free HD stock video clips, talking/avatar B-roll clips, or photos to attach directly inside the chat response.',
    parameters: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description: 'Descriptive search query (e.g. "tech creator talking camera", "city night drone", "minimal desk setup").',
        },
        type: {
          type: 'string',
          description: '"videos" for playable MP4 clips or "photos" for high-resolution images.',
        },
        orientation: {
          type: 'string',
          description: 'Optional orientation: "portrait" (for Shorts/Reels/TikTok), "landscape" (for YouTube), or "square".',
        },
        perPage: {
          type: 'number',
          description: 'Number of results (1 to 6). Default 4.',
        },
      },
      required: ['query', 'type'],
    },
  },
  {
    type: 'function',
    name: 'search_agent_skills',
    description:
      'Search the built-in specialist library and, when GitHub is enabled and configured, discover lightweight specialist configurations from public repositories (up to 1,000 results per query). Repository code is never downloaded or executed.',
    parameters: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description: 'Keyword to match agent skills (e.g. "youtube", "shorts", "whisperx", "gsap", "seo", "trading", "supabase", "security").',
        },
        category: {
          type: 'string',
          description: 'Optional category filter (e.g. "YouTube", "Media & Video", "Avatars & Voice", "Image & Design", "Automation", "MCP & Integrations").',
        },
      },
      required: ['query'],
    },
  },
  {
    type: 'function',
    name: 'search_architecture_blueprints',
    description:
      'Search the server-side indexed workflow & automation blueprint catalog (YouTube pipelines, video editing, voice/avatars, image pipelines, MCP/workflow tools).',
    parameters: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description: 'Topic or capability keyword (e.g. "whisperx", "remotion", "n8n", "kokoro", "supabase").',
        },
      },
      required: ['query'],
    },
  },
  {
    type: 'function',
    name: 'deal_design_themes',
    description:
      'Deal 3 fitting material web design themes (display typography, surface mood, accent posture) for a website, landing page, or SaaS UI brief.',
    parameters: {
      type: 'object',
      properties: {
        brief: {
          type: 'string',
          description: 'Short description of the product or page being designed.',
        },
      },
      required: ['brief'],
    },
  },
  {
    type: 'function',
    name: 'check_connector_status',
    description:
      'Check which built-in workspace connectors (YouTube, TikTok, Facebook, Vercel, Supabase, Pexels, GitHub, Cloudflare, n8n, etc.) have server secrets configured.',
    parameters: {
      type: 'object',
      properties: {
        filter: {
          type: 'string',
          description: 'Optional connector name or category filter.',
        },
      },
    },
  },
  {
    type: 'function',
    name: 'browse_web_page',
    description:
      'Fetch and extract readable text, title, meta description, and top links from a public https:// web page (private/localhost addresses are blocked for safety).',
    parameters: {
      type: 'object',
      properties: {
        url: {
          type: 'string',
          description: 'Full public URL starting with https:// (e.g. "https://example.com").',
        },
      },
      required: ['url'],
    },
  },
  {
    type: 'function',
    name: 'verify_connector_live',
    description:
      'Run a real, read-only live HTTP check against a built-in connector API (github, vercel, cloudflare, pexels, supabase, notion, slack, telegram, replicate, elevenlabs, netlify, linear, youtube, whatsapp) using server-side environment secrets.',
    parameters: {
      type: 'object',
      properties: {
        connectorId: {
          type: 'string',
          description: 'Connector ID such as "whatsapp", "youtube", "pexels", "github", "vercel", "supabase", "cloudflare", "notion", "slack", or "telegram".',
        },
      },
      required: ['connectorId'],
    },
  },
  {
    type: 'function',
    name: 'search_github',
    description:
      'Search GitHub repositories or issues/pull requests using the connected GitHub plugin. Read-only: it never creates, edits, merges, or deletes GitHub content. Use only when GitHub is enabled in Connectors.',
    parameters: {
      type: 'object',
      properties: {
        kind: {
          type: 'string',
          description: '"repositories" or "issues" (issues search also returns pull requests).',
        },
        query: {
          type: 'string',
          description: 'GitHub search query, for example "repo:owner/name is:open bug".',
        },
        limit: {
          type: 'number',
          description: 'Maximum results, from 1 to 5. Default 5.',
        },
      },
      required: ['kind', 'query'],
    },
  },
  {
    type: 'function',
    name: 'list_vercel_deployments',
    description:
      'List recent Vercel deployments using the connected Vercel plugin. Read-only: it never deploys, cancels, or changes a project. Use only when Vercel is enabled in Connectors.',
    parameters: {
      type: 'object',
      properties: {
        limit: {
          type: 'number',
          description: 'Maximum deployments to return, from 1 to 5. Default 5.',
        },
      },
    },
  },
  {
    type: 'function',
    name: 'search_web_background',
    description:
      'Use Prism’s built-in background browser to search the live web and return titles, URLs, and snippets without requiring the user to open another tab.',
    parameters: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description: 'Search query (e.g. "latest AI tools 2026", "eBay shipping policy").',
        },
        maxResults: {
          type: 'number',
          description: 'Number of results (1 to 8). Default 6.',
        },
      },
      required: ['query'],
    },
  },
  {
    type: 'function',
    name: 'research_web_topic',
    description:
      'Run autonomous background browser research: searches the live web, opens the top 2–3 public pages in parallel, strips scripts safely, and returns page excerpts and source links for grounded answers.',
    parameters: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description: 'Topic or question to research online.',
        },
        maxPages: {
          type: 'number',
          description: 'How many top result pages to read (1 to 4). Default 3.',
        },
      },
      required: ['query'],
    },
  },
];

export interface AgentToolExecutionResult {
  output: Record<string, unknown>;
  traceLabel: string;
  traceDetail: string;
  mediaItems?: ChatMediaItem[];
}

export async function executeAgentTool(
  name: string,
  rawArgs: unknown,
  enabledConnectorIds: string[] = [],
): Promise<AgentToolExecutionResult> {
  const args =
    rawArgs && typeof rawArgs === 'object' ? (rawArgs as Record<string, unknown>) : {};

  switch (name) {
    case 'run_workspace_tool': {
      const toolId = typeof args.toolId === 'string' ? args.toolId : '';
      const inputText = typeof args.inputText === 'string' ? args.inputText : '';
      const outcome = runVerifiedTool(toolId, inputText);
      return {
        output: outcome,
        traceLabel: `Ran tool: ${toolId || 'unknown'}`,
        traceDetail: outcome.verified
          ? `Verified · ${outcome.durationMs}ms`
          : outcome.error || 'Failed',
      };
    }

    case 'search_pexels_media': {
      const query = typeof args.query === 'string' ? args.query : '';
      const type = args.type === 'photos' ? 'photos' : 'videos';
      const orientation =
        args.orientation === 'portrait' ||
        args.orientation === 'landscape' ||
        args.orientation === 'square'
          ? args.orientation
          : undefined;
      const perPage = typeof args.perPage === 'number' ? Math.min(6, Math.max(1, args.perPage)) : 4;
      const res = await searchPexelsMedia({ query, type, orientation, perPage });
      return {
        output: {
          ok: res.ok,
          configured: res.configured,
          message: res.message,
          count: res.items.length,
          items: res.items.map((item) => ({
            id: item.id,
            kind: item.kind,
            title: item.title,
            durationSec: item.durationSec,
            author: item.author,
            url: item.url,
          })),
        },
        traceLabel: `Searched ${type}: "${query.slice(0, 32)}"`,
        traceDetail: res.message,
        mediaItems: res.items.length > 0 ? res.items : undefined,
      };
    }

    case 'search_agent_skills': {
      const q = typeof args.query === 'string' ? args.query.trim() : '';
      const category = typeof args.category === 'string' ? args.category.trim() : undefined;
      const found = searchSkills({ query: q, category, limit: 12, offset: 0 });
      const dynamic =
        q.length >= 2 && enabledConnectorIds.includes('github')
          ? await discoverRepoSkills(q, 1, 6)
          : null;
      const matches = [
        ...found.skills.map((a) => ({
        id: a.id,
        name: a.name,
        category: a.category,
        routerTask: a.routerTask,
        description: a.description,
        instructions: a.systemPrompt,
        sourceUrl: a.sourceUrl,
        sourceStars: a.sourceStars,
        sourceLanguage: a.sourceLanguage,
      })),
        ...(dynamic?.skills ?? []).map((skill) => ({
          id: skill.id,
          name: skill.name,
          category: skill.category,
          routerTask: skill.routerTask,
          description: skill.description,
          instructions: skill.systemPrompt,
          sourceUrl: skill.sourceUrl,
          sourceStars: skill.sourceStars,
          sourceLanguage: skill.sourceLanguage,
        })),
      ];
      return {
        output: {
          matchedTotal: found.total,
          catalogTotal: found.catalogTotal,
          discoveredRepoTotal: dynamic?.totalMatched ?? 0,
          discoveryError: dynamic?.error,
          availableTools: JARVIS_TOOL_SPECS.map((t) => t.toolId),
          skills: matches,
        },
        traceLabel: dynamic?.ok
          ? `Loaded ${found.catalogTotal} skills + discovered repo specialists`
          : `Loaded ${matches.length}/${found.catalogTotal} matching skills`,
        traceDetail: dynamic?.ok
          ? `${dynamic.skills.length} from GitHub · ${dynamic.totalMatched.toLocaleString()} matched`
          : matches.map((m) => m.name).slice(0, 4).join(', ') || dynamic?.error || 'No matches',
      };
    }

    case 'search_architecture_blueprints': {
      const q = typeof args.query === 'string' ? args.query : '';
      const found = searchKnowledgeRepos(q, 12).map((r) => ({
        domain: r.domain,
        capability: r.slug.split('/')[1] ?? r.slug,
      }));
      return {
        output: { count: found.length, blueprints: found },
        traceLabel: `Searched blueprints: "${q.slice(0, 32)}"`,
        traceDetail: `${found.length} patterns matched`,
      };
    }

    case 'deal_design_themes': {
      const brief = typeof args.brief === 'string' ? args.brief : '';
      const themes = dealHallmarkThemes(brief, 3);
      return {
        output: { themes },
        traceLabel: `Dealt ${themes.length} design themes`,
        traceDetail: themes.map((t) => t.name).join(', '),
      };
    }

    case 'check_connector_status': {
      const filter = typeof args.filter === 'string' ? args.filter.trim().toLowerCase() : '';
      const status = getConnectorsWithStatus();
      const filtered = status.connectors
        .filter((c) => {
          if (!filter) return true;
          return (
            c.name.toLowerCase().includes(filter) ||
            c.id.toLowerCase().includes(filter) ||
            c.category.toLowerCase().includes(filter)
          );
        })
        .slice(0, 15)
        .map((c) => ({
          id: c.id,
          name: c.name,
          category: c.category,
          configured: c.configured,
          missingEnvKeys: c.missingEnvKeys,
        }));
      return {
        output: {
          configuredTotal: status.configuredCount,
          total: status.totalCount,
          connectors: filtered,
        },
        traceLabel: 'Checked connector readiness',
        traceDetail: `${status.configuredCount}/${status.totalCount} configured on server`,
      };
    }

    case 'browse_web_page': {
      const url = typeof args.url === 'string' ? args.url : '';
      const res = await fetchWebPage(url);
      return {
        output: res.ok
          ? {
              ok: true,
              url: res.finalUrl ?? res.url,
              status: res.status,
              title: res.title,
              description: res.description,
              textPreview: (res.text ?? '').slice(0, 4500),
              links: (res.links ?? []).slice(0, 12),
            }
          : { ok: false, url, error: res.error ?? 'Could not read page.' },
        traceLabel: res.ok ? `Read web page: ${res.title || url}` : `Page fetch blocked/failed`,
        traceDetail: res.ok ? `${res.finalUrl ?? res.url} (HTTP ${res.status})` : (res.error ?? 'Failed'),
      };
    }

    case 'verify_connector_live': {
      const connectorId = typeof args.connectorId === 'string' ? args.connectorId.trim().toLowerCase() : '';
      const result = await verifyConnector(connectorId);
      return {
        output: {
          id: result.id,
          status: result.status,
          reachable: result.reachable,
          httpStatus: result.httpStatus,
          latencyMs: result.latencyMs,
          message: result.message,
        },
        traceLabel: `Live check: ${connectorId || 'connector'}`,
        traceDetail: result.message,
      };
    }

    case 'search_github': {
      if (!enabledConnectorIds.includes('github')) {
        return {
          output: { ok: false, error: 'Enable GitHub in Connectors before using GitHub search.' },
          traceLabel: 'GitHub search skipped',
          traceDetail: 'GitHub connector is disabled for this chat.',
        };
      }
      const token = process.env.GITHUB_TOKEN?.trim();
      if (!token) {
        return {
          output: { ok: false, error: 'Configure GITHUB_TOKEN in server Settings > Secrets first.' },
          traceLabel: 'GitHub is not configured',
          traceDetail: 'No GitHub token is configured on the server.',
        };
      }

      const kind = args.kind === 'issues' ? 'issues' : args.kind === 'repositories' ? 'repositories' : '';
      const query = typeof args.query === 'string' ? args.query.trim().slice(0, 240) : '';
      if (!kind || !query) {
        return {
          output: { ok: false, error: 'Choose repositories or issues and provide a search query.' },
          traceLabel: 'GitHub search needs input',
          traceDetail: 'Missing or invalid search type/query.',
        };
      }

      const limit =
        typeof args.limit === 'number' && Number.isFinite(args.limit)
          ? Math.max(1, Math.min(5, Math.floor(args.limit)))
          : 5;
      const url = new URL(`https://api.github.com/search/${kind}`);
      url.searchParams.set('q', query);
      url.searchParams.set('per_page', String(limit));

      try {
        const response = await fetch(url, {
          headers: {
            Accept: 'application/vnd.github+json',
            Authorization: `Bearer ${token}`,
            'X-GitHub-Api-Version': '2022-11-28',
            'User-Agent': 'BGLabs-Agent',
          },
          signal: AbortSignal.timeout(10000),
        });
        if (!response.ok) {
          const message =
            response.status === 401 || response.status === 403
              ? 'GitHub rejected the token or search rate limit was reached.'
              : `GitHub search returned HTTP ${response.status}.`;
          return {
            output: { ok: false, status: response.status, error: message },
            traceLabel: 'GitHub search failed',
            traceDetail: message,
          };
        }

        const data = (await response.json()) as {
          total_count?: number;
          items?: Array<{
            full_name?: string;
            name?: string;
            html_url?: string;
            description?: string | null;
            stargazers_count?: number;
            title?: string;
            state?: string;
            number?: number;
            repository_url?: string;
            body?: string | null;
          }>;
        };
        const results = (data.items ?? []).slice(0, limit).map((item) => ({
          title: item.full_name ?? item.title ?? item.name ?? 'Untitled',
          url: item.html_url,
          description: (item.description ?? item.body ?? '').slice(0, 500),
          ...(typeof item.stargazers_count === 'number'
            ? { stars: item.stargazers_count }
            : {}),
          ...(item.state ? { state: item.state } : {}),
          ...(typeof item.number === 'number' ? { number: item.number } : {}),
        }));
        return {
          output: { ok: true, kind, query, total: data.total_count ?? results.length, results },
          traceLabel: `Searched GitHub ${kind}`,
          traceDetail: `${results.length} results · read-only`,
        };
      } catch (error) {
        const message = error instanceof Error ? error.message : 'GitHub search request failed.';
        return {
          output: { ok: false, error: message },
          traceLabel: 'GitHub search failed',
          traceDetail: message,
        };
      }
    }

    case 'list_vercel_deployments': {
      if (!enabledConnectorIds.includes('vercel')) {
        return {
          output: { ok: false, error: 'Enable Vercel in Connectors before checking deployments.' },
          traceLabel: 'Vercel lookup skipped',
          traceDetail: 'Vercel connector is disabled for this chat.',
        };
      }
      const token = process.env.VERCEL_TOKEN?.trim();
      if (!token) {
        return {
          output: { ok: false, error: 'Configure VERCEL_TOKEN in server Settings > Secrets first.' },
          traceLabel: 'Vercel is not configured',
          traceDetail: 'No Vercel token is configured on the server.',
        };
      }

      const limit =
        typeof args.limit === 'number' && Number.isFinite(args.limit)
          ? Math.max(1, Math.min(5, Math.floor(args.limit)))
          : 5;
      const url = new URL('https://api.vercel.com/v6/deployments');
      url.searchParams.set('limit', String(limit));
      if (process.env.VERCEL_TEAM_ID?.trim()) {
        url.searchParams.set('teamId', process.env.VERCEL_TEAM_ID.trim());
      }

      try {
        const response = await fetch(url, {
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: 'application/json',
            'User-Agent': 'BGLabs-Agent',
          },
          signal: AbortSignal.timeout(10000),
        });
        if (!response.ok) {
          const message =
            response.status === 401 || response.status === 403
              ? 'Vercel rejected the token or it lacks deployment-read permissions.'
              : `Vercel deployment lookup returned HTTP ${response.status}.`;
          return {
            output: { ok: false, status: response.status, error: message },
            traceLabel: 'Vercel lookup failed',
            traceDetail: message,
          };
        }

        const data = (await response.json()) as {
          deployments?: Array<{
            uid?: string;
            name?: string;
            url?: string;
            state?: string;
            readyState?: string;
            createdAt?: number;
            target?: string | null;
          }>;
        };
        const deployments = (data.deployments ?? []).slice(0, limit).map((deployment) => ({
          id: deployment.uid,
          project: deployment.name,
          url: deployment.url ? `https://${deployment.url}` : undefined,
          state: deployment.readyState ?? deployment.state ?? 'unknown',
          createdAt: deployment.createdAt,
          target: deployment.target ?? 'preview',
        }));
        return {
          output: { ok: true, count: deployments.length, deployments },
          traceLabel: 'Listed Vercel deployments',
          traceDetail: `${deployments.length} recent deployments · read-only`,
        };
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Vercel deployment lookup failed.';
        return {
          output: { ok: false, error: message },
          traceLabel: 'Vercel lookup failed',
          traceDetail: message,
        };
      }
    }

    case 'search_web_background': {
      const query = typeof args.query === 'string' ? args.query : '';
      const maxResults = typeof args.maxResults === 'number' ? args.maxResults : 6;
      const res = await searchWebBackground(query, maxResults);
      return {
        output: {
          ok: res.ok,
          query: res.query,
          results: res.results,
          error: res.error,
        },
        traceLabel: `Background search: "${query.slice(0, 32)}"`,
        traceDetail: res.ok ? `${res.results.length} live results` : res.error || 'No results',
      };
    }

    case 'research_web_topic': {
      const query = typeof args.query === 'string' ? args.query : '';
      const maxPages = typeof args.maxPages === 'number' ? args.maxPages : 3;
      const res = await researchWebBackground(query, maxPages);
      return {
        output: {
          ok: res.ok,
          query: res.query,
          steps: res.steps,
          searchResults: res.searchResults,
          pages: res.pages.map((p) => ({
            ok: p.ok,
            url: p.finalUrl ?? p.url,
            title: p.title,
            description: p.description,
            textPreview: (p.text ?? '').slice(0, 2600),
          })),
          error: res.error,
        },
        traceLabel: `Background browser researched: "${query.slice(0, 28)}"`,
        traceDetail: `${res.pages.filter((p) => p.ok).length}/${res.pages.length} pages read`,
      };
    }

    default:
      return {
        output: { error: `Unknown tool "${name}".` },
        traceLabel: `Unknown tool: ${name}`,
        traceDetail: 'Skipped',
      };
  }
}
