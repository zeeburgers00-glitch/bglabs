import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  Download,
  MessageSquarePlus,
  Moon,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  PhoneCall,
  Sun,
  Trash2,
} from 'lucide-react';
import type {
  ActiveConnectorPayload,
  ActivePersona,
  AppView,
  ChatMediaItem,
  ChatMessage,
  ChatMode,
  CompareRecord,
  ConnectorInfo,
  Conversation,
  CustomConnector,
  ImageAttachment,
  ProviderInfo,
  RouterTask,
  TraceStep,
  WorkspaceArtifact,
} from './types.ts';
import {
  createId,
  extensionForLanguage,
  loadArtifacts,
  loadCompareHistory,
  loadConversations,
  loadCustomConnectors,
  loadEnabledConnectorIds,
  loadSelection,
  loadTheme,
  saveArtifacts,
  saveCompareHistory,
  saveConversations,
  saveCustomConnectors,
  saveEnabledConnectorIds,
  saveSelection,
  saveTheme,
} from './utils/storage.ts';
import { streamChatRequest } from './utils/stream.ts';
import { detectMentionedConnectors } from './utils/connectorMatch.ts';
import { SidebarLeft } from './components/SidebarLeft.tsx';
import { SidebarRight } from './components/SidebarRight.tsx';
import { ChatView } from './components/ChatView.tsx';
import { GmailView } from './components/GmailView.tsx';
import {
  MemoryAutomationsView,
  loadAgentAutomations,
  loadAgentMemories,
  saveAgentAutomations,
  saveAgentMemories,
  type AgentAutomationItem,
  type AgentMemoryItem,
} from './components/MemoryAutomationsView.tsx';
import { ToolkitView } from './components/ToolkitView.tsx';
import { VoiceCallModal } from './components/VoiceCallModal.tsx';
import { ControlView } from './components/ControlView.tsx';
import { ConnectorsView } from './components/ConnectorsView.tsx';
import { CompareView } from './components/CompareView.tsx';
import { RouterView } from './components/RouterView.tsx';
import { ProvidersView } from './components/ProvidersView.tsx';
import { AdminView } from './components/AdminView.tsx';
import { ArtifactModal } from './components/ArtifactModal.tsx';
import { AgentSquadModal } from './components/AgentSquadModal.tsx';
import { useAuth } from './components/AuthContext.tsx';
import { AuthModal, BlockedAccountScreen } from './components/AuthModal.tsx';

const DARK_BG = '/src/assets/images/liquid_glass_dark_bg_1797922511881.jpg';
const LIGHT_BG = '/src/assets/images/liquid_glass_light_bg_1797922509809.jpg';

const FALLBACK_PROVIDERS: ProviderInfo[] = [
  {
    id: 'gemini',
    name: 'Google Gemini',
    category: 'provider',
    baseUrl: 'https://generativelanguage.googleapis.com',
    apiStyle: 'gemini',
    envKey: 'GEMINI_API_KEY',
    keyless: false,
    rateLimits: 'Free tier · Server-configured',
    description: 'Built-in multimodal models running through the server-side Gemini Interactions API.',
    docsUrl: 'https://ai.google.dev/gemini-api/docs',
    available: true,
    source: 'built-in',
    models: [
      { id: 'gemini-helium', name: 'Gemini Helium', contextWindow: '1M', capabilities: ['Streaming', 'Vision'] },
      { id: 'gemini-3.5-flash-lite', name: 'Gemini 3.5 Flash Lite', contextWindow: '1M', capabilities: ['Streaming', 'Fast'] },
    ],
  },
];

