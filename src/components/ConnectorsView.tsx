import { useMemo, useState } from 'react';
import {
  Activity,
  Check,
  ExternalLink,
  Plug,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type {
  ConnectorCategory,
  ConnectorInfo,
  ConnectorVerifyResult,
  CustomConnector,
} from '../types.ts';
import { createId } from '../utils/storage.ts';

interface ConnectorsViewProps {
  connectors: ConnectorInfo[];
  enabledIds: string[];
  onToggleEnabled: (id: string) => void;
  customConnectors: CustomConnector[];
  onSaveCustomConnectors: (items: CustomConnector[]) => void;
  onRefresh: () => Promise<void>;
  onAskAgent: (connectorName: string, envKeys: string[]) => void;
}

const CATEGORIES: Array<'All' | ConnectorCategory> = [
  'All',
  'Social & Video',
  'Cloud & Dev',
  'Automation & Storage',
  'AI Media APIs',
  'Custom',
];

function isValidHttpsUrl(raw: string): boolean {
  if (!raw.trim()) return true;
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function ConnectorsView({
  connectors,
  enabledIds,
  onToggleEnabled,
  customConnectors,
  onSaveCustomConnectors,
  onRefresh,
  onAskAgent,
}: ConnectorsViewProps) {
  const [category, setCategory] = useState<'All' | ConnectorCategory>('All');
  const [statusFilter, setStatusFilter] = useState<'all' | 'enabled' | 'configured' | 'missing'>('all');
  const [search, setSearch] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [verifyingAll, setVerifyingAll] = useState(false);

  // Custom connector form state (metadata & env var names only — NO secret values)
  const [name, setName] = useState('');
  const [customCategory, setCustomCategory] = useState<ConnectorCategory>('Custom');
  const [description, setDescription] = useState('');
  const [docsUrl, setDocsUrl] = useState('');
  const [envKeyNames, setEnvKeyNames] = useState('');
  const [capabilitiesText, setCapabilitiesText] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [verifyMap, setVerifyMap] = useState<Record<string, ConnectorVerifyResult>>({});
  const [verifyingId, setVerifyingId] = useState<string | null>(null);

  const handleVerify = async (id: string) => {
    setVerifyingId(id);
    try {
      const res = await fetch(`/api/connectors/${encodeURIComponent(id)}/verify`, {
        method: 'POST',
      });
      const data = (await res.json()) as ConnectorVerifyResult;
      if (data && data.id) {
        setVerifyMap((prev) => ({ ...prev, [id]: data }));
      }
    } catch {
      setVerifyMap((prev) => ({
        ...prev,
        [id]: {
          id,
          reachable: false,
          status: 'error',
          latencyMs: null,
          message: 'Verification request failed.',
          checkedAt: Date.now(),
        },
      }));
    } finally {
      setVerifyingId(null);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
    }
  };

  const handleVerifyAllConfigured = async () => {
    const targets = connectors.filter((c) => c.configured);
    if (targets.length === 0) return;
    setVerifyingAll(true);
    try {
      await Promise.all(targets.map((c) => handleVerify(c.id)));
    } finally {
      setVerifyingAll(false);
    }
  };

  const enabledSet = useMemo(() => new Set(enabledIds), [enabledIds]);

  const combined = useMemo(() => {
    const builtin = connectors.map((c) => ({
      kind: 'builtin' as const,
      id: c.id,
      name: c.name,
      category: c.category as ConnectorCategory,
      description: c.description,
      docsUrl: c.docsUrl,
      envKeys: c.envKeys,
      capabilities: c.capabilities,
      configured: c.configured,
      missingEnvKeys: c.missingEnvKeys,
      enabled: enabledSet.has(c.id),
      mcpRef: c.mcpRef,
    }));

    const custom = customConnectors.map((c) => ({
      kind: 'custom' as const,
      id: c.id,
      name: c.name,
      category: c.category,
      description: c.description,
      docsUrl: c.docsUrl ?? '',
      envKeys: c.envKeys,
      capabilities: c.capabilities,
      configured: false,
      missingEnvKeys: c.envKeys,
      enabled: c.enabled,
      mcpRef: undefined,
    }));

    return [...custom, ...builtin];
  }, [connectors, customConnectors, enabledSet]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return combined.filter((item) => {
      if (category !== 'All' && item.category !== category) return false;
      if (statusFilter === 'enabled' && !item.enabled) return false;
      if (statusFilter === 'configured' && !item.configured) return false;
      if (statusFilter === 'missing' && item.configured) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.capabilities.some((cap) => cap.toLowerCase().includes(q)) ||
        item.envKeys.some((k) => k.toLowerCase().includes(q))
      );
    });
  }, [combined, category, statusFilter, search]);

  const enabledCount =
    enabledIds.filter((id) => connectors.some((c) => c.id === id)).length +
    customConnectors.filter((c) => c.enabled).length;
  const configuredCount = connectors.filter((c) => c.configured).length;

  const handleAddCustom = () => {
    const trimmedName = name.trim();
    if (!trimmedName) {
      setFormError('Enter a connector or plugin name.');
      return;
    }
    if (!isValidHttpsUrl(docsUrl)) {
      setFormError('Docs or MCP URL must start with https://');
      return;
    }

    const envKeys = envKeyNames
      .split(',')
      .map((s) => s.trim().toUpperCase().replace(/[^A-Z0-9_]/g, ''))
      .filter((s) => s.length > 0)
      .slice(0, 6);

    const capabilities = capabilitiesText
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s.length > 0)
      .slice(0, 8);

    const next: CustomConnector = {
      id: createId('conn'),
      name: trimmedName.slice(0, 60),
      category: customCategory,
      description:
        description.trim().slice(0, 220) || 'Custom connector plugin registered for chat agents.',
      docsUrl: docsUrl.trim() || undefined,
      envKeys,
      capabilities: capabilities.length > 0 ? capabilities : ['Custom integration'],
      enabled: true,
      createdAt: Date.now(),
    };

    onSaveCustomConnectors([next, ...customConnectors]);
    setName('');
    setDescription('');
    setDocsUrl('');
    setEnvKeyNames('');
    setCapabilitiesText('');
    setCustomCategory('Custom');
    setFormError(null);
    setShowAddForm(false);
  };

  const toggleCustomEnabled = (id: string) => {
    onSaveCustomConnectors(
      customConnectors.map((c) => (c.id === id ? { ...c, enabled: !c.enabled } : c)),
    );
  };

  const deleteCustom = (id: string) => {
    onSaveCustomConnectors(customConnectors.filter((c) => c.id !== id));
  };

  return (
    <div className="h-full overflow-y-auto prism-scroll px-4 sm:px-8 py-6 animate-view-fade">
      <div className="max-w-5xl mx-auto space-y-6 pb-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="text-[26px] font-semibold tracking-tight text-slate-900 dark:text-white leading-tight">
              Connectors & Plugins
            </h1>
            <p className="mt-1.5 text-[14px] text-slate-600 dark:text-slate-400">
              Enable TikTok, Facebook, YouTube, Vercel, Supabase, automation tools, or your own
              custom plugins so chat agents know your exact target stack. GitHub search and Vercel
              deployment status are available as read-only agent tools when enabled and configured.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => void handleRefresh()}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-[12.5px] font-medium glass-surface glass-surface-interactive text-slate-800 dark:text-slate-100 cursor-pointer whitespace-nowrap disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
            {configuredCount > 0 && (
              <button
                type="button"
                onClick={() => void handleVerifyAllConfigured()}
                disabled={verifyingAll}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-[12.5px] font-medium glass-surface glass-surface-interactive text-emerald-700 dark:text-emerald-400 cursor-pointer whitespace-nowrap disabled:opacity-50"
              >
                <Activity className={`w-3.5 h-3.5 ${verifyingAll ? 'animate-pulse' : ''}`} />
                <span>{verifyingAll ? 'Verifying...' : `Verify Ready (${configuredCount})`}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowAddForm((v) => !v)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-[13px] font-medium glass-btn-primary cursor-pointer whitespace-nowrap"
            >
              {showAddForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
              <span>{showAddForm ? 'Cancel' : 'Add Custom Plugin'}</span>
            </button>
          </div>
        </div>

        {/* Summary Strip */}
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[13px] text-slate-600 dark:text-slate-400 border-b border-slate-900/6 dark:border-white/7 pb-4">
          <div>
            <span className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
              {enabledCount}
            </span>{' '}
            enabled for agents
          </div>
          <div>
            <span className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
              {configuredCount}/{connectors.length}
            </span>{' '}
            with server secrets set
          </div>
          <div>
            <span className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
              {customConnectors.length}
            </span>{' '}
            custom plugins
          </div>
          <span className="text-[12px] text-slate-500 dark:text-slate-400">
            Store real tokens only in Settings → Secrets.
          </span>
        </div>

        {/* Add Custom Connector / Plugin Form */}
        {showAddForm && (
          <section className="glass-surface rounded-2xl p-5 space-y-3.5">
            <div>
              <h2 className="text-[15px] font-semibold text-slate-900 dark:text-white">
                Register Custom Connector / Plugin
              </h2>
              <p className="text-[12.5px] text-slate-500 dark:text-slate-400 mt-0.5">
                Add metadata and required environment variable <strong>names</strong> only (never
                paste actual API keys or passwords here).
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Plugin name (e.g. Shopify Admin, CapCut Cloud)"
                className="w-full px-3 py-2 rounded-xl text-[13px] glass-surface text-slate-900 dark:text-white placeholder:text-slate-400 outline-none"
              />
              <select
                value={customCategory}
                onChange={(e) => setCustomCategory(e.target.value as ConnectorCategory)}
                className="w-full px-3 py-2 rounded-xl text-[13px] glass-surface text-slate-900 dark:text-white outline-none cursor-pointer"
              >
                {CATEGORIES.filter((c) => c !== 'All').map((c) => (
                  <option key={c} value={c} className="bg-white dark:bg-slate-900">
                    {c}
                  </option>
                ))}
              </select>
              <input
                type="url"
                value={docsUrl}
                onChange={(e) => setDocsUrl(e.target.value)}
                placeholder="Optional HTTPS docs or MCP repo URL"
                className="w-full px-3 py-2 rounded-xl text-[13px] glass-surface text-slate-900 dark:text-white placeholder:text-slate-400 outline-none"
              />
              <input
                type="text"
                value={envKeyNames}
                onChange={(e) => setEnvKeyNames(e.target.value)}
                placeholder="Env var names (e.g. MY_APP_TOKEN, MY_APP_URL)"
                className="w-full px-3 py-2 rounded-xl text-[13px] font-mono glass-surface text-slate-900 dark:text-white placeholder:text-slate-400 outline-none"
              />
            </div>

            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What should agents use this plugin for?"
              className="w-full px-3 py-2 rounded-xl text-[13px] glass-surface text-slate-900 dark:text-white placeholder:text-slate-400 outline-none"
            />
            <input
              type="text"
              value={capabilitiesText}
              onChange={(e) => setCapabilitiesText(e.target.value)}
              placeholder="Capabilities, comma-separated (e.g. webhooks, uploads, analytics)"
              className="w-full px-3 py-2 rounded-xl text-[13px] glass-surface text-slate-900 dark:text-white placeholder:text-slate-400 outline-none"
            />

            {formError && (
              <p className="text-[12.5px] text-rose-600 dark:text-rose-400">{formError}</p>
            )}

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowAddForm(false);
                  setFormError(null);
                }}
                className="px-3.5 py-2 rounded-xl text-[12.5px] font-medium glass-surface text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleAddCustom}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-[12.5px] font-medium glass-btn-primary cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Save Plugin</span>
              </button>
            </div>
          </section>
        )}

        {/* Filter Bar */}
        <div className="space-y-2.5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-center gap-1 overflow-x-auto pb-1">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`px-2.5 py-1 rounded-lg text-[12px] font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    category === cat
                      ? 'glass-active text-slate-900 dark:text-white'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="relative w-full md:w-64 shrink-0">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search connectors..."
                className="w-full pl-8 pr-3 py-1.5 rounded-xl text-[13px] glass-surface text-slate-900 dark:text-white placeholder:text-slate-400 outline-none"
              />
            </div>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto">
            {([
              { id: 'all', label: 'All' },
              { id: 'enabled', label: `Enabled (${enabledCount})` },
              { id: 'configured', label: `Secrets Ready (${configuredCount})` },
              { id: 'missing', label: 'Needs Key' },
            ] as const).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`px-2.5 py-1 rounded-lg text-[11.5px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
                  statusFilter === tab.id
                    ? 'glass-active text-slate-900 dark:text-white'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Connectors Grid */}
        {filtered.length === 0 ? (
          <div className="glass-surface rounded-2xl p-8 text-center text-[13.5px] text-slate-500 dark:text-slate-400">
            No connectors match that filter.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {filtered.map((item) => (
              <article
                key={item.id}
                className={`glass-surface rounded-2xl p-4 flex flex-col justify-between gap-3 min-w-0 ${
                  item.enabled ? 'ring-1 ring-slate-900/20 dark:ring-white/25' : ''
                }`}
              >
                <div className="min-w-0 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex items-center gap-2">
                      <span className="w-7 h-7 rounded-lg glass-surface flex items-center justify-center shrink-0 text-slate-700 dark:text-slate-200">
                        <Plug className="w-3.5 h-3.5" />
                      </span>
                      <div className="min-w-0">
                        <h3 className="text-[14.5px] font-semibold text-slate-900 dark:text-white truncate">
                          {item.name}
                        </h3>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {item.category} ·{' '}
                          {item.kind === 'custom'
                            ? 'Custom plugin'
                            : item.configured
                              ? 'Secrets ready'
                              : 'Needs secret'}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {item.docsUrl && (
                        <a
                          href={item.docsUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Open ${item.name} docs`}
                          title="Documentation"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                      {item.kind === 'custom' && (
                        <button
                          type="button"
                          onClick={() => deleteCustom(item.id)}
                          aria-label={`Delete ${item.name}`}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <p className="text-[12.5px] leading-relaxed text-slate-600 dark:text-slate-300">
                    {item.description}
                  </p>

                  {item.envKeys.length > 0 && (
                    <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate" title={item.envKeys.join(', ')}>
                      Env: {item.envKeys.join(', ')}
                    </div>
                  )}

                  {item.kind === 'builtin' && verifyMap[item.id] && (
                    <div
                      className={`text-[11.5px] leading-snug font-mono tabular-nums ${
                        verifyMap[item.id].status === 'verified'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : verifyMap[item.id].status === 'configured'
                            ? 'text-sky-700 dark:text-sky-300'
                            : verifyMap[item.id].status === 'unconfigured'
                              ? 'text-amber-700 dark:text-amber-300'
                              : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {verifyMap[item.id].message}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-1.5 pt-1">
                  <button
                    type="button"
                    onClick={() =>
                      item.kind === 'custom'
                        ? toggleCustomEnabled(item.id)
                        : onToggleEnabled(item.id)
                    }
                    className={`flex-1 flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[12px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
                      item.enabled
                        ? 'glass-active text-slate-900 dark:text-white'
                        : 'glass-surface glass-surface-interactive text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {item.enabled ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Enabled</span>
                      </>
                    ) : (
                      <span>Enable</span>
                    )}
                  </button>

                  {item.kind === 'builtin' && (
                    <button
                      type="button"
                      onClick={() => void handleVerify(item.id)}
                      disabled={verifyingId === item.id}
                      title="Run live server-side verification"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[12px] font-medium glass-surface glass-surface-interactive text-slate-700 dark:text-slate-200 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
                    >
                      <Activity
                        className={`w-3.5 h-3.5 ${verifyingId === item.id ? 'animate-pulse' : ''}`}
                      />
                      <span>{verifyingId === item.id ? 'Checking' : 'Verify'}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => onAskAgent(item.name, item.envKeys)}
                    className="px-2.5 py-1.5 rounded-xl text-[12px] font-medium glass-surface glass-surface-interactive text-slate-700 dark:text-slate-200 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Build Flow
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
