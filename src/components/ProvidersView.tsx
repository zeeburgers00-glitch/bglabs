import { useMemo, useState } from 'react';
import {
  Activity,
  ArrowRight,
  Check,
  Copy,
  ExternalLink,
  ListRestart,
  RefreshCw,
  Search,
} from 'lucide-react';
import type { ModelEntry, ProviderInfo, ProviderProbeResult } from '../types.ts';

interface ProvidersViewProps {
  providers: ProviderInfo[];
  lastSyncedAt: number | null;
  onSync: () => Promise<string>;
  onUseModel: (providerId: string, modelId: string) => void;
  onModelsLoaded?: () => void;
}

type FilterMode = 'all' | 'ready' | 'keyless' | 'provider' | 'inference';

export function ProvidersView({
  providers,
  lastSyncedAt,
  onSync,
  onUseModel,
  onModelsLoaded,
}: ProvidersViewProps) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<FilterMode>('all');
  const [syncing, setSyncing] = useState(false);
  const [probingAll, setProbingAll] = useState(false);
  const [probingId, setProbingId] = useState<string | null>(null);
  const [probes, setProbes] = useState<Record<string, ProviderProbeResult>>({});
  const [loadingModelsId, setLoadingModelsId] = useState<string | null>(null);
  const [liveModels, setLiveModels] = useState<Record<string, ModelEntry[]>>({});
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return providers.filter((p) => {
      if (filter === 'ready' && !p.available) return false;
      if (filter === 'keyless' && !p.keyless) return false;
      if (filter === 'provider' && p.category !== 'provider') return false;
      if (filter === 'inference' && p.category !== 'inference') return false;
      if (!q) return true;
      const models = liveModels[p.id] ?? p.models;
      return (
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        models.some((m) => m.name.toLowerCase().includes(q) || m.id.toLowerCase().includes(q))
      );
    });
  }, [providers, search, filter, liveModels]);

  const handleSync = async () => {
    setSyncing(true);
    setStatusBanner(null);
    const msg = await onSync();
    setStatusBanner(msg);
    setSyncing(false);
  };

  const handleProbeAll = async () => {
    setProbingAll(true);
    setStatusBanner(null);
    try {
      const res = await fetch('/api/providers/probe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const data = (await res.json()) as { results?: ProviderProbeResult[] };
      if (Array.isArray(data.results)) {
        const next: Record<string, ProviderProbeResult> = {};
        for (const r of data.results) next[r.providerId] = r;
        setProbes((prev) => ({ ...prev, ...next }));
        const online = data.results.filter((r) => r.reachable).length;
        setStatusBanner(`Probed ${data.results.length} ready endpoints (${online} reachable).`);
      }
    } catch {
      setStatusBanner('Could not run endpoint probe right now.');
    } finally {
      setProbingAll(false);
    }
  };

  const handleProbeOne = async (providerId: string) => {
    setProbingId(providerId);
    try {
      const res = await fetch('/api/providers/probe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ providerId }),
      });
      const data = (await res.json()) as { results?: ProviderProbeResult[] };
      const item = data.results?.[0];
      if (item) {
        setProbes((prev) => ({ ...prev, [providerId]: item }));
      }
    } catch {
      // ignore transient error
    } finally {
      setProbingId(null);
    }
  };

  const handleFetchModels = async (provider: ProviderInfo) => {
    setLoadingModelsId(provider.id);
    try {
      const res = await fetch(`/api/providers/${encodeURIComponent(provider.id)}/models`);
      const data = (await res.json()) as {
        models?: ModelEntry[];
        message?: string;
        source?: string;
      };
      if (Array.isArray(data.models) && data.models.length > 0) {
        setLiveModels((prev) => ({ ...prev, [provider.id]: data.models ?? provider.models }));
        if (data.source === 'live') {
          onModelsLoaded?.();
        }
      }
      if (data.message) setStatusBanner(data.message);
    } catch {
      setStatusBanner(`Could not query models for ${provider.name}.`);
    } finally {
      setLoadingModelsId(null);
    }
  };

  const copyBaseUrl = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedUrl(url);
      setTimeout(() => setCopiedUrl(null), 1600);
    } catch {
      // ignore
    }
  };

  const readyCount = providers.filter((p) => p.available).length;
  const keylessCount = providers.filter((p) => p.keyless).length;
  const totalModels = providers.reduce(
    (sum, p) => sum + (liveModels[p.id]?.length ?? p.models.length),
    0,
  );

  return (
    <div className="h-full overflow-y-auto prism-scroll px-4 sm:px-8 py-6 animate-view-fade">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div>
            <h1 className="text-[26px] font-semibold tracking-tight text-slate-900 dark:text-white leading-tight">
              Model Catalog
            </h1>
            <p className="mt-1.5 text-[14px] text-slate-600 dark:text-slate-400 tabular-nums">
              {providers.length} providers · {readyCount} ready now · {keylessCount} keyless ·{' '}
              {totalModels} indexed models
            </p>
          </div>

          <div className="flex items-center flex-wrap gap-2">
            <button
              type="button"
              onClick={handleProbeAll}
              disabled={probingAll}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl glass-surface glass-surface-interactive text-[13px] font-medium text-slate-800 dark:text-slate-100 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Activity className={`w-3.5 h-3.5 ${probingAll ? 'animate-pulse' : ''}`} />
              <span>{probingAll ? 'Testing...' : 'Test Latency'}</span>
            </button>
            <button
              type="button"
              onClick={handleSync}
              disabled={syncing}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl glass-btn-primary text-[13px] font-medium cursor-pointer whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
              <span>{syncing ? 'Refreshing...' : 'Refresh Catalog'}</span>
            </button>
          </div>
        </div>

        {statusBanner && (
          <div className="text-[12.5px] text-slate-700 dark:text-slate-200 px-3.5 py-2 rounded-xl glass-surface">
            {statusBanner}
            {lastSyncedAt && (
              <span className="ml-2 font-mono text-[11px] text-slate-400 tabular-nums">
                ({new Date(lastSyncedAt).toLocaleTimeString()})
              </span>
            )}
          </div>
        )}

        {/* Filter & Search Bar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 rounded-xl glass-surface overflow-x-auto">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'ready', label: 'Ready Now' },
                { id: 'keyless', label: 'Keyless' },
                { id: 'provider', label: 'Provider APIs' },
                { id: 'inference', label: 'Inference' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-[12.5px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  filter === tab.id
                    ? 'glass-active text-slate-900 dark:text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative w-full md:w-72">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search providers or models..."
              className="w-full pl-8 pr-3 py-2 rounded-xl text-[13px] glass-surface text-slate-900 dark:text-white placeholder:text-slate-400 outline-none"
            />
          </div>
        </div>

        {/* Provider Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pb-6">
          {filtered.map((provider) => {
            const probe = probes[provider.id];
            const models = liveModels[provider.id] ?? provider.models;
            const statusText =
              provider.source === 'built-in'
                ? 'Built-in active'
                : provider.source === 'keyless'
                  ? 'Keyless ready'
                  : provider.source === 'env'
                    ? 'Configured on server'
                    : `Requires ${provider.envKey}`;

            return (
              <article
                key={provider.id}
                className="glass-surface rounded-2xl p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className="text-[16px] font-semibold text-slate-900 dark:text-white tracking-tight">
                        {provider.name}
                      </h2>
                      <div className="mt-0.5 text-[12px] text-slate-500 dark:text-slate-400">
                        {provider.category === 'provider' ? 'Provider API' : 'Inference Provider'}
                        <span aria-hidden="true"> · </span>
                        <span className={provider.available ? 'text-slate-700 dark:text-slate-200 font-medium' : ''}>
                          {statusText}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {provider.available && (
                        <button
                          type="button"
                          onClick={() => handleProbeOne(provider.id)}
                          disabled={probingId === provider.id}
                          title={`Probe ${provider.name} latency`}
                          aria-label={`Probe ${provider.name} latency`}
                          className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-900/6 dark:hover:bg-white/8 transition-colors cursor-pointer"
                        >
                          <Activity className={`w-3.5 h-3.5 ${probingId === provider.id ? 'animate-pulse' : ''}`} />
                        </button>
                      )}
                      {provider.available && provider.apiStyle === 'openai' && (
                        <button
                          type="button"
                          onClick={() => handleFetchModels(provider)}
                          disabled={loadingModelsId === provider.id}
                          title={`Fetch live models from ${provider.name}`}
                          aria-label={`Fetch live models from ${provider.name}`}
                          className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-900/6 dark:hover:bg-white/8 transition-colors cursor-pointer"
                        >
                          <ListRestart className={`w-3.5 h-3.5 ${loadingModelsId === provider.id ? 'animate-spin' : ''}`} />
                        </button>
                      )}
                      <a
                        href={provider.docsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={`${provider.name} documentation`}
                        aria-label={`${provider.name} documentation`}
                        className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-900/6 dark:hover:bg-white/8 transition-colors shrink-0"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  </div>

                  {probe && (
                    <div
                      className={`mt-2.5 text-[12px] font-mono tabular-nums ${
                        probe.reachable
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {probe.reachable ? 'Reachable' : 'Unavailable'}
                      {probe.latencyMs !== null ? ` · ${probe.latencyMs}ms` : ''}
                      {' · '}
                      <span className="font-sans text-slate-500 dark:text-slate-400">
                        {probe.message}
                      </span>
                    </div>
                  )}

                  <p className="mt-3 text-[13.5px] leading-relaxed text-slate-600 dark:text-slate-300">
                    {provider.description}
                  </p>

                  {/* Base URL & Rate Limit */}
                  <div className="mt-3.5 space-y-1.5 text-[12px]">
                    <div className="flex items-center justify-between gap-2 text-slate-500 dark:text-slate-400">
                      <span className="font-mono truncate">{provider.baseUrl}</span>
                      <button
                        type="button"
                        onClick={() => copyBaseUrl(provider.baseUrl)}
                        className="flex items-center gap-1 text-[11.5px] hover:text-slate-900 dark:hover:text-white shrink-0 cursor-pointer"
                      >
                        {copiedUrl === provider.baseUrl ? (
                          <Check className="w-3 h-3" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                        <span>{copiedUrl === provider.baseUrl ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>
                    <div className="text-[12px] text-slate-500 dark:text-slate-400 tabular-nums">
                      {provider.rateLimits}
                      {provider.regionNote ? ` · ${provider.regionNote}` : ''}
                    </div>
                  </div>

                  {/* Models list */}
                  <div className="mt-4 pt-3 border-t border-slate-900/6 dark:border-white/7 space-y-1 max-h-56 overflow-y-auto prism-scroll">
                    {models.map((model) => (
                      <div
                        key={model.id}
                        className="flex items-center justify-between gap-3 py-1.5 text-[12.5px]"
                      >
                        <div className="min-w-0">
                          <div className="font-medium text-slate-800 dark:text-slate-100 truncate">
                            {model.name}
                          </div>
                          <div className="font-mono text-[11px] text-slate-400 dark:text-slate-500 truncate">
                            {model.id} · {model.contextWindow}
                          </div>
                        </div>

                        {provider.available && (
                          <button
                            type="button"
                            onClick={() => onUseModel(provider.id, model.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11.5px] font-medium hover:bg-slate-900/8 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                          >
                            <span>Use</span>
                            <ArrowRight className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {!provider.available && provider.envKey && (
                  <div className="pt-2.5 border-t border-slate-900/6 dark:border-white/7 text-[11.5px] text-slate-500 dark:text-slate-400">
                    Add <code className="font-mono text-slate-700 dark:text-slate-200">{provider.envKey}</code> in server environment variables to activate.
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </div>
    </div>
  );
}