export default function App() {
  const {
    user,
    profile,
    isAdmin,
    isBlocked,
    gmailConnected,
    connectGmail,
    setAuthModalOpen,
    signOut,
  } = useAuth();
  const [theme, setTheme] = useState<'dark' | 'light'>(() => loadTheme());
  const [view, setView] = useState<AppView>('chat');

  const [leftOpen, setLeftOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 900 : true,
  );
  const [rightOpen, setRightOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1220 : true,
  );

  const [providers, setProviders] = useState<ProviderInfo[]>(FALLBACK_PROVIDERS);
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);

  const initialSel = useMemo(() => loadSelection(), []);
  const [providerId, setProviderId] = useState('auto');
  const [modelId, setModelId] = useState('auto');
  const [mode, setMode] = useState<ChatMode>('agent');
  const [routerTask, setRouterTask] = useState<RouterTask>('fusion');
  void initialSel;

  const [conversations, setConversations] = useState<Conversation[]>(() => loadConversations());
  const [activeConvId, setActiveConvId] = useState<string | null>(
    () => loadConversations()[0]?.id ?? null,
  );
  const [searchQuery, setSearchQuery] = useState('');

  const [artifacts, setArtifacts] = useState<WorkspaceArtifact[]>(() => loadArtifacts());
  const [editingArtifact, setEditingArtifact] = useState<WorkspaceArtifact | null>(null);

  const [compareHistory, setCompareHistory] = useState<CompareRecord[]>(() => loadCompareHistory());
  const [connectors, setConnectors] = useState<ConnectorInfo[]>([]);
  const [enabledConnectorIds, setEnabledConnectorIds] = useState<string[]>(() =>
    loadEnabledConnectorIds(),
  );
  const [customConnectors, setCustomConnectors] = useState<CustomConnector[]>(() =>
    loadCustomConnectors(),
  );
  const [activePersona, setActivePersona] = useState<ActivePersona | null>(null);
  const [agentMemories, setAgentMemories] = useState<AgentMemoryItem[]>(() => loadAgentMemories());
  const [agentAutomations, setAgentAutomations] = useState<AgentAutomationItem[]>(() =>
    loadAgentAutomations(),
  );

  const [streaming, setStreaming] = useState(false);
  const [titleMenuOpen, setTitleMenuOpen] = useState(false);
  const [voiceCallOpen, setVoiceCallOpen] = useState(false);
  const [agentSquadOpen, setAgentSquadOpen] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const titleMenuRef = useRef<HTMLDivElement>(null);

  // Sync dark/light class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    saveTheme(theme);
  }, [theme]);

  // Persist local workspace data
  useEffect(() => {
    saveConversations(conversations);
  }, [conversations]);

  useEffect(() => {
    saveArtifacts(artifacts);
  }, [artifacts]);

  useEffect(() => {
    saveCompareHistory(compareHistory);
  }, [compareHistory]);

  useEffect(() => {
    saveEnabledConnectorIds(enabledConnectorIds);
  }, [enabledConnectorIds]);

  useEffect(() => {
    saveCustomConnectors(customConnectors);
  }, [customConnectors]);

  useEffect(() => {
    saveAgentMemories(agentMemories);
  }, [agentMemories]);

  useEffect(() => {
    saveAgentAutomations(agentAutomations);
  }, [agentAutomations]);

  useEffect(() => {
    saveSelection(providerId, modelId);
  }, [providerId, modelId]);

  // Fetch live provider catalog and server availability
  const fetchProviders = useCallback(async () => {
    try {
      const res = await fetch('/api/providers');
      if (!res.ok) return;
      const data = (await res.json()) as {
        providers: ProviderInfo[];
        lastSyncedAt: number | null;
        repoUrl: string;
      };
      if (Array.isArray(data.providers) && data.providers.length > 0) {
        setProviders(data.providers);
        setLastSyncedAt(data.lastSyncedAt ?? null);

        setProviderId((currPid) => {
          if (currPid === 'auto') return 'auto';
          const matched = data.providers.find((p) => p.id === currPid && p.available);
          if (matched) return currPid;
          const fallback = data.providers.find((p) => p.available) ?? data.providers[0];
          if (fallback && fallback.models[0]) {
            setModelId(fallback.models[0].id);
            return fallback.id;
          }
          return currPid;
        });
      }
    } catch {
      // keep fallback catalog
    }
  }, []);

  const fetchConnectors = useCallback(async () => {
    try {
      const cRes = await fetch('/api/connectors');
      if (cRes.ok) {
        const data = (await cRes.json()) as { connectors?: ConnectorInfo[] };
        if (Array.isArray(data.connectors)) setConnectors(data.connectors);
      }
    } catch {
      // ignore transient error
    }
  }, []);

  useEffect(() => {
    void fetchProviders();
    void fetchConnectors();
  }, [fetchProviders, fetchConnectors]);

  // Global keyboard shortcuts & click-outside for title menu
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setLeftOpen(true);
        setTimeout(() => searchInputRef.current?.focus(), 60);
      } else if (e.key === 'Escape') {
        setTitleMenuOpen(false);
        setEditingArtifact(null);
      }
    };
    const onDocClick = (e: MouseEvent) => {
      if (titleMenuRef.current && !titleMenuRef.current.contains(e.target as Node)) {
        setTitleMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onDocClick);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onDocClick);
    };
  }, []);

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeConvId) ?? null,
    [conversations, activeConvId],
  );

  const readyCount = useMemo(
    () => providers.filter((p) => p.available).length,
    [providers],
  );

  const activeConnectors = useMemo<ActiveConnectorPayload[]>(() => {
    const enabledSet = new Set(enabledConnectorIds);
    const builtin = connectors
      .filter((c) => enabledSet.has(c.id))
      .map((c) => ({
        id: c.id,
        name: c.name,
        category: c.category,
        description: c.description,
        capabilities: c.capabilities,
        envKeys: c.envKeys,
        configured: c.configured,
      }));
    const custom = customConnectors
      .filter((c) => c.enabled)
      .map((c) => ({
        id: c.id,
        name: c.name,
        category: c.category,
        description: c.description,
        capabilities: c.capabilities,
        envKeys: c.envKeys,
        configured: false,
      }));
    return [...builtin, ...custom];
  }, [connectors, enabledConnectorIds, customConnectors]);

  const enabledConnectorCount = activeConnectors.length;

  const handleToggleConnector = useCallback((id: string) => {
    const isCustom = customConnectors.some((c) => c.id === id);
    if (isCustom) {
      setCustomConnectors((prev) =>
        prev.map((c) => (c.id === id ? { ...c, enabled: !c.enabled } : c)),
      );
      return;
    }
    setEnabledConnectorIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }, [customConnectors]);

  const handleAddCustomConnectorFromChat = useCallback((name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    setCustomConnectors((prev) => {
      if (prev.some((c) => c.name.toLowerCase() === trimmed.toLowerCase())) {
        return prev.map((c) =>
          c.name.toLowerCase() === trimmed.toLowerCase() ? { ...c, enabled: true } : c,
        );
      }
      const next: CustomConnector = {
        id: createId('conn'),
        name: trimmed,
        category: 'Custom',
        description: `Custom ${trimmed} connector added from chat.`,
        envKeys: [],
        capabilities: ['Workflow integration', 'Agent context'],
        enabled: true,
        createdAt: Date.now(),
      };
      return [next, ...prev];
    });
  }, []);

  const handleNewChat = useCallback(() => {
    abortRef.current?.abort();
    setStreaming(false);
    setActiveConvId(null);
    setView('chat');
  }, []);

  const handleSelectModel = useCallback(
    (pid: string, mid: string) => {
      setProviderId(pid);
      setModelId(mid);
      if (activeConvId) {
        setConversations((prev) =>
          prev.map((c) => (c.id === activeConvId ? { ...c, providerId: pid, modelId: mid } : c)),
        );
      }
    },
    [activeConvId],
  );

  const handleSyncCatalog = useCallback(async (): Promise<string> => {
    try {
      const res = await fetch('/api/catalog/sync', { method: 'POST' });
      const data = (await res.json()) as {
        message?: string;
        providers?: ProviderInfo[];
        lastSyncedAt?: number | null;
      };
      if (Array.isArray(data.providers)) setProviders(data.providers);
      if (data.lastSyncedAt) setLastSyncedAt(data.lastSyncedAt);
      return data.message ?? 'Catalog sync completed.';
    } catch {
      return 'Unable to reach server sync endpoint.';
    }
  }, []);

  const handleSaveSnippet = useCallback(
    (code: string, language: string) => {
      const ext = extensionForLanguage(language);
      const count = artifacts.filter((a) => a.folder === 'snippets').length + 1;
      const newArtifact: WorkspaceArtifact = {
        id: createId('art'),
        name: `snippet-${count}.${ext}`,
        folder: 'snippets',
        language: language || 'text',
        content: code,
        createdAt: Date.now(),
        conversationId: activeConvId ?? undefined,
      };
      setArtifacts((prev) => [newArtifact, ...prev]);
      setRightOpen(true);
    },
    [artifacts, activeConvId],
  );

  const handleCreateNote = useCallback(() => {
    const count = artifacts.filter((a) => a.folder === 'notes').length + 1;
    const note: WorkspaceArtifact = {
      id: createId('note'),
      name: `note-${count}.md`,
      folder: 'notes',
      language: 'markdown',
      content: `# Note ${count}\n\n`,
      createdAt: Date.now(),
    };
    setArtifacts((prev) => [note, ...prev]);
    setEditingArtifact(note);
  }, [artifacts]);

  const handleUpdateArtifact = useCallback((id: string, name: string, content: string) => {
    setArtifacts((prev) => prev.map((a) => (a.id === id ? { ...a, name, content } : a)));
  }, []);

  const handleDeleteArtifact = useCallback((id: string) => {
    setArtifacts((prev) => prev.filter((a) => a.id !== id));
  }, []);

  const executeStream = useCallback(
    async (
      targetConvId: string,
      historyMessages: ChatMessage[],
      targetProviderId: string,
      targetModelId: string,
      attachment: ImageAttachment | null,
    ) => {
      const isAuto = targetProviderId === 'auto';
      const prov = isAuto ? undefined : providers.find((p) => p.id === targetProviderId);
      const mod = isAuto ? undefined : prov?.models.find((m) => m.id === targetModelId);
      const assistantMsgId = createId('msg');

      const lastUserText =
        [...historyMessages].reverse().find((m) => m.role === 'user')?.content ?? '';
      const matched = detectMentionedConnectors(lastUserText, connectors, customConnectors);

      const placeholder: ChatMessage = {
        id: assistantMsgId,
        role: 'assistant',
        content: '',
        createdAt: Date.now(),
        providerId: targetProviderId,
        providerName: isAuto ? 'Auto Brain' : prov?.name ?? targetProviderId,
        modelId: targetModelId,
        modelName: isAuto ? 'Auto Brain' : mod?.name ?? targetModelId,
        traces: [],
        thoughtText: '',
        suggestedConnectorIds: matched.connectorIds.length > 0 ? matched.connectorIds : undefined,
        suggestedCustomConnector: matched.customPromptName,
      };

      setConversations((prev) =>
        prev.map((c) =>
          c.id === targetConvId
            ? {
                ...c,
                providerId: targetProviderId,
                modelId: targetModelId,
                updatedAt: Date.now(),
                messages: [...historyMessages, placeholder],
              }
            : c,
        ),
      );

      setStreaming(true);
      const controller = new AbortController();
      abortRef.current = controller;

      const updateAssistant = (updater: (m: ChatMessage) => ChatMessage) => {
        setConversations((prev) =>
          prev.map((c) => {
            if (c.id !== targetConvId) return c;
            return {
              ...c,
              updatedAt: Date.now(),
              messages: c.messages.map((m) => (m.id === assistantMsgId ? updater(m) : m)),
            };
          }),
        );
      };

      const memoryBlock = agentMemories
        .filter((m) => m.enabled && m.text.trim())
        .map((m) => `- [${m.category}] ${m.text.trim()}`)
        .join('\n');
      const combinedSystemPrompt = [
        activePersona?.systemPrompt ?? '',
        memoryBlock
          ? `Persistent Super Agent Memory (remember and apply naturally):\n${memoryBlock}`
          : '',
      ]
        .filter(Boolean)
        .join('\n\n') || undefined;

      try {
        await streamChatRequest(
          {
            providerId: targetProviderId,
            modelId: targetModelId,
            mode,
            task: routerTask,
            systemPrompt: combinedSystemPrompt,
            activeConnectors,
            messages: historyMessages
              .filter((m) => !m.error && m.content.trim())
              .map((m) => ({ role: m.role, content: m.content })),
            attachment: attachment
              ? { mimeType: attachment.mimeType, data: attachment.data }
              : null,
            signal: controller.signal,
          },
          {
            onTrace: (step: TraceStep) => {
              updateAssistant((m) => {
                const existing = m.traces ?? [];
                const idx = existing.findIndex((t) => t.id === step.id);
                const next = [...existing];
                if (idx >= 0) next[idx] = step;
                else next.push(step);
                return { ...m, traces: next };
              });
            },
            onThought: (chunk) => {
              updateAssistant((m) => ({
                ...m,
                thoughtText: (m.thoughtText ?? '') + chunk,
              }));
            },
            onDelta: (chunk) => {
              updateAssistant((m) => ({
                ...m,
                content: m.content + chunk,
              }));
            },
            onMedia: (items: ChatMediaItem[]) => {
              updateAssistant((m) => {
                const existing = m.mediaItems ?? [];
                const seen = new Set(existing.map((it) => it.id));
                const merged = [...existing];
                for (const item of items) {
                  if (!seen.has(item.id)) {
                    seen.add(item.id);
                    merged.push(item);
                  }
                }
                return { ...m, mediaItems: merged };
              });
            },
            onDone: (meta) => {
              const resolvedProv = providers.find((p) => p.id === meta.providerId);
              const resolvedMod = resolvedProv?.models.find((item) => item.id === meta.modelId);
              updateAssistant((m) => ({
                ...m,
                providerId: meta.providerId,
                providerName: resolvedProv?.name ?? m.providerName,
                modelId: meta.modelId,
                modelName: resolvedMod?.name ?? meta.modelId,
                durationMs: meta.durationMs,
                estimatedTokens: meta.estimatedTokens,
              }));
            },
            onError: (err) => {
              updateAssistant((m) => ({
                ...m,
                error: err.message,
                retryWithGemini: err.retryWithGemini,
              }));
            },
          },
        );
      } catch (err) {
        if (!controller.signal.aborted) {
          updateAssistant((m) => ({
            ...m,
            error: err instanceof Error ? err.message : 'Streaming request interrupted.',
            retryWithGemini: targetProviderId !== 'gemini',
          }));
        }
      } finally {
        setStreaming(false);
        if (abortRef.current === controller) {
          abortRef.current = null;
        }
      }
    },
    [mode, providers, routerTask, activePersona, agentMemories, activeConnectors, connectors, customConnectors],
  );

  const handleSend = useCallback(
    (text: string, attachment: ImageAttachment | null) => {
      const userMsg: ChatMessage = {
        id: createId('msg'),
        role: 'user',
        content: text,
        createdAt: Date.now(),
        attachment: attachment
          ? {
              name: attachment.name,
              mimeType: attachment.mimeType,
              previewUrl: attachment.previewUrl,
            }
          : undefined,
      };

      if (!activeConversation) {
        const newConvId = createId('conv');
        const title = text.length > 42 ? `${text.slice(0, 42).trim()}…` : text;
        const newConv: Conversation = {
          id: newConvId,
          title,
          createdAt: Date.now(),
          updatedAt: Date.now(),
          mode,
          providerId,
          modelId,
          messages: [userMsg],
        };
        setConversations((prev) => [newConv, ...prev]);
        setActiveConvId(newConvId);
        void executeStream(newConvId, [userMsg], 'auto', 'auto', attachment);
      } else {
        const nextHistory = [...activeConversation.messages, userMsg];
        void executeStream(activeConversation.id, nextHistory, 'auto', 'auto', attachment);
      }
    },
    [activeConversation, executeStream, mode, modelId, providerId],
  );

  const handleAppendMediaMessage = useCallback(
    (query: string, items: ChatMediaItem[], summary: string) => {
      const userMsg: ChatMessage = {
        id: createId('msg'),
        role: 'user',
        content: `Find media: ${query}`,
        createdAt: Date.now(),
      };
      const assistantMsg: ChatMessage = {
        id: createId('msg'),
        role: 'assistant',
        content: summary,
        createdAt: Date.now(),
        providerId: 'pexels',
        providerName: 'Pexels Media',
        modelId: 'pexels-search',
        modelName: 'Pexels Media',
        mediaItems: items,
      };
      if (!activeConversation) {
        const newConvId = createId('conv');
        const title = query.length > 36 ? `Media: ${query.slice(0, 36).trim()}…` : `Media: ${query}`;
        const newConv: Conversation = {
          id: newConvId,
          title,
          createdAt: Date.now(),
          updatedAt: Date.now(),
          mode,
          providerId,
          modelId,
          messages: [userMsg, assistantMsg],
        };
        setConversations((prev) => [newConv, ...prev]);
        setActiveConvId(newConvId);
      } else {
        setConversations((prev) =>
          prev.map((c) =>
            c.id === activeConversation.id
              ? {
                  ...c,
                  updatedAt: Date.now(),
                  messages: [...c.messages, userMsg, assistantMsg],
                }
              : c,
          ),
        );
      }
    },
    [activeConversation, mode, modelId, providerId],
  );

  const handleRetryWithGemini = useCallback(
    (userText: string) => {
      if (!userText.trim()) return;
      setProviderId('gemini');
      setModelId('gemini-helium');
      const baseHistory = activeConversation
        ? activeConversation.messages.slice(0, -1)
        : [];
      if (activeConversation) {
        void executeStream(activeConversation.id, baseHistory, 'gemini', 'gemini-helium', null);
      } else {
        handleSend(userText, null);
      }
    },
    [activeConversation, executeStream, handleSend],
  );

  const handleRegenerate = useCallback(
    (assistantIdx: number) => {
      if (!activeConversation || streaming) return;
      const baseHistory = activeConversation.messages.slice(0, assistantIdx);
      if (baseHistory.length === 0) return;
      void executeStream(activeConversation.id, baseHistory, 'auto', 'auto', null);
    },
    [activeConversation, executeStream, streaming],
  );

  const handleExportChat = () => {
    if (!activeConversation) return;
    const md = [
      `# ${activeConversation.title}`,
      '',
      ...activeConversation.messages.flatMap((m) => [
        `## ${m.role === 'user' ? 'You' : m.modelName || 'Assistant'}`,
        '',
        m.content || m.error || '',
        '',
      ]),
    ].join('\n');
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeConversation.title.replace(/[^a-z0-9-_]+/gi, '-').toLowerCase() || 'chat'}.md`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setTitleMenuOpen(false);
  };

  const handleDeleteConversation = useCallback(
    (id: string) => {
      setConversations((prev) => prev.filter((c) => c.id !== id));
      if (activeConvId === id) {
        setActiveConvId(null);
      }
      setTitleMenuOpen(false);
    },
    [activeConvId],
  );

  const handleRenameConversation = useCallback((id: string, title: string) => {
    setConversations((prev) => prev.map((c) => (c.id === id ? { ...c, title } : c)));
  }, []);

  const handleSaveVoiceTranscript = useCallback(
    (entries: Array<{ role: 'user' | 'assistant'; content: string }>) => {
      if (entries.length === 0) return;
      const newConvId = createId('conv');
      const now = Date.now();
      const firstUser = entries.find((e) => e.role === 'user')?.content ?? 'Voice Call';
      const title =
        firstUser.length > 36 ? `Call: ${firstUser.slice(0, 36).trim()}…` : `Call: ${firstUser}`;
      const msgs: ChatMessage[] = entries.map((e, i) => ({
        id: createId('msg'),
        role: e.role,
        content: e.content,
        createdAt: now + i,
        providerName: e.role === 'assistant' ? 'Voice Call' : undefined,
        modelName: e.role === 'assistant' ? 'Live Voice' : undefined,
      }));
      const conv: Conversation = {
        id: newConvId,
        title,
        createdAt: now,
        updatedAt: now,
        mode: 'chat',
        providerId: 'auto',
        modelId: 'auto',
        messages: msgs,
      };
      setConversations((prev) => [conv, ...prev]);
      setActiveConvId(newConvId);
      setView('chat');
    },
    [],
  );

  const topTitle =
    view === 'memory'
      ? 'Memory & Automations'
      : view === 'gmail'
        ? 'Gmail Workspace'
        : view === 'toolkit'
          ? 'Calls & WhatsApp'
          : view === 'control'
            ? 'Browser & PC'
            : view === 'connectors'
              ? 'Connectors'
              : view === 'compare'
                ? 'Compare Models'
                : view === 'router'
                  ? 'Multi-Provider Router'
                  : view === 'providers'
                    ? 'Providers'
                    : view === 'admin'
                      ? 'Admin Console'
                      : activeConversation?.title ?? 'Super Agent';

  if (isBlocked) {
    return <BlockedAccountScreen />;
  }

  return (
    <div className="relative h-[100dvh] w-screen overflow-hidden text-slate-900 dark:text-slate-100">
      {/* Optical Liquid Glass Backdrop Layer */}
      <div className="liquid-backdrop" aria-hidden="true">
        <img
          src={DARK_BG}
          alt=""
          referrerPolicy="no-referrer"
          className="liquid-backdrop-img"
          style={{ opacity: theme === 'dark' ? 0.92 : 0 }}
        />
        <img
          src={LIGHT_BG}
          alt=""
          referrerPolicy="no-referrer"
          className="liquid-backdrop-img"
          style={{ opacity: theme === 'light' ? 0.95 : 0 }}
        />
        <div className="liquid-caustic liquid-caustic-a" />
        <div className="liquid-caustic liquid-caustic-b" />
      </div>

      {/* Main 3-Pane Liquid Glass Workspace */}
      <div className="relative z-10 flex h-full w-full gap-2 p-2 sm:gap-3 sm:p-3 min-w-0">
        {/* Desktop Left Sidebar */}
        <div className="hidden md:flex h-full shrink-0">
          <SidebarLeft
            open={leftOpen}
            onClose={() => setLeftOpen(false)}
            view={view}
            onChangeView={setView}
            conversations={conversations}
            activeId={activeConvId}
            onNewChat={handleNewChat}
            onSelectConversation={(id) => {
              setActiveConvId(id);
              setView('chat');
            }}
            onDeleteConversation={handleDeleteConversation}
            onRenameConversation={handleRenameConversation}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            searchInputRef={searchInputRef}
            theme={theme}
            onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
            providerCount={providers.length}
            readyCount={readyCount}
            enabledConnectorCount={enabledConnectorCount}
            isAdmin={isAdmin}
            userEmail={user?.email ?? null}
            userDisplayName={profile?.displayName ?? user?.displayName ?? null}
            gmailConnected={gmailConnected}
            onOpenAuth={() => setAuthModalOpen(true)}
            onSignOut={() => {
              void signOut();
              if (view === 'admin') setView('chat');
            }}
          />
        </div>

        {/* Mobile Left Drawer */}
        {leftOpen && (
          <div
            className="md:hidden fixed inset-0 z-40 flex bg-black/45 backdrop-blur-sm p-3"
            onClick={() => setLeftOpen(false)}
          >
            <div className="h-full" onClick={(e) => e.stopPropagation()}>
              <SidebarLeft
                open={true}
                onClose={() => setLeftOpen(false)}
                view={view}
                onChangeView={(v) => {
                  setView(v);
                  setLeftOpen(false);
                }}
                conversations={conversations}
                activeId={activeConvId}
                onNewChat={() => {
                  handleNewChat();
                  setLeftOpen(false);
                }}
                onSelectConversation={(id) => {
                  setActiveConvId(id);
                  setView('chat');
                  setLeftOpen(false);
                }}
                onDeleteConversation={handleDeleteConversation}
                onRenameConversation={handleRenameConversation}
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                searchInputRef={searchInputRef}
                theme={theme}
                onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
                providerCount={providers.length}
                readyCount={readyCount}
                enabledConnectorCount={enabledConnectorCount}
                isAdmin={isAdmin}
                userEmail={user?.email ?? null}
                userDisplayName={profile?.displayName ?? user?.displayName ?? null}
                gmailConnected={gmailConnected}
                onOpenAuth={() => {
                  setAuthModalOpen(true);
                  setLeftOpen(false);
                }}
                onSignOut={() => {
                  void signOut();
                  if (view === 'admin') setView('chat');
                  setLeftOpen(false);
                }}
              />
            </div>
          </div>
        )}

        {/* Center Main Liquid Glass Canvas */}
        <main className="glass-panel flex-1 min-w-0 h-full rounded-2xl flex flex-col overflow-hidden">
          {/* Minimal Slim Top Header */}
          <header className="h-13 px-4 flex items-center justify-between gap-4 border-b border-slate-900/6 dark:border-white/7 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              {!leftOpen && (
                <button
                  type="button"
                  onClick={() => setLeftOpen(true)}
                  aria-label="Open sidebar"
                  title="Open sidebar"
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-900/6 dark:hover:bg-white/8 transition-colors cursor-pointer shrink-0"
                >
                  <PanelLeftOpen className="w-4 h-4" />
                </button>
              )}

              <div ref={titleMenuRef} className="relative min-w-0">
                <button
                  type="button"
                  onClick={() => view === 'chat' && activeConversation && setTitleMenuOpen((v) => !v)}
                  className={`flex items-center gap-1.5 text-[14px] font-medium text-slate-800 dark:text-slate-100 truncate max-w-[320px] ${
                    view === 'chat' && activeConversation
                      ? 'px-2 py-1 -ml-2 rounded-lg hover:bg-slate-900/5 dark:hover:bg-white/7 cursor-pointer'
                      : 'cursor-default'
                  }`}
                >
                  <span className="truncate">{topTitle}</span>
                  {view === 'chat' && activeConversation && (
                    <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  )}
                </button>

                {titleMenuOpen && activeConversation && (
                  <div className="absolute top-full left-0 mt-1.5 w-48 glass-popover rounded-xl p-1.5 z-30 animate-popover-in">
                    <button
                      type="button"
                      onClick={handleExportChat}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-[13px] text-slate-700 dark:text-slate-200 hover:bg-slate-900/6 dark:hover:bg-white/8 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Export Markdown</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteConversation(activeConversation.id)}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-[13px] text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete chat</span>
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {view === 'chat' && (
                <button
                  type="button"
                  onClick={handleNewChat}
                  aria-label="New chat"
                  title="New chat"
                  className="md:hidden w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-900/6 dark:hover:bg-white/8 transition-colors cursor-pointer"
                >
                  <MessageSquarePlus className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setVoiceCallOpen(true)}
                aria-label="Start AI Voice Call"
                title="Start Live AI Voice Call"
                className="w-8 h-8 rounded-lg flex items-center justify-center text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/15 transition-colors cursor-pointer"
              >
                <PhoneCall className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
                aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-900/6 dark:hover:bg-white/8 transition-all duration-200 cursor-pointer"
              >
                {theme === 'dark' ? (
                  <Sun className="w-4 h-4 transition-transform duration-300" />
                ) : (
                  <Moon className="w-4 h-4 transition-transform duration-300" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setRightOpen((v) => !v)}
                aria-label={rightOpen ? 'Collapse workspace panel' : 'Open workspace panel'}
                title={rightOpen ? 'Collapse workspace panel' : 'Open workspace panel'}
                className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-900/6 dark:hover:bg-white/8 transition-colors cursor-pointer"
              >
                {rightOpen ? (
                  <PanelRightClose className="w-4 h-4" />
                ) : (
                  <PanelRightOpen className="w-4 h-4" />
                )}
              </button>
            </div>
          </header>

          {/* Active Workspace View */}
          <div className="flex-1 min-h-0">
            {view === 'chat' && (
              <ChatView
                messages={activeConversation?.messages ?? []}
                streaming={streaming}
                mode={mode}
                onModeChange={setMode}
                routerTask={routerTask}
                onRouterTaskChange={setRouterTask}
                activePersona={activePersona}
                onClearPersona={() => setActivePersona(null)}
                connectors={connectors}
                customConnectors={customConnectors}
                enabledConnectorIds={enabledConnectorIds}
                onToggleConnector={handleToggleConnector}
                onAddCustomConnector={handleAddCustomConnectorFromChat}
                onOpenConnectors={() => setView('connectors')}
                onSend={handleSend}
                onStop={() => {
                  abortRef.current?.abort();
                  setStreaming(false);
                }}
                onRetryWithGemini={handleRetryWithGemini}
                onRegenerate={handleRegenerate}
                onSaveSnippet={handleSaveSnippet}
                onAppendMediaMessage={handleAppendMediaMessage}
                onOpenVoiceCall={() => setVoiceCallOpen(true)}
                gmailConnected={gmailConnected}
                onConnectGmail={connectGmail}
                onOpenGmail={() => setView('gmail')}
                onOpenAgentSquad={() => setAgentSquadOpen(true)}
              />
            )}

            {view === 'memory' && (
              <MemoryAutomationsView
                memories={agentMemories}
                onSaveMemories={setAgentMemories}
                automations={agentAutomations}
                onSaveAutomations={setAgentAutomations}
                onRunAutomation={(prompt, automationId) => {
                  setAgentAutomations((prev) =>
                    prev.map((a) => (a.id === automationId ? { ...a, lastRunAt: Date.now() } : a)),
                  );
                  setView('chat');
                  setMode('agent');
                  handleSend(prompt, null);
                }}
              />
            )}

            {view === 'gmail' && (
              <GmailView
                onSendToChat={(prompt) => {
                  setView('chat');
                  setMode('agent');
                  handleSend(prompt, null);
                }}
              />
            )}

            {view === 'toolkit' && (
              <ToolkitView
                onOpenVoiceCall={() => setVoiceCallOpen(true)}
                onSendToChat={(prompt) => {
                  setView('chat');
                  setMode('agent');
                  handleSend(prompt, null);
                }}
              />
            )}

            {view === 'control' && (
              <ControlView
                onSendToChat={(prompt) => {
                  setView('chat');
                  setMode('agent');
                  handleSend(prompt, null);
                }}
                onAnalyzeScreen={(attachment, prompt) => {
                  setView('chat');
                  setMode('agent');
                  handleSend(prompt, attachment);
                }}
              />
            )}

            {view === 'admin' && <AdminView />}

            {view === 'connectors' && (
              <ConnectorsView
                connectors={connectors}
                enabledIds={enabledConnectorIds}
                onToggleEnabled={handleToggleConnector}
                customConnectors={customConnectors}
                onSaveCustomConnectors={setCustomConnectors}
                onRefresh={fetchConnectors}
                onAskAgent={(connectorName, envKeys) => {
                  const envNote =
                    envKeys.length > 0
                      ? `reading credentials strictly from process.env (${envKeys.join(', ')})`
                      : 'with clean environment-variable config';
                  setView('chat');
                  setMode('agent');
                  handleSend(
                    `Design a production-ready integration workflow for ${connectorName} ${envNote}. Include error handling, retry logic, and copy-ready code or n8n JSON.`,
                    null,
                  );
                }}
              />
            )}

            {view === 'compare' && (
              <CompareView
                providers={providers}
                history={compareHistory}
                onSaveHistory={setCompareHistory}
                onSaveSnippet={handleSaveSnippet}
              />
            )}

            {view === 'router' && (
              <RouterView
                onUseTask={(task) => {
                  setRouterTask(task);
                  handleSelectModel('auto', 'auto');
                  setView('chat');
                }}
              />
            )}

            {view === 'providers' && (
              <ProvidersView
                providers={providers}
                lastSyncedAt={lastSyncedAt}
                onSync={handleSyncCatalog}
                onModelsLoaded={() => void fetchProviders()}
                onUseModel={(pid, mid) => {
                  handleSelectModel(pid, mid);
                  setView('chat');
                }}
              />
            )}
          </div>
        </main>

        {/* Desktop Right Sidebar (Workspace + Providers) */}
        <div className="hidden lg:flex h-full shrink-0">
          <SidebarRight
            open={rightOpen}
            providers={providers}
            activeProviderId={providerId}
            onSelectProvider={(prov) => {
              if (prov.models[0]) {
                handleSelectModel(prov.id, prov.models[0].id);
                setView('chat');
              }
            }}
            onOpenAllProviders={() => setView('providers')}
            artifacts={artifacts}
            onOpenArtifact={setEditingArtifact}
            onCreateNote={handleCreateNote}
            onDeleteArtifact={handleDeleteArtifact}
            activeConversation={activeConversation}
          />
        </div>

        {/* Mobile/Tablet Right Drawer */}
        {rightOpen && (
          <div
            className="lg:hidden fixed inset-0 z-40 flex justify-end bg-black/45 backdrop-blur-sm p-3"
            onClick={() => setRightOpen(false)}
          >
            <div className="h-full" onClick={(e) => e.stopPropagation()}>
              <SidebarRight
                open={true}
                providers={providers}
                activeProviderId={providerId}
                onSelectProvider={(prov) => {
                  if (prov.models[0]) {
                    handleSelectModel(prov.id, prov.models[0].id);
                    setView('chat');
                    setRightOpen(false);
                  }
                }}
                onOpenAllProviders={() => {
                  setView('providers');
                  setRightOpen(false);
                }}
                artifacts={artifacts}
                onOpenArtifact={(art) => {
                  setEditingArtifact(art);
                  setRightOpen(false);
                }}
                onCreateNote={() => {
                  handleCreateNote();
                  setRightOpen(false);
                }}
                onDeleteArtifact={handleDeleteArtifact}
                activeConversation={activeConversation}
              />
            </div>
          </div>
        )}
      </div>

      {/* Artifact Preview & Editor Modal */}
      <ArtifactModal
        artifact={editingArtifact}
        onClose={() => setEditingArtifact(null)}
        onUpdate={handleUpdateArtifact}
      />

      {/* Login / Register / Email Verification Modal */}
      <AuthModal />

      {/* Live AI Voice-to-Voice Call Modal */}
      <VoiceCallModal
        open={voiceCallOpen}
        onClose={() => setVoiceCallOpen(false)}
        activeConnectors={activeConnectors}
        onSaveTranscript={handleSaveVoiceTranscript}
      />

      {/* Searchable 683+ Specialist Agent Roster */}
      <AgentSquadModal
        open={agentSquadOpen}
        onClose={() => setAgentSquadOpen(false)}
        activePersonaId={activePersona?.id ?? null}
        onSelectPersona={(persona) => {
          setActivePersona(persona);
          setRouterTask(persona.routerTask ?? 'fusion');
          setView('chat');
          setMode('agent');
        }}
      />
    </div>
  );
}
