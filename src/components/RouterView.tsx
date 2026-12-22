import { useCallback, useEffect, useState } from 'react';
import {
  ArrowRight,
  Check,
  Copy,
  RefreshCw,
  RotateCcw,
} from 'lucide-react';
import type { RouterStatusResponse, RouterTask } from '../types.ts';

interface RouterViewProps {
  onUseTask: (task: RouterTask) => void;
}

const PYTHON_SNIPPET = `import os
from dotenv import load_dotenv
from openai import OpenAI

load_dotenv()

client = OpenAI(
    api_key=os.getenv("GROQ_API_KEY"),
    base_url="https://api.groq.com/openai/v1",
)

response = client.chat.completions.create(
    model="openai/gpt-oss-20b",
    messages=[{"role": "user", "content": "Hello! Introduce yourself."}],
)

print(response.choices[0].message.content)`;

export function RouterView({ onUseTask }: RouterViewProps) {
  const [status, setStatus] = useState<RouterStatusResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [resetting, setResetting] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  const loadStatus = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/router/status');
      if (!res.ok) return;
      const data = (await res.json()) as RouterStatusResponse;
      setStatus(data);
    } catch {
      // ignore transient network error
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  const handleReset = async () => {
    setResetting(true);
    try {
      const res = await fetch('/api/router/reset', { method: 'POST' });
      if (res.ok) {
        const data = (await res.json()) as RouterStatusResponse;
        setStatus(data);
      }
    } catch {
      // ignore
    } finally {
      setResetting(false);
    }
  };

  const handleCopyPython = async () => {
    try {
      await navigator.clipboard.writeText(PYTHON_SNIPPET);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1600);
    } catch {
      // ignore
    }
  };

  const activeMetrics = status?.metrics.filter((m) => m.available || m.requests > 0) ?? [];

  return (
    <div className="h-full overflow-y-auto prism-scroll px-4 sm:px-8 py-6 animate-view-fade">
      <div className="max-w-5xl mx-auto space-y-6 pb-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="text-[26px] font-semibold tracking-tight text-slate-900 dark:text-white leading-tight">
              Multi-Provider Router
            </h1>
            <p className="mt-1.5 text-[14px] text-slate-600 dark:text-slate-400 max-w-[64ch]">
              Routes requests to the right free-tier model by task, skips providers on 429 cooldown,
              retries transient failures, and fails over automatically with zero local GPU load.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={loadStatus}
              disabled={loading}
              className="inline-flex items-center gap-2 px-3 py-2 rounded-xl glass-surface glass-surface-interactive text-[13px] font-medium text-slate-800 dark:text-slate-100 cursor-pointer whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={handleReset}
              disabled={resetting}
              className="inline-flex items-center gap-2 px-3 py-2 rounded-xl glass-surface glass-surface-interactive text-[13px] font-medium text-slate-700 dark:text-slate-200 cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Counters</span>
            </button>
          </div>
        </div>

        {/* Live Session Totals */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: 'Requests', value: status?.totals.requests ?? 0 },
            { label: 'Failovers', value: status?.totals.failovers ?? 0 },
            { label: '429 Cooldowns', value: status?.totals.rateLimits429 ?? 0 },
            { label: 'Est. Tokens', value: status?.totals.estimatedTokens ?? 0 },
          ].map((stat) => (
            <div key={stat.label} className="glass-surface rounded-2xl p-4">
              <div className="text-[12px] text-slate-500 dark:text-slate-400">{stat.label}</div>
              <div className="mt-1 text-[22px] font-semibold font-mono tabular-nums text-slate-900 dark:text-white">
                {stat.value.toLocaleString()}
              </div>
            </div>
          ))}
        </div>

        {/* Task Routing Matrix */}
        <section className="space-y-3">
          <h2 className="text-[15px] font-semibold text-slate-900 dark:text-white tracking-tight">
            Task Routing Profiles
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {(status?.plans ?? []).map((plan) => (
              <article
                key={plan.task}
                className="glass-surface rounded-2xl p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-[15.5px] font-semibold text-slate-900 dark:text-white">
                        {plan.label}
                      </h3>
                      <p className="mt-1 text-[13px] text-slate-600 dark:text-slate-400 leading-relaxed">
                        {plan.description}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onUseTask(plan.task)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[12px] font-medium glass-btn-primary cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <span>Use</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-900/6 dark:border-white/7 space-y-1.5">
                    {plan.chain.slice(0, 5).map((hop, idx) => (
                      <div
                        key={`${plan.task}:${hop.providerId}:${hop.modelId}`}
                        className="flex items-center justify-between gap-2 text-[12.5px]"
                      >
                        <div className="min-w-0 flex items-center gap-2">
                          <span className="font-mono text-[11px] text-slate-400 tabular-nums w-4 shrink-0">
                            {idx + 1}.
                          </span>
                          <span
                            className={`truncate ${
                              hop.available
                                ? 'text-slate-800 dark:text-slate-100 font-medium'
                                : 'text-slate-400 dark:text-slate-500'
                            }`}
                          >
                            {hop.providerName}
                          </span>
                          <span className="text-slate-400 dark:text-slate-500 truncate font-mono text-[11px]">
                            {hop.modelName}
                          </span>
                        </div>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 shrink-0 whitespace-nowrap">
                          {hop.inCooldown
                            ? 'Cooldown'
                            : hop.available
                              ? idx === 0
                                ? 'Primary'
                                : 'Backup'
                              : 'Env needed'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* Live Provider Quotas & Health Table */}
        <section className="space-y-3">
          <h2 className="text-[15px] font-semibold text-slate-900 dark:text-white tracking-tight">
            Provider Usage & Rate Limits
          </h2>

          <div className="glass-surface rounded-2xl overflow-hidden">
            <div className="overflow-x-auto prism-scroll">
              <table className="w-full text-left text-[13px] border-collapse">
                <thead className="border-b border-slate-900/8 dark:border-white/8 text-[12px] text-slate-500 dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-3 font-medium">Provider</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-4 py-3 font-medium text-right">Requests</th>
                    <th className="px-4 py-3 font-medium text-right">429s</th>
                    <th className="px-4 py-3 font-medium text-right">Est. Tokens</th>
                    <th className="px-4 py-3 font-medium text-right">Avg Latency</th>
                  </tr>
                </thead>
                <tbody>
                  {activeMetrics.map((m) => {
                    const cooldownSec = m.cooldownUntil
                      ? Math.max(0, Math.ceil((m.cooldownUntil - Date.now()) / 1000))
                      : 0;
                    const statusLabel =
                      cooldownSec > 0
                        ? `Cooldown (${cooldownSec}s)`
                        : m.source === 'built-in'
                          ? 'Built-in'
                          : m.source === 'keyless'
                            ? 'Keyless'
                            : m.available
                              ? 'Ready'
                              : 'Env needed';

                    return (
                      <tr
                        key={m.providerId}
                        className="border-b last:border-b-0 border-slate-900/6 dark:border-white/6 hover:bg-slate-900/3 dark:hover:bg-white/4 transition-colors"
                      >
                        <td className="px-4 py-2.5 font-medium text-slate-800 dark:text-slate-100 whitespace-nowrap">
                          {m.providerName}
                        </td>
                        <td
                          className={`px-4 py-2.5 text-[12px] whitespace-nowrap ${
                            cooldownSec > 0
                              ? 'text-amber-600 dark:text-amber-400 font-medium'
                              : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {statusLabel}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-700 dark:text-slate-200">
                          {m.requests}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-700 dark:text-slate-200">
                          {m.rateLimits429}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-700 dark:text-slate-200">
                          {m.estimatedTokens.toLocaleString()}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-500 dark:text-slate-400">
                          {m.avgLatencyMs !== null ? `${m.avgLatencyMs}ms` : '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* Low-CPU Python Quickstart Reference */}
        <section className="glass-surface rounded-2xl overflow-hidden">
          <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-slate-900/6 dark:border-white/7">
            <div>
              <h2 className="text-[14px] font-semibold text-slate-900 dark:text-white">
                Standalone Python Client (Groq Example)
              </h2>
              <p className="text-[12px] text-slate-500 dark:text-slate-400">
                Runs on any lightweight CPU by calling remote OpenAI-compatible inference endpoints.
              </p>
            </div>
            <button
              type="button"
              onClick={handleCopyPython}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[12px] glass-surface glass-surface-interactive text-slate-700 dark:text-slate-200 cursor-pointer whitespace-nowrap shrink-0"
            >
              {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedCode ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
          <pre className="p-4 overflow-x-auto prism-scroll text-[12.5px] leading-relaxed font-mono text-slate-800 dark:text-slate-200">
            <code>{PYTHON_SNIPPET}</code>
          </pre>
        </section>
      </div>
    </div>
  );
}
