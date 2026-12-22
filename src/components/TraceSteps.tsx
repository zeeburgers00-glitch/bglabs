import { useState } from 'react';
import {
  AlertCircle,
  Brain,
  CheckCircle2,
  ChevronRight,
  Loader2,
  Zap,
  Globe,
} from 'lucide-react';
import type { TraceStep } from '../types.ts';

interface TraceStepsProps {
  traces: TraceStep[];
  thoughtText?: string;
}

export function TraceSteps({ traces, thoughtText }: TraceStepsProps) {
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  if (traces.length === 0 && !thoughtText) return null;

  const toggle = (id: string) => {
    setExpanded((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="mb-3 space-y-1">
      {traces.map((step) => {
        const hasDetail = Boolean(step.detail) || (step.kind === 'thought' && Boolean(thoughtText));
        const isOpen = Boolean(expanded[step.id]);

        const icon =
          step.status === 'running' ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin text-slate-500 dark:text-slate-400 shrink-0" />
          ) : step.status === 'error' ? (
            <AlertCircle className="w-3.5 h-3.5 text-rose-500 shrink-0" />
          ) : step.kind === 'thought' ? (
            <Brain className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
          ) : step.kind === 'request' || step.kind === 'route' ? (
            <Zap className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300 shrink-0" />
          ) : step.kind === 'stream' ? (
            <CheckCircle2 className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
          ) : (
            <Globe className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
          );

        return (
          <div key={step.id} className="text-[12.5px]">
            <button
              type="button"
              onClick={() => hasDetail && toggle(step.id)}
              className={`group flex items-center gap-2 py-1 px-1.5 -ml-1.5 rounded-lg transition-colors text-left ${
                hasDetail
                  ? 'hover:bg-slate-900/5 dark:hover:bg-white/6 cursor-pointer'
                  : 'cursor-default'
              }`}
            >
              {hasDetail && (
                <ChevronRight
                  className={`w-3 h-3 text-slate-400 transition-transform duration-200 ${
                    isOpen ? 'rotate-90' : ''
                  }`}
                />
              )}
              {icon}
              <span
                className={`${
                  step.status === 'error'
                    ? 'text-rose-600 dark:text-rose-400 font-medium'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {step.label}
              </span>
              {typeof step.durationMs === 'number' && step.status !== 'running' && (
                <span className="font-mono text-[11px] text-slate-400 dark:text-slate-500 tabular-nums">
                  {step.durationMs < 1000
                    ? `${step.durationMs}ms`
                    : `${(step.durationMs / 1000).toFixed(2)}s`}
                </span>
              )}
            </button>

            {hasDetail && isOpen && (
              <div className="mt-1 ml-6 mb-2 px-3 py-2 rounded-lg bg-slate-900/4 dark:bg-white/4 border border-slate-900/8 dark:border-white/8 text-[12px] leading-relaxed text-slate-600 dark:text-slate-300 font-mono whitespace-pre-wrap break-words animate-popover-in">
                {step.kind === 'thought' && thoughtText ? thoughtText : step.detail}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
