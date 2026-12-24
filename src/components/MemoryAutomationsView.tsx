import { useState } from 'react';
import {
  Brain,
  Check,
  Play,
  Plus,
  Trash2,
  Workflow,
  Zap,
} from 'lucide-react';

export interface AgentMemoryItem {
  id: string;
  text: string;
  category: 'Goal' | 'Preference' | 'Business' | 'Rule';
  enabled: boolean;
  createdAt: number;
}

export interface AgentAutomationItem {
  id: string;
  name: string;
  trigger: 'Manual' | 'Daily' | 'Weekly' | 'Webhook';
  schedule: string;
  prompt: string;
  enabled: boolean;
  lastRunAt?: number;
}

export const MEMORY_STORAGE_KEY = 'prism.agentMemory.v1';
export const AUTOMATIONS_STORAGE_KEY = 'prism.agentAutomations.v1';

export function loadAgentMemories(): AgentMemoryItem[] {
  try {
    const raw = localStorage.getItem(MEMORY_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveAgentMemories(items: AgentMemoryItem[]) {
  try {
    localStorage.setItem(MEMORY_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // ignore storage errors
  }
}

export function loadAgentAutomations(): AgentAutomationItem[] {
  try {
    const raw = localStorage.getItem(AUTOMATIONS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore
  }
  return [
    {
      id: 'auto-brief',
      name: 'Morning Web Briefing',
      trigger: 'Daily',
      schedule: '09:00 AM',
      prompt:
        'Use your background browser to search today’s top AI, YouTube creator, and e-commerce updates. Summarize the 5 most actionable takeaways briefly.',
      enabled: true,
    },
    {
      id: 'auto-inbox',
      name: 'Priority Email Triage',
      trigger: 'Manual',
      schedule: 'On demand',
      prompt:
        'Guide me to review my unread Gmail messages, highlight urgent client or order replies, and draft polite short responses for each.',
      enabled: true,
    },
    {
      id: 'auto-shorts',
      name: 'Daily YouTube Short Idea & Script',
      trigger: 'Daily',
      schedule: '05:00 PM',
      prompt:
        'Use your background browser to spot a trending creator topic and write one high-retention 30-second YouTube Short script with hook and visual shots.',
      enabled: true,
    },
  ];
}

export function saveAgentAutomations(items: AgentAutomationItem[]) {
  try {
    localStorage.setItem(AUTOMATIONS_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // ignore storage errors
  }
}

interface MemoryAutomationsViewProps {
  memories: AgentMemoryItem[];
  onSaveMemories: (next: AgentMemoryItem[]) => void;
  automations: AgentAutomationItem[];
  onSaveAutomations: (next: AgentAutomationItem[]) => void;
  onRunAutomation: (prompt: string, automationId: string) => void;
}

export function MemoryAutomationsView({
  memories,
  onSaveMemories,
  automations,
  onSaveAutomations,
  onRunAutomation,
}: MemoryAutomationsViewProps) {
  const [tab, setTab] = useState<'memory' | 'flows'>('memory');

  // New memory form
  const [memText, setMemText] = useState('');
  const [memCat, setMemCat] = useState<AgentMemoryItem['category']>('Preference');

  // New automation form
  const [autoName, setAutoName] = useState('');
  const [autoTrigger, setAutoTrigger] = useState<AgentAutomationItem['trigger']>('Daily');
  const [autoSchedule, setAutoSchedule] = useState('09:00 AM');
  const [autoPrompt, setAutoPrompt] = useState('');

  const addMemory = () => {
    const clean = memText.trim();
    if (!clean) return;
    const item: AgentMemoryItem = {
      id: `mem-${Date.now()}`,
      text: clean,
      category: memCat,
      enabled: true,
      createdAt: Date.now(),
    };
    onSaveMemories([item, ...memories]);
    setMemText('');
  };

  const addAutomation = () => {
    if (!autoName.trim() || !autoPrompt.trim()) return;
    const item: AgentAutomationItem = {
      id: `auto-${Date.now()}`,
      name: autoName.trim(),
      trigger: autoTrigger,
      schedule: autoTrigger === 'Manual' ? 'On demand' : autoSchedule.trim() || 'Daily',
      prompt: autoPrompt.trim(),
      enabled: true,
    };
    onSaveAutomations([item, ...automations]);
    setAutoName('');
    setAutoPrompt('');
  };

  const activeMemCount = memories.filter((m) => m.enabled).length;

  return (
    <div className="h-full overflow-y-auto prism-scroll px-4 sm:px-8 py-6 animate-view-fade">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="text-[clamp(1.45rem,2.6vw,1.9rem)] font-semibold tracking-tight text-slate-900 dark:text-white">
              Memory &amp; Automations
            </h1>
            <p className="mt-1 text-[13.5px] text-slate-600 dark:text-slate-400">
              Persistent context your Super Agent remembers on every chat, plus one-click autonomous workflows.
            </p>
          </div>

          <div className="inline-flex gap-1 p-1 rounded-2xl glass-surface shrink-0 self-start">
            <button
              type="button"
              onClick={() => setTab('memory')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-[13px] font-medium cursor-pointer transition-colors ${
                tab === 'memory'
                  ? 'glass-active text-slate-900 dark:text-white'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Brain className="w-3.5 h-3.5" />
              <span>Memory ({activeMemCount})</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('flows')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-[13px] font-medium cursor-pointer transition-colors ${
                tab === 'flows'
                  ? 'glass-active text-slate-900 dark:text-white'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Workflow className="w-3.5 h-3.5" />
              <span>Flows ({automations.length})</span>
            </button>
          </div>
        </div>

        {/* MEMORY TAB */}
        {tab === 'memory' && (
          <div className="space-y-4">
            <div className="glass-surface rounded-2xl p-4 space-y-3">
              <div className="flex flex-col sm:flex-row gap-2">
                <select
                  value={memCat}
                  onChange={(e) => setMemCat(e.target.value as AgentMemoryItem['category'])}
                  aria-label="Memory category"
                  className="px-3 py-2 rounded-xl text-[12.5px] glass-surface text-slate-800 dark:text-slate-100 outline-none cursor-pointer"
                >
                  {(['Preference', 'Goal', 'Business', 'Rule'] as const).map((c) => (
                    <option key={c} value={c} className="bg-white dark:bg-slate-900">{c}</option>
                  ))}
                </select>
                <input
                  type="text"
                  value={memText}
                  onChange={(e) => setMemText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addMemory();
                    }
                  }}
                  placeholder="Tell BG AI something to always remember (e.g. Reply in Roman Urdu, my niche is tech Shorts)..."
                  className="flex-1 min-w-0 px-3.5 py-2 rounded-xl text-[13.5px] glass-surface text-slate-900 dark:text-white placeholder:text-slate-400 outline-none"
                />
                <button
                  type="button"
                  onClick={addMemory}
                  disabled={!memText.trim()}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl glass-btn-primary text-[13px] font-medium cursor-pointer disabled:opacity-40 shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  <span>Remember</span>
                </button>
              </div>
              <p className="text-[12px] text-slate-500 dark:text-slate-400">
                Enabled memories are automatically injected into every Super Agent conversation so it adapts to you over time.
              </p>
            </div>

            {memories.length === 0 ? (
              <div className="glass-surface rounded-2xl p-10 text-center space-y-2">
                <Brain className="w-7 h-7 mx-auto text-slate-400" />
                <div className="text-[14px] font-medium text-slate-800 dark:text-slate-200">
                  No saved memories yet
                </div>
                <p className="text-[12.5px] text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                  Add your language preference, business details, channel goals, or workflow rules above — BG AI will remember them automatically.
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {memories.map((mem) => (
                  <div
                    key={mem.id}
                    className="glass-surface rounded-2xl px-4 py-3 flex items-start justify-between gap-3"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        onSaveMemories(
                          memories.map((m) => (m.id === mem.id ? { ...m, enabled: !m.enabled } : m)),
                        )
                      }
                      className="flex items-start gap-3 text-left min-w-0 cursor-pointer"
                    >
                      <span
                        className={`mt-0.5 w-5 h-5 rounded-md flex items-center justify-center shrink-0 border transition-colors ${
                          mem.enabled
                            ? 'bg-emerald-500 border-emerald-500 text-white'
                            : 'border-slate-400/50 text-transparent'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5" />
                      </span>
                      <div className="min-w-0">
                        <span className="text-[11px] font-mono text-sky-600 dark:text-sky-400">
                          {mem.category}
                        </span>
                        <p className={`text-[13.5px] leading-relaxed break-words ${mem.enabled ? 'text-slate-900 dark:text-slate-100' : 'text-slate-400 line-through'}`}>
                          {mem.text}
                        </p>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => onSaveMemories(memories.filter((m) => m.id !== mem.id))}
                      aria-label="Delete memory"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* AUTOMATIONS TAB */}
        {tab === 'flows' && (
          <div className="space-y-4">
            <div className="glass-surface rounded-2xl p-4 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="text"
                  value={autoName}
                  onChange={(e) => setAutoName(e.target.value)}
                  placeholder="Workflow name (e.g. Lead Follow-Up)"
                  className="px-3 py-2 rounded-xl text-[13px] glass-surface text-slate-900 dark:text-white outline-none"
                />
                <select
                  value={autoTrigger}
                  onChange={(e) => setAutoTrigger(e.target.value as AgentAutomationItem['trigger'])}
                  aria-label="Automation trigger"
                  className="px-3 py-2 rounded-xl text-[13px] glass-surface text-slate-800 dark:text-slate-100 outline-none cursor-pointer"
                >
                  {(['Manual', 'Daily', 'Weekly', 'Webhook'] as const).map((t) => (
                    <option key={t} value={t} className="bg-white dark:bg-slate-900">{t}</option>
                  ))}
                </select>
                <input
                  type="text"
                  value={autoSchedule}
                  onChange={(e) => setAutoSchedule(e.target.value)}
                  placeholder="Time or condition (e.g. 09:00 AM)"
                  className="px-3 py-2 rounded-xl text-[13px] glass-surface text-slate-900 dark:text-white outline-none"
                />
              </div>
              <textarea
                rows={2}
                value={autoPrompt}
                onChange={(e) => setAutoPrompt(e.target.value)}
                placeholder="What should the Super Agent do when this flow runs?"
                className="w-full px-3.5 py-2 rounded-xl text-[13px] glass-surface text-slate-900 dark:text-white outline-none resize-none"
              />
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={addAutomation}
                  disabled={!autoName.trim() || !autoPrompt.trim()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl glass-btn-primary text-[13px] font-medium cursor-pointer disabled:opacity-40"
                >
                  <Plus className="w-4 h-4" />
                  <span>Save Flow</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {automations.map((item) => (
                <div key={item.id} className="glass-surface rounded-2xl p-4 space-y-3 flex flex-col justify-between">
                  <div className="space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-[14.5px] font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                          <Zap className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                          <span>{item.name}</span>
                        </h3>
                        <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                          {item.trigger} · {item.schedule}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onSaveAutomations(automations.filter((a) => a.id !== item.id))}
                        aria-label="Delete automation"
                        className="p-1 text-slate-400 hover:text-rose-500 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <p className="text-[12.5px] text-slate-600 dark:text-slate-400 line-clamp-3">
                      {item.prompt}
                    </p>
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                      {item.lastRunAt ? `Last run: ${new Date(item.lastRunAt).toLocaleTimeString()}` : 'Ready to run'}
                    </span>
                    <button
                      type="button"
                      onClick={() => onRunAutomation(item.prompt, item.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl glass-btn-primary text-[12px] font-medium cursor-pointer"
                    >
                      <Play className="w-3 h-3 fill-current" />
                      <span>Run Now</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
