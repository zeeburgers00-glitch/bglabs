export type ConnectorCategory =
  | 'Social & Video'
  | 'Cloud & Dev'
  | 'Automation & Storage'
  | 'AI Media APIs'
  | 'Custom';

export interface ConnectorCatalogDef {
  id: string;
  name: string;
  category: Exclude<ConnectorCategory, 'Custom'>;
  description: string;
  docsUrl: string;
  envKeys: string[];
  capabilities: string[];
  mcpRef?: string;
}

export interface ConnectorStatusInfo extends ConnectorCatalogDef {
  configured: boolean;
  missingEnvKeys: string[];
}

export const BUILTIN_CONNECTORS: ConnectorCatalogDef[] = [
  // Social & Video
  {
    id: 'youtube',
    name: 'YouTube',
    category: 'Social & Video',
    description: 'YouTube Data API v3 for channel analytics, metadata, scheduled uploads, and playlists.',
    docsUrl: 'https://developers.google.com/youtube/v3',
    envKeys: ['YOUTUBE_API_KEY'],
    capabilities: ['Upload scheduling', 'Metadata & SEO', 'Transcripts', 'Channel analytics'],
    mcpRef: 'anwerj/youtube-uploader-mcp',
  },
  {
    id: 'tiktok',
    name: 'TikTok',
    category: 'Social & Video',
    description: 'TikTok Content Posting API for publishing short-form videos and managing drafts.',
    docsUrl: 'https://developers.tiktok.com/doc/content-posting-api-get-started',
    envKeys: ['TIKTOK_CLIENT_KEY', 'TIKTOK_CLIENT_SECRET'],
    capabilities: ['Short-form posting', 'Draft uploads', 'Cross-posting from Shorts'],
  },
  {
    id: 'facebook',
    name: 'Facebook',
    category: 'Social & Video',
    description: 'Meta Graph API for Facebook Pages, Reels publishing, comments, and insights.',
    docsUrl: 'https://developers.facebook.com/docs/graph-api',
    envKeys: ['FACEBOOK_APP_ID', 'FACEBOOK_PAGE_ACCESS_TOKEN'],
    capabilities: ['Page posts & Reels', 'Scheduled publishing', 'Insights & comments'],
  },
  {
    id: 'instagram',
    name: 'Instagram',
    category: 'Social & Video',
    description: 'Instagram Graph API for Business Reels, carousels, captions, and performance stats.',
    docsUrl: 'https://developers.facebook.com/docs/instagram-platform',
    envKeys: ['INSTAGRAM_BUSINESS_ID', 'FACEBOOK_PAGE_ACCESS_TOKEN'],
    capabilities: ['Reels publishing', 'Carousel posts', 'Hashtag & reach insights'],
  },
  {
    id: 'x',
    name: 'X (Twitter)',
    category: 'Social & Video',
    description: 'X API v2 for thread publishing, video clips, replies, and trend monitoring.',
    docsUrl: 'https://developer.x.com/en/docs/twitter-api',
    envKeys: ['X_BEARER_TOKEN'],
    capabilities: ['Thread drafts', 'Clip announcements', 'Engagement tracking'],
  },
  {
    id: 'reddit',
    name: 'Reddit',
    category: 'Social & Video',
    description: 'Reddit API for topic discovery and Reddit-to-Shorts story script sourcing.',
    docsUrl: 'https://www.reddit.com/dev/api/',
    envKeys: ['REDDIT_CLIENT_ID', 'REDDIT_CLIENT_SECRET'],
    capabilities: ['Trend sourcing', 'Story intake', 'Subreddit research'],
  },
  {
    id: 'telegram',
    name: 'Telegram',
    category: 'Social & Video',
    description: 'Telegram Bot API for instant alerts, approval gates, and remote job notifications.',
    docsUrl: 'https://core.telegram.org/bots/api',
    envKeys: ['TELEGRAM_BOT_TOKEN'],
    capabilities: ['Upload approvals', 'Bot notifications', 'Command triggers'],
  },
  {
    id: 'discord',
    name: 'Discord',
    category: 'Social & Video',
    description: 'Discord Webhooks & Bot API for team notifications and pipeline status digests.',
    docsUrl: 'https://discord.com/developers/docs/intro',
    envKeys: ['DISCORD_WEBHOOK_URL'],
    capabilities: ['Channel alerts', 'Render notifications', 'Community workflows'],
  },
  {
    id: 'whatsapp',
    name: 'WhatsApp',
    category: 'Social & Video',
    description: 'WhatsApp Business Cloud API for automated replies, alerts, broadcasts, and customer chats.',
    docsUrl: 'https://developers.facebook.com/docs/whatsapp/cloud-api',
    envKeys: ['WHATSAPP_ACCESS_TOKEN', 'WHATSAPP_PHONE_NUMBER_ID'],
    capabilities: ['Send messages', 'Template alerts', 'Webhook replies', 'Customer chat'],
  },
  {
    id: 'gmail',
    name: 'Gmail',
    category: 'Automation & Storage',
    description: 'Read, search, draft, and send Gmail messages directly inside Prism with one-click Google Connect and send confirmations.',
    docsUrl: 'https://developers.google.com/gmail/api',
    envKeys: [],
    capabilities: ['Read inbox', 'Search emails', 'AI reply drafts', 'Confirmed sending'],
  },

  // Cloud & Dev
  {
    id: 'vercel',
    name: 'Vercel',
    category: 'Cloud & Dev',
    description: 'Vercel REST API for deployments, preview URLs, build logs, and environment checks.',
    docsUrl: 'https://vercel.com/docs/rest-api',
    envKeys: ['VERCEL_TOKEN'],
    capabilities: ['Deployment status', 'Preview URLs', 'Project config', 'Edge logs'],
  },
  {
    id: 'supabase',
    name: 'Supabase',
    category: 'Cloud & Dev',
    description: 'Supabase Postgres, Auth, Storage, and Edge Functions for persistent app backends.',
    docsUrl: 'https://supabase.com/docs',
    envKeys: ['SUPABASE_URL', 'SUPABASE_ANON_KEY'],
    capabilities: ['SQL schema & RLS', 'Auth flows', 'Storage buckets', 'Edge Functions'],
  },
  {
    id: 'github',
    name: 'GitHub',
    category: 'Cloud & Dev',
    description: 'GitHub REST API for repos, pull requests, issues, Actions workflows, and releases.',
    docsUrl: 'https://docs.github.com/en/rest',
    envKeys: ['GITHUB_TOKEN'],
    capabilities: ['PR & issue reviews', 'CI/CD Actions', 'Release automation'],
  },
  {
    id: 'cloudflare',
    name: 'Cloudflare',
    category: 'Cloud & Dev',
    description: 'Cloudflare Workers, R2 storage, DNS, and Workers AI inference endpoints.',
    docsUrl: 'https://developers.cloudflare.com/api/',
    envKeys: ['CLOUDFLARE_API_TOKEN', 'CLOUDFLARE_ACCOUNT_ID'],
    capabilities: ['Workers deploy', 'R2 video storage', 'DNS & CDN', 'Workers AI'],
  },
  {
    id: 'netlify',
    name: 'Netlify',
    category: 'Cloud & Dev',
    description: 'Netlify API for static site builds, deploy hooks, and serverless functions.',
    docsUrl: 'https://docs.netlify.com/api/get-started/',
    envKeys: ['NETLIFY_AUTH_TOKEN'],
    capabilities: ['Deploy hooks', 'Site previews', 'Form webhooks'],
  },

  // Automation & Storage
  {
    id: 'n8n',
    name: 'n8n',
    category: 'Automation & Storage',
    description: 'Self-hosted or cloud n8n webhook automation for faceless YouTube & multi-app flows.',
    docsUrl: 'https://docs.n8n.io/api/',
    envKeys: ['N8N_BASE_URL', 'N8N_API_KEY'],
    capabilities: ['Webhook triggers', 'Workflow JSON', 'Scheduled pipelines'],
  },
  {
    id: 'activepieces',
    name: 'Activepieces',
    category: 'Automation & Storage',
    description: 'Open-source visual flow automation alternative with AI agent pieces.',
    docsUrl: 'https://www.activepieces.com/docs',
    envKeys: ['ACTIVEPIECES_API_KEY'],
    capabilities: ['Multi-step flows', 'Webhooks', 'App connectors'],
  },
  {
    id: 'google_drive',
    name: 'Google Drive & Sheets',
    category: 'Automation & Storage',
    description: 'Store scripts, rendered assets, and content calendars in Google Drive & Sheets.',
    docsUrl: 'https://developers.google.com/workspace/drive/api',
    envKeys: ['GOOGLE_WORKSPACE_CLIENT_ID'],
    capabilities: ['Content calendar', 'Script storage', 'Asset backups'],
  },
  {
    id: 'notion',
    name: 'Notion',
    category: 'Automation & Storage',
    description: 'Notion API for creator wikis, video production boards, and script databases.',
    docsUrl: 'https://developers.notion.com/',
    envKeys: ['NOTION_API_KEY'],
    capabilities: ['Production boards', 'Script database', 'Research notes'],
  },
  {
    id: 'slack',
    name: 'Slack',
    category: 'Automation & Storage',
    description: 'Slack Web API for channel updates, content approvals, and team notifications.',
    docsUrl: 'https://api.slack.com/web',
    envKeys: ['SLACK_BOT_TOKEN'],
    capabilities: ['Approval alerts', 'Status digests', 'Bot messages'],
  },
  {
    id: 'airtable',
    name: 'Airtable',
    category: 'Automation & Storage',
    description: 'Airtable REST API for tracking video pipelines, sponsors, and upload schedules.',
    docsUrl: 'https://airtable.com/developers/web/api/introduction',
    envKeys: ['AIRTABLE_API_KEY'],
    capabilities: ['Pipeline CRM', 'Schedule tracking', 'Asset metadata'],
  },
  {
    id: 'dropbox',
    name: 'Dropbox',
    category: 'Automation & Storage',
    description: 'Dropbox API for syncing raw footage, thumbnails, and exported Shorts.',
    docsUrl: 'https://www.dropbox.com/developers/documentation',
    envKeys: ['DROPBOX_ACCESS_TOKEN'],
    capabilities: ['Raw media sync', 'Export archive', 'Shared folders'],
  },
  {
    id: 'linear',
    name: 'Linear',
    category: 'Automation & Storage',
    description: 'Linear GraphQL API for engineering issues, sprint plans, and content task tracking.',
    docsUrl: 'https://developers.linear.app/docs',
    envKeys: ['LINEAR_API_KEY'],
    capabilities: ['Issue tracking', 'Project roadmaps', 'Sprint triage'],
  },

  // AI Media APIs
  {
    id: 'elevenlabs',
    name: 'ElevenLabs',
    category: 'AI Media APIs',
    description: 'Cloud neural voiceover & dubbing API for YouTube narration without needing a local GPU.',
    docsUrl: 'https://elevenlabs.io/docs/api-reference',
    envKeys: ['ELEVENLABS_API_KEY'],
    capabilities: ['Voiceovers', 'Multilingual dubbing', 'Audio previews'],
  },
  {
    id: 'replicate',
    name: 'Replicate',
    category: 'AI Media APIs',
    description: 'Cloud GPU inference for Flux, Wan2.1, CogVideoX, Real-ESRGAN, and WhisperX.',
    docsUrl: 'https://replicate.com/docs',
    envKeys: ['REPLICATE_API_TOKEN'],
    capabilities: ['Flux thumbnails', 'AI video clips', 'Upscaling', 'WhisperX'],
  },
  {
    id: 'fal',
    name: 'fal.ai',
    category: 'AI Media APIs',
    description: 'Fast hosted inference for image generation, LTX-Video, and avatar lip-sync APIs.',
    docsUrl: 'https://docs.fal.ai/',
    envKeys: ['FAL_KEY'],
    capabilities: ['Fast image gen', 'Video models', 'Lip-sync APIs'],
  },
  {
    id: 'runpod',
    name: 'RunPod',
    category: 'AI Media APIs',
    description: 'Serverless GPU endpoints for running ComfyUI, LivePortrait, or F5-TTS on demand.',
    docsUrl: 'https://docs.runpod.io/',
    envKeys: ['RUNPOD_API_KEY'],
    capabilities: ['ComfyUI workers', 'Serverless GPUs', 'Custom containers'],
  },
  {
    id: 'pexels',
    name: 'Pexels',
    category: 'AI Media APIs',
    description: 'Free watermark-free HD stock videos, avatar B-roll clips, and photos searched directly inside chat.',
    docsUrl: 'https://www.pexels.com/api/documentation/',
    envKeys: ['PEXELS_API_KEY'],
    capabilities: ['HD avatar clips', 'Stock B-roll videos', 'Free stock photos', 'Direct chat search'],
  },
];

