import { useMemo, useRef, useState } from 'react';
import { ArrowUp, Check, Square, Trophy } from 'lucide-react';
import type { ComparePaneState, CompareRecord, ProviderInfo } from '../types.ts';
import { createId } from '../utils/storage.ts';
import { streamChatRequest } from '../utils/stream.ts';
import { MarkdownRenderer } from './MarkdownRenderer.tsx';
import { TraceSteps } from './TraceSteps.tsx';

interface CompareViewProps {
  providers: ProviderInfo[];
  history: CompareRecord[];
  onSaveHistory: (records: CompareRecord[]) => void;
  onSaveSnippet: (code: string, language: string) => void;
}

export function CompareView({
  providers,
  history,
  onSaveHistory,
  onSaveSnippet,
}: CompareViewProps) {
  const readyModels = useMemo(() => {
    const list: Array<{ providerId: string; providerName: string; modelId: string; modelName: string }> = [];
    for (const p of providers) {
      if (!p.available) continue;
      for (const m of p.models) {
        list.push({
          providerId: p.id,
          providerName: p.name,
          modelId: m.id,
          modelName: m.name,
        });
      }
    }
    return list;
  }, [providers]);

  const [leftKey, setLeftKey] = useState(
    () => (readyModels[0] ? `${readyModels[0].providerId}::${readyModels[0].modelId}` : 'gemini::gemini-helium'),
  );
  const [rightKey, setRightKey] = useState(() => {
    const alt = readyModels.find((m) => m.providerId !== readyModels[0]?.providerId) ?? readyModels[1] ?? readyModels[0];
    return alt ? `${alt.providerId}::${alt.modelId}` : 'llm7::default';
  });

  const [prompt, setPrompt] = useState('');
  const [activeRecord, setActiveRecord] = useState<CompareRecord | null>(history[0] ?? null);
  const [running, setRunning] = useState(false);

  const leftAbortRef = useRef<AbortController | null>(null);
  const rightAbortRef = useRef<AbortController | null>(null);

  const parseKey = (key: string) => {
    const [providerId, ...rest] = key.split('::');
    return { providerId, modelId: rest.join('::') };
  };

  const stopBoth = () => {
    leftAbortRef.current?.abort();
    rightAbortRef.current?.abort();
    setRunning(false);
  };

  const runSide = async (
    side: 'left' | 'right',
    recordId: string,
    target: { providerId: string; modelId: string },
    text: string,
    controller: AbortController,
  ) => {
    const updatePane = (updater: (pane: ComparePaneState) => ComparePaneState) => {
      setActiveRecord((curr) => {
        if (!curr || curr.id !== recordId) return curr;
        return { ...curr, [side]: updater(curr[side]) };
      });
    };

    try {
      await streamChatRequest(
        {
          providerId: target.providerId,
          modelId: target.modelId,
          mode: 'chat',
          messages: [{ role: 'user', content: text }],
          signal: controller.signal,
        },
        {
          onTrace: (step) => {
            updatePane((pane) => {
              const idx = pane.traces.findIndex((t) => t.id === step.id);
              const next = [...pane.traces];
              if (idx >= 0) next[idx] = step;
              else next.push(step);
              return { ...pane, traces: next };
            });
          },
          onThought: (chunk) => {
            updatePane((pane) => ({ ...pane, thoughtText: pane.thoughtText + chunk }));
          },
          onDelta: (chunk) => {
            updatePane((pane) => ({ ...pane, content: pane.content + chunk }));
          },
          onDone: (meta) => {
            updatePane((pane) => ({
              ...pane,
              streaming: false,
              durationMs: meta.durationMs,
              estimatedTokens: meta.estimatedTokens,
            }));
          },
          onError: (err) => {
            updatePane((pane) => ({
              ...pane,
              streaming: false,
              error: err.message,
            }));
          },
        },
      );
    } catch {
      updatePane((pane) => ({ ...pane, streaming: false }));
    }
  };

  const handleRunCompare = async () => {
    if (running) {
      stopBoth();
      return;
    }
    const text = prompt.trim();
    if (!text) return;

    const leftTarget = parseKey(leftKey);
    const rightTarget = parseKey(rightKey);
    const recordId = createId('cmp');

    const freshRecord: CompareRecord = {
      id: recordId,
      prompt: text,
      createdAt: Date.now(),
      left: {
        ...leftTarget,
        content: '',
        thoughtText: '',
        traces: [],
        streaming: true,
      },
      right: {
        ...rightTarget,
        content: '',
        thoughtText: '',
        traces: [],
        streaming: true,
      },
    };

    setActiveRecord(freshRecord);
    setPrompt('');
    setRunning(true);

    const lc = new AbortController();
    const rc = new AbortController();
    leftAbortRef.current = lc;
    rightAbortRef.current = rc;

    await Promise.all([
      runSide('left', recordId, leftTarget, text, lc),
      runSide('right', recordId, rightTarget, text, rc),
    ]);

    setRunning(false);
    setActiveRecord((finalRec) => {
      if (finalRec && finalRec.id === recordId) {
        onSaveHistory([finalRec, ...history.filter((h) => h.id !== recordId)]);
      }
      return finalRec;
    });
  };

  const pickWinner = (winner: 'left' | 'right' | 'tie') => {
    if (!activeRecord) return;
    const updated: CompareRecord = { ...activeRecord, winner };
    setActiveRecord(updated);
    onSaveHistory([updated, ...history.filter((h) => h.id !== updated.id)]);
  };

  // Real local win tally computed from user's recorded comparisons
  const tally = useMemo(() => {
    const counts = new Map<string, number>();
    for (const r of history) {
      if (r.winner === 'left') {
        const key = `${r.left.modelId}`;
        counts.set(key, (counts.get(key) ?? 0) + 1);
      } else if (r.winner === 'right') {
        const key = `${r.right.modelId}`;
        counts.set(key, (counts.get(key) ?? 0) + 1);
      }
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4);
  }, [history]);

  const modelLabel = (pid: string, mid: string) => {
    const p = providers.find((item) => item.id === pid);
    const m = p?.models.find((item) => item.id === mid);
    return m ? `${m.name} (${p?.name})` : mid;
  };

  return (
    <div className="flex flex-col h-full min-h-0 px-4 sm:px-6 pt-4 pb-4 gap-4 animate-view-fade">
      {/* Model selectors & local win summary */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 shrink-0">
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Left model"
            value={leftKey}
            onChange={(e) => setLeftKey(e.target.value)}
            className="glass-surface rounded-xl px-3 py-2 text-[13px] font-medium text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
          >
            {readyModels.map((m) => (
              <option
                key={`L:${m.providerId}::${m.modelId}`}
                value={`${m.providerId}::${m.modelId}`}
                className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              >
                {m.providerName} · {m.modelName}
              </option>
            ))}
          </select>

          <span className="text-[12px] text-slate-400 font-medium">vs</span>

          <select
            aria-label="Right model"
            value={rightKey}
            onChange={(e) => setRightKey(e.target.value)}
            className="glass-surface rounded-xl px-3 py-2 text-[13px] font-medium text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
          >
            {readyModels.map((m) => (
              <option
                key={`R:${m.providerId}::${m.modelId}`}
                value={`${m.providerId}::${m.modelId}`}
                className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              >
                {m.providerName} · {m.modelName}
              </option>
            ))}
          </select>
        </div>

        {tally.length > 0 && (
          <div className="flex items-center gap-3 text-[12px] text-slate-500 dark:text-slate-400 font-mono tabular-nums overflow-x-auto">
            <Trophy className="w-3.5 h-3.5 shrink-0" />
            {tally.map(([model, wins]) => (
              <span key={model} className="whitespace-nowrap">
                {model}: {wins}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Side-by-side response panes */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-2 gap-3.5 overflow-hidden">
        {(['left', 'right'] as const).map((side) => {
          const pane = activeRecord?.[side];
          const fallback = parseKey(side === 'left' ? leftKey : rightKey);
          const isWinner = activeRecord?.winner === side;

          return (
            <section
              key={side}
              className={`glass-surface rounded-2xl flex flex-col min-h-0 overflow-hidden transition-all ${
                isWinner ? 'ring-1 ring-slate-900/30 dark:ring-white/35' : ''
              }`}
            >
              <div className="flex items-center justify-between gap-2 px-4 py-2.5 border-b border-slate-900/6 dark:border-white/7 shrink-0">
                <div className="min-w-0">
                  <div className="text-[13px] font-semibold text-slate-900 dark:text-white truncate">
                    {pane
                      ? modelLabel(pane.providerId, pane.modelId)
                      : modelLabel(fallback.providerId, fallback.modelId)}
                  </div>
                </div>

                {pane?.durationMs ? (
                  <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                    {(pane.durationMs / 1000).toFixed(2)}s · {pane.estimatedTokens ?? 0} tok
                  </span>
                ) : null}
              </div>

              <div className="flex-1 overflow-y-auto prism-scroll p-4">
                {!pane ? (
                  <div className="h-full flex items-center justify-center text-center text-[13.5px] text-slate-500 dark:text-slate-400 px-6">
                    Enter a prompt below to stream both models side by side.
                  </div>
                ) : (
                  <>
                    {(pane.traces.length > 0 || pane.thoughtText) && (
                      <TraceSteps traces={pane.traces} thoughtText={pane.thoughtText} />
                    )}
                    {pane.content && (
                      <MarkdownRenderer content={pane.content} onSaveSnippet={onSaveSnippet} />
                    )}
                    {pane.streaming && !pane.error && (
                      <span className="animate-stream-cursor" aria-hidden="true" />
                    )}
                    {pane.error && (
                      <p className="mt-2 text-[13px] text-rose-600 dark:text-rose-400">
                        {pane.error}
                      </p>
                    )}
                  </>
                )}
              </div>
            </section>
          );
        })}
      </div>

      {/* Winner voting bar (when run completes) */}
      {activeRecord && !running && (activeRecord.left.content || activeRecord.right.content) && (
        <div className="flex items-center justify-center gap-2 shrink-0">
          {(
            [
              { id: 'left', label: 'Left wins' },
              { id: 'tie', label: 'Tie' },
              { id: 'right', label: 'Right wins' },
            ] as const
          ).map((btn) => (
            <button
              key={btn.id}
              type="button"
              onClick={() => pickWinner(btn.id)}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-[12.5px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                activeRecord.winner === btn.id
                  ? 'glass-btn-primary'
                  : 'glass-surface glass-surface-interactive text-slate-700 dark:text-slate-200'
              }`}
            >
              {activeRecord.winner === btn.id && <Check className="w-3.5 h-3.5" />}
              <span>{btn.label}</span>
            </button>
          ))}
        </div>
      )}

      {/* Shared compare composer */}
      <div className="glass-composer rounded-2xl p-2.5 flex items-end gap-2 shrink-0">
        <textarea
          rows={1}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              handleRunCompare();
            }
          }}
          placeholder="Prompt both models simultaneously..."
          className="flex-1 bg-transparent px-2 py-1.5 text-[15px] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 resize-none outline-none max-h-32"
        />
        <button
          type="button"
          onClick={handleRunCompare}
          disabled={!running && !prompt.trim()}
          aria-label={running ? 'Stop comparison' : 'Run comparison'}
          className="w-9 h-9 rounded-xl glass-btn-primary flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-35"
        >
          {running ? (
            <Square className="w-3.5 h-3.5 fill-current" />
          ) : (
            <ArrowUp className="w-4 h-4 stroke-[2.2]" />
          )}
        </button>
      </div>
    </div>
  );
}
