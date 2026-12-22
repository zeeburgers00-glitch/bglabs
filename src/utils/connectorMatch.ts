import type { ConnectorInfo, CustomConnector } from '../types.ts';

const CONNECTOR_ALIASES: Record<string, string[]> = {
  youtube: ['youtube', 'yt', 'shorts'],
  tiktok: ['tiktok', 'tik tok'],
  facebook: ['facebook', 'fb', 'meta'],
  instagram: ['instagram', 'ig', 'insta', 'reels'],
  x: ['twitter', 'x api', 'x.com'],
  reddit: ['reddit'],
  telegram: ['telegram'],
  discord: ['discord'],
  whatsapp: ['whatsapp', 'wa.me', 'whats app', 'watsapp', 'atsapp'],
  gmail: ['gmail', 'google mail', 'inbox', 'emails', 'email'],
  vercel: ['vercel'],
  supabase: ['supabase'],
  github: ['github'],
  cloudflare: ['cloudflare'],
  netlify: ['netlify'],
  n8n: ['n8n'],
  activepieces: ['activepieces'],
  google_drive: ['google drive', 'google sheets', 'gdrive', 'gsheets'],
  notion: ['notion'],
  slack: ['slack'],
  airtable: ['airtable'],
  dropbox: ['dropbox'],
  linear: ['linear'],
  elevenlabs: ['elevenlabs', 'eleven labs'],
  replicate: ['replicate'],
  fal: ['fal.ai', 'fal ai'],
  runpod: ['runpod'],
  pexels: ['pexels'],
};

const CONNECT_INTENT_RE =
  /\b(connect|connet|conecct|onek|link|integrate|integration|plugin|setup|set up|hook up|enable|attach|use)\b/i;

function matchesAlias(lowerText: string, alias: string): boolean {
  const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`, 'i');
  return re.test(lowerText);
}

export function detectMentionedConnectors(
  text: string,
  connectors: ConnectorInfo[],
  customConnectors: CustomConnector[],
): { connectorIds: string[]; customPromptName?: string } {
  const lower = text.toLowerCase();
  const hasConnectIntent = CONNECT_INTENT_RE.test(lower);
  const matched: string[] = [];

  for (const conn of connectors) {
    const aliases = CONNECTOR_ALIASES[conn.id] ?? [conn.name.toLowerCase(), conn.id.toLowerCase()];
    if (aliases.some((a) => matchesAlias(lower, a))) {
      matched.push(conn.id);
    }
  }

  for (const custom of customConnectors) {
    if (custom.name.trim() && matchesAlias(lower, custom.name.trim().toLowerCase())) {
      matched.push(custom.id);
    }
  }

  // If user explicitly asks to connect a service not in the built-in catalog (e.g. eBay, Upwork)
  let customPromptName: string | undefined;
  if (matched.length === 0 && hasConnectIntent) {
    const m = text.match(
      /\b(?:connect|connet|conecct|link|integrate|enable)\s+(?:my\s+|the\s+|to\s+)?([a-z][a-z0-9.&-]{1,28})/i,
    );
    const candidate = m?.[1]?.trim();
    const stopWords = new Set([
      'it',
      'this',
      'that',
      'with',
      'into',
      'them',
      'all',
      'my',
      'to',
      'me',
      'now',
      'kar',
      'karo',
      'kro',
      'kr',
      'ko',
      'ka',
    ]);
    if (candidate && !stopWords.has(candidate.toLowerCase())) {
      customPromptName = candidate.charAt(0).toUpperCase() + candidate.slice(1);
    }
  }

  return {
    connectorIds: Array.from(new Set(matched)).slice(0, 4),
    customPromptName,
  };
}
