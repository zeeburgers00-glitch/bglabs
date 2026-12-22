import type {
  CompareRecord,
  Conversation,
  CustomConnector,
  CustomSkill,
  PaperAccount,
  WorkspaceArtifact,
} from '../types.ts';

const KEYS = {
  conversations: 'prism_conversations_v1',
  artifacts: 'prism_artifacts_v1',
  theme: 'prism_theme_v1',
  selection: 'prism_selection_v1',
  compareHistory: 'prism_compare_history_v1',
  customSkills: 'prism_custom_skills_v1',
  paperAccount: 'prism_paper_account_v1',
  enabledConnectors: 'prism_enabled_connectors_v1',
  customConnectors: 'prism_custom_connectors_v1',
};

export function loadTheme(): 'dark' | 'light' {
  try {
    const val = localStorage.getItem(KEYS.theme);
    return val === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

export function saveTheme(theme: 'dark' | 'light') {
  try {
    localStorage.setItem(KEYS.theme, theme);
  } catch {
    // ignore storage quota errors
  }
}

export function loadSelection(): { providerId: string; modelId: string } {
  try {
    const raw = localStorage.getItem(KEYS.selection);
    if (raw) {
      const parsed = JSON.parse(raw) as { providerId?: string; modelId?: string };
      if (parsed.providerId && parsed.modelId) {
        return { providerId: parsed.providerId, modelId: parsed.modelId };
      }
    }
  } catch {
    // ignore
  }
  return { providerId: 'gemini', modelId: 'gemini-helium' };
}

export function saveSelection(providerId: string, modelId: string) {
  try {
    localStorage.setItem(KEYS.selection, JSON.stringify({ providerId, modelId }));
  } catch {
    // ignore
  }
}

export function loadConversations(): Conversation[] {
  try {
    const raw = localStorage.getItem(KEYS.conversations);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Conversation[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveConversations(conversations: Conversation[]) {
  try {
    // Strip large base64 preview images before saving to localStorage if needed
    const sanitized = conversations.slice(0, 60).map((conv) => ({
      ...conv,
      messages: conv.messages.map((m) =>
        m.attachment && m.attachment.previewUrl.length > 200_000
          ? { ...m, attachment: { ...m.attachment, previewUrl: '' } }
          : m,
      ),
    }));
    localStorage.setItem(KEYS.conversations, JSON.stringify(sanitized));
  } catch {
    // ignore storage quota errors
  }
}

const DEFAULT_NOTE: WorkspaceArtifact = {
  id: 'default-notes',
  name: 'scratchpad.md',
  folder: 'notes',
  language: 'markdown',
  content:
    '# Workspace Notes\n\nSave prompts, compare notes, or code snippets from any conversation here.\n\n- Built-in Gemini models work immediately\n- Keyless providers (LLM7.io, OVHcloud AI) require no API key\n- Code blocks from assistant replies can be saved directly to `snippets/`',
  createdAt: Date.now(),
};

export function loadArtifacts(): WorkspaceArtifact[] {
  try {
    const raw = localStorage.getItem(KEYS.artifacts);
    if (!raw) return [DEFAULT_NOTE];
    const parsed = JSON.parse(raw) as WorkspaceArtifact[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : [DEFAULT_NOTE];
  } catch {
    return [DEFAULT_NOTE];
  }
}

export function saveArtifacts(artifacts: WorkspaceArtifact[]) {
  try {
    localStorage.setItem(KEYS.artifacts, JSON.stringify(artifacts.slice(0, 80)));
  } catch {
    // ignore
  }
}

export function loadCompareHistory(): CompareRecord[] {
  try {
    const raw = localStorage.getItem(KEYS.compareHistory);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as CompareRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCompareHistory(records: CompareRecord[]) {
  try {
    localStorage.setItem(KEYS.compareHistory, JSON.stringify(records.slice(0, 20)));
  } catch {
    // ignore
  }
}

export function loadCustomSkills(): CustomSkill[] {
  try {
    const raw = localStorage.getItem(KEYS.customSkills);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as CustomSkill[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCustomSkills(skills: CustomSkill[]) {
  try {
    localStorage.setItem(KEYS.customSkills, JSON.stringify(skills.slice(0, 80)));
  } catch {
    // ignore
  }
}

const DEFAULT_PAPER_ACCOUNT: PaperAccount = {
  cash: 10000,
  realizedPnl: 0,
  emergencyStop: false,
  positions: [],
  orders: [],
};

export function loadPaperAccount(): PaperAccount {
  try {
    const raw = localStorage.getItem(KEYS.paperAccount);
    if (!raw) return DEFAULT_PAPER_ACCOUNT;
    const parsed = JSON.parse(raw) as Partial<PaperAccount>;
    return {
      cash: typeof parsed.cash === 'number' ? parsed.cash : 10000,
      realizedPnl: typeof parsed.realizedPnl === 'number' ? parsed.realizedPnl : 0,
      emergencyStop: Boolean(parsed.emergencyStop),
      positions: Array.isArray(parsed.positions) ? parsed.positions : [],
      orders: Array.isArray(parsed.orders) ? parsed.orders : [],
    };
  } catch {
    return DEFAULT_PAPER_ACCOUNT;
  }
}

export function savePaperAccount(account: PaperAccount) {
  try {
    localStorage.setItem(KEYS.paperAccount, JSON.stringify(account));
  } catch {
    // ignore
  }
}

export function loadEnabledConnectorIds(): string[] {
  try {
    const raw = localStorage.getItem(KEYS.enabledConnectors);
    if (!raw) return ['youtube', 'tiktok', 'facebook', 'vercel', 'supabase'];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === 'string')
      : [];
  } catch {
    return ['youtube', 'tiktok', 'facebook', 'vercel', 'supabase'];
  }
}

export function saveEnabledConnectorIds(ids: string[]) {
  try {
    localStorage.setItem(KEYS.enabledConnectors, JSON.stringify(Array.from(new Set(ids))));
  } catch {
    // ignore
  }
}

export function loadCustomConnectors(): CustomConnector[] {
  try {
    const raw = localStorage.getItem(KEYS.customConnectors);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as CustomConnector[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCustomConnectors(connectors: CustomConnector[]) {
  try {
    localStorage.setItem(KEYS.customConnectors, JSON.stringify(connectors.slice(0, 60)));
  } catch {
    // ignore
  }
}

export function createId(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function formatRelativeTime(timestamp: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSec < 60) return 'just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays === 1) return 'Yesterday';
  return `${diffDays}d ago`;
}

export function groupConversationsByDate(conversations: Conversation[]) {
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const yesterdayStart = todayStart - 86_400_000;

  const today: Conversation[] = [];
  const yesterday: Conversation[] = [];
  const older: Conversation[] = [];

  for (const conv of [...conversations].sort((a, b) => b.updatedAt - a.updatedAt)) {
    if (conv.updatedAt >= todayStart) {
      today.push(conv);
    } else if (conv.updatedAt >= yesterdayStart) {
      yesterday.push(conv);
    } else {
      older.push(conv);
    }
  }

  return [
    { label: 'Today', items: today },
    { label: 'Yesterday', items: yesterday },
    { label: 'Older', items: older },
  ].filter((g) => g.items.length > 0);
}

const LANG_EXT: Record<string, string> = {
  typescript: 'ts',
  ts: 'ts',
  tsx: 'tsx',
  javascript: 'js',
  js: 'js',
  jsx: 'jsx',
  python: 'py',
  py: 'py',
  json: 'json',
  html: 'html',
  css: 'css',
  bash: 'sh',
  shell: 'sh',
  sh: 'sh',
  sql: 'sql',
  markdown: 'md',
  md: 'md',
  yaml: 'yml',
  yml: 'yml',
  go: 'go',
  rust: 'rs',
};

export function extensionForLanguage(lang: string): string {
  return LANG_EXT[lang.toLowerCase().trim()] || 'txt';
}