export function getConnectorsWithStatus(): {
  connectors: ConnectorStatusInfo[];
  configuredCount: number;
  totalCount: number;
} {
  const connectors: ConnectorStatusInfo[] = BUILTIN_CONNECTORS.map((def) => {
    const missingEnvKeys = def.envKeys.filter((key) => !process.env[key]?.trim());
    return {
      ...def,
      configured: missingEnvKeys.length === 0,
      missingEnvKeys,
    };
  });

  const configuredCount = connectors.filter((c) => c.configured).length;
  return {
    connectors,
    configuredCount,
    totalCount: connectors.length,
  };
}

export interface ConnectorVerifyResult {
  id: string;
  reachable: boolean;
  status: 'verified' | 'error' | 'unconfigured' | 'configured';
  httpStatus?: number;
  latencyMs: number | null;
  message: string;
  checkedAt: number;
}

/**
 * Performs a real, read-only reachability/auth check against official provider endpoints
 * strictly using server-side environment secrets. Never returns or logs secret values.
 */
export async function verifyConnector(id: string): Promise<ConnectorVerifyResult> {
  const checkedAt = Date.now();
  const def = BUILTIN_CONNECTORS.find((c) => c.id === id);
  if (!def) {
    return {
      id,
      reachable: false,
      status: 'error',
      latencyMs: null,
      message: 'Unknown connector.',
      checkedAt,
    };
  }

  const missing = def.envKeys.filter((k) => !process.env[k]?.trim());
  if (missing.length > 0) {
    return {
      id,
      reachable: false,
      status: 'unconfigured',
      latencyMs: null,
      message: `Missing secret(s): ${missing.join(', ')}`,
      checkedAt,
    };
  }

  let url = '';
  let headers: Record<string, string> = { Accept: 'application/json' };
  let method: 'GET' | 'POST' = 'GET';
  let body: string | undefined;

  switch (def.id) {
    case 'github':
      url = 'https://api.github.com/user';
      headers = {
        Authorization: `Bearer ${process.env.GITHUB_TOKEN?.trim()}`,
        Accept: 'application/vnd.github+json',
        'User-Agent': 'prism-workspace',
      };
      break;
    case 'vercel':
      url = 'https://api.vercel.com/v2/user';
      headers.Authorization = `Bearer ${process.env.VERCEL_TOKEN?.trim()}`;
      break;
    case 'cloudflare':
      url = 'https://api.cloudflare.com/client/v4/user/tokens/verify';
      headers.Authorization = `Bearer ${process.env.CLOUDFLARE_API_TOKEN?.trim()}`;
      break;
    case 'pexels':
      url = 'https://api.pexels.com/v1/curated?per_page=1';
      headers.Authorization = process.env.PEXELS_API_KEY?.trim() ?? '';
      break;
    case 'supabase': {
      const base = (process.env.SUPABASE_URL?.trim() ?? '').replace(/\/+$/, '');
      if (!base.startsWith('https://')) {
        return {
          id,
          reachable: false,
          status: 'error',
          latencyMs: null,
          message: 'SUPABASE_URL must start with https://',
          checkedAt,
        };
      }
      url = `${base}/rest/v1/`;
      const anon = process.env.SUPABASE_ANON_KEY?.trim() ?? '';
      headers.apikey = anon;
      headers.Authorization = `Bearer ${anon}`;
      break;
    }
    case 'notion':
      url = 'https://api.notion.com/v1/users/me';
      headers.Authorization = `Bearer ${process.env.NOTION_API_KEY?.trim()}`;
      headers['Notion-Version'] = '2022-06-28';
      break;
    case 'slack':
      url = 'https://slack.com/api/auth.test';
      headers.Authorization = `Bearer ${process.env.SLACK_BOT_TOKEN?.trim()}`;
      break;
    case 'telegram':
      url = `https://api.telegram.org/bot${encodeURIComponent(process.env.TELEGRAM_BOT_TOKEN?.trim() ?? '')}/getMe`;
      break;
    case 'replicate':
      url = 'https://api.replicate.com/v1/account';
      headers.Authorization = `Bearer ${process.env.REPLICATE_API_TOKEN?.trim()}`;
      break;
    case 'elevenlabs':
      url = 'https://api.elevenlabs.io/v1/user';
      headers['xi-api-key'] = process.env.ELEVENLABS_API_KEY?.trim() ?? '';
      break;
    case 'netlify':
      url = 'https://api.netlify.com/api/v1/user';
      headers.Authorization = `Bearer ${process.env.NETLIFY_AUTH_TOKEN?.trim()}`;
      break;
    case 'linear':
      url = 'https://api.linear.app/graphql';
      method = 'POST';
      headers.Authorization = process.env.LINEAR_API_KEY?.trim() ?? '';
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify({ query: '{ viewer { id } }' });
      break;
    case 'youtube':
      url = `https://www.googleapis.com/youtube/v3/videos?part=id&id=dQw4w9WgXcQ&key=${encodeURIComponent(process.env.YOUTUBE_API_KEY?.trim() ?? '')}`;
      break;
    case 'whatsapp': {
      const phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim() ?? '';
      const token = process.env.WHATSAPP_ACCESS_TOKEN?.trim() ?? '';
      url = `https://graph.facebook.com/v21.0/${encodeURIComponent(phoneId)}`;
      headers.Authorization = `Bearer ${token}`;
      break;
    }
    default:
      return {
        id,
        reachable: true,
        status: 'configured',
        latencyMs: null,
        message: 'Server secrets detected.',
        checkedAt,
      };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7000);
  const start = Date.now();

  try {
    const res = await fetch(url, { method, headers, body, signal: controller.signal });
    const latencyMs = Date.now() - start;

    if (res.ok) {
      return {
        id,
        reachable: true,
        status: 'verified',
        httpStatus: res.status,
        latencyMs,
        message: `Verified (${latencyMs}ms)`,
        checkedAt,
      };
    }

    return {
      id,
      reachable: false,
      status: 'error',
      httpStatus: res.status,
      latencyMs,
      message: res.status === 401 || res.status === 403 ? `Auth rejected (HTTP ${res.status})` : `HTTP ${res.status}`,
      checkedAt,
    };
  } catch (err) {
    return {
      id,
      reachable: false,
      status: 'error',
      latencyMs: Date.now() - start,
      message:
        err instanceof Error && err.name === 'AbortError'
          ? 'Verification timed out'
          : 'Endpoint unreachable',
      checkedAt,
    };
  } finally {
    clearTimeout(timeout);
  }
}
