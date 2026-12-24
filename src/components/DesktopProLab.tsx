import { useState } from 'react';
import {
  Cpu,
  Download,
  HardDrive,
  Loader2,
  Lock,
  Play,
  Plus,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  Volume2,
  Wand2,
  Zap,
} from 'lucide-react';

interface BridgeResult {
  ok: boolean;
  data?: Record<string, unknown>;
  error?: string;
}

interface DesktopProLabProps {
  callBridge: (
    endpoint: string,
    method?: 'GET' | 'POST',
    body?: Record<string, unknown>,
  ) => Promise<BridgeResult>;
  logAction: (label: string, detail: string, ok: boolean) => void;
  triggerDownload: (filename: string) => void;
  onInstallPwa: () => void;
  isInstallable: boolean;
  isInstalled: boolean;
}

interface MacroStep {
  kind: 'app' | 'media' | 'notify' | 'speak' | 'url';
  value: string;
  label: string;
}

interface DesktopMacro {
  id: string;
  name: string;
  description: string;
  steps: MacroStep[];
}

interface ProcessItem {
  id: number;
  name: string;
  memMB: number;
  cpuSec: number;
}

interface DiskItem {
  drive: string;
  label: string;
  totalGB: number;
  freeGB: number;
}

const MACROS_KEY = 'bg_ai_desktop_macros_v1';

const DEFAULT_MACROS: DesktopMacro[] = [
  {
    id: 'morning-studio',
    name: 'Morning Studio Mode',
    description: 'Opens VS Code, Chrome & WhatsApp, speaks greeting, sends toast.',
    steps: [
      { kind: 'app', value: 'vscode', label: 'Open VS Code' },
      { kind: 'app', value: 'chrome', label: 'Open Chrome' },
      { kind: 'url', value: 'https://web.whatsapp.com', label: 'Open WhatsApp Web' },
      { kind: 'notify', value: 'Studio mode ready!', label: 'Toast: Studio mode ready!' },
      { kind: 'speak', value: 'Good morning! BG AI Studio Mode is ready.', label: 'PC Voice Greeting' },
    ],
  },
  {
    id: 'deep-focus',
    name: 'Deep Focus Mode',
    description: 'Mutes volume, opens Notepad, alerts focus timer start.',
    steps: [
      { kind: 'media', value: 'mute', label: 'Mute Volume' },
      { kind: 'app', value: 'notepad', label: 'Open Notepad' },
      { kind: 'notify', value: 'Deep Focus started — distractions muted.', label: 'Toast: Focus started' },
    ],
  },
  {
    id: 'quick-check',
    name: 'System Health Ping',
    description: 'Checks live PC status and announces system readiness aloud.',
    steps: [
      { kind: 'notify', value: 'BG AI Desktop v3.5 system check running.', label: 'Toast: System check' },
      { kind: 'speak', value: 'BG AI Desktop version three is connected and running smoothly.', label: 'PC Voice Status' },
    ],
  },
];

function loadMacros(): DesktopMacro[] {
  try {
    const raw = localStorage.getItem(MACROS_KEY);
    if (!raw) return DEFAULT_MACROS;
    const parsed = JSON.parse(raw) as DesktopMacro[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_MACROS;
  } catch {
    return DEFAULT_MACROS;
  }
}

const TRANSFORM_PRESETS = [
  { id: 'summarize', label: 'Summarize', prompt: 'Summarize the following text into crisp, high-signal bullet points:' },
  { id: 'bugs', label: 'Fix Bugs', prompt: 'Find bugs, issues, and return the clean fixed version with a 1-line root cause:' },
  { id: 'translate', label: 'Urdu / English', prompt: 'Translate cleanly between Roman Urdu/Urdu and natural English:' },
  { id: 'json', label: 'Extract JSON', prompt: 'Extract structured, valid JSON only from the following text:' },
  { id: 'email', label: 'Email Reply', prompt: 'Draft a short, polite, high-reply email response based on this text:' },
  { id: 'markdown', label: 'Clean Markdown', prompt: 'Reformat this into crisp, well-structured Markdown:' },
];

export function DesktopProLab({
  callBridge,
  logAction,
  triggerDownload,
  onInstallPwa,
  isInstallable,
  isInstalled,
}: DesktopProLabProps) {
  // Macros state
  const [macros, setMacros] = useState<DesktopMacro[]>(() => loadMacros());
  const [runningMacroId, setRunningMacroId] = useState<string | null>(null);
  const [macroStatus, setMacroStatus] = useState<string | null>(null);
  const [newMacroName, setNewMacroName] = useState('');
  const [newMacroApp, setNewMacroApp] = useState('notepad');
  const [newMacroMsg, setNewMacroMsg] = useState('Custom routine complete!');

  // Bridge v3.5 Processes, Disks & Native Speech
  const [processes, setProcesses] = useState<ProcessItem[]>([]);
  const [disks, setDisks] = useState<DiskItem[]>([]);
  const [speakText, setSpeakText] = useState('Assalam o Alaikum! BG AI Desktop version three is active.');
  const [sysMsg, setSysMsg] = useState<string | null>(null);

  // Universal Clipboard Transform Lab
  const [clipInput, setClipInput] = useState('');
  const [clipOutput, setClipOutput] = useState('');
  const [clipBusy, setClipBusy] = useState(false);

  // Offline Local AI (Ollama) connector
  const [ollamaUrl, setOllamaUrl] = useState('http://127.0.0.1:11434');
  const [ollamaModels, setOllamaModels] = useState<string[]>([]);
  const [ollamaSelected, setOllamaSelected] = useState('');
  const [ollamaPrompt, setOllamaPrompt] = useState('');
  const [ollamaReply, setOllamaReply] = useState('');
  const [ollamaStatus, setOllamaStatus] = useState<string | null>(null);
  const [ollamaBusy, setOllamaBusy] = useState(false);

  const saveMacros = (next: DesktopMacro[]) => {
    setMacros(next);
    try {
      localStorage.setItem(MACROS_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
  };

  const runMacro = async (macro: DesktopMacro) => {
    setRunningMacroId(macro.id);
    setMacroStatus(`Running "${macro.name}"…`);
    let okCount = 0;
    for (const step of macro.steps) {
      let res: BridgeResult = { ok: false, error: 'Unsupported step' };
      if (step.kind === 'app') {
        res = await callBridge('/open-app', 'POST', { app: step.value });
      } else if (step.kind === 'media') {
        res = await callBridge('/media', 'POST', { action: step.value });
      } else if (step.kind === 'url') {
        res = await callBridge('/open-url', 'POST', { url: step.value });
      } else if (step.kind === 'notify') {
        res = await callBridge('/notify', 'POST', { title: macro.name, message: step.value });
      } else if (step.kind === 'speak') {
        res = await callBridge('/speak', 'POST', { text: step.value });
      }
      if (res.ok) okCount++;
      logAction(`${macro.name}: ${step.label}`, res.ok ? 'Done' : res.error || 'Bridge offline', res.ok);
    }
    setRunningMacroId(null);
    setMacroStatus(
      okCount === macro.steps.length
        ? `Completed all ${okCount} steps in "${macro.name}".`
        : `Ran ${okCount}/${macro.steps.length} steps — make sure PC Bridge v3.5 is connected.`,
    );
  };

  const addCustomMacro = () => {
    const name = newMacroName.trim();
    if (!name) return;
    const next: DesktopMacro = {
      id: `m-${Date.now()}`,
      name,
      description: `Launches ${newMacroApp} and notifies "${newMacroMsg}".`,
      steps: [
        { kind: 'app', value: newMacroApp, label: `Open ${newMacroApp}` },
        { kind: 'notify', value: newMacroMsg.trim() || 'Routine complete!', label: 'Send Toast' },
      ],
    };
    saveMacros([next, ...macros]);
    setNewMacroName('');
  };

  const fetchProcessesAndDisks = async () => {
    setSysMsg(null);
    const [pRes, dRes] = await Promise.all([
      callBridge('/processes', 'GET'),
      callBridge('/disks', 'GET'),
    ]);
    if (pRes.ok && Array.isArray(pRes.data?.processes)) {
      setProcesses(pRes.data.processes as ProcessItem[]);
    }
    if (dRes.ok && Array.isArray(dRes.data?.disks)) {
      setDisks(dRes.data.disks as DiskItem[]);
    }
    if (!pRes.ok && !dRes.ok) {
      setSysMsg(pRes.error || 'Connect PC Bridge v3.5 first.');
    }
  };

  const runTransform = async (presetPrompt: string, label: string) => {
    const text = clipInput.trim();
    if (!text) return;
    setClipBusy(true);
    setClipOutput('');
    try {
      const attempt = async (providerId: string) => {
        const controller = new AbortController();
        const timer = window.setTimeout(() => controller.abort(), 25000);
        try {
          const res = await fetch('/api/complete', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              providerId,
              modelId: 'gemini-helium',
              mode: 'chat',
              task: 'assistant',
              systemPrompt: 'Return clean, accurate output ready to copy straight to clipboard.',
              messages: [{ role: 'user', content: `${presetPrompt}\n\n${text}` }],
            }),
            signal: controller.signal,
          });
          return (await res.json()) as { text?: string; error?: string };
        } finally {
          window.clearTimeout(timer);
        }
      };
      let data = await attempt('gemini');
      if (!data.text) data = await attempt('auto');
      setClipOutput(data.text || data.error || 'No result returned.');
      logAction(`Clipboard ${label}`, 'Transformed via BG AI', Boolean(data.text));
    } catch {
      setClipOutput('Could not reach BG AI transform endpoint. Please retry.');
    } finally {
      setClipBusy(false);
    }
  };

  const scanOllama = async () => {
    setOllamaStatus('Scanning local Ollama server…');
    try {
      const clean = ollamaUrl.trim().replace(/\/+$/, '');
      const res = await fetch(`${clean}/api/tags`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as { models?: Array<{ name: string }> };
      const names = (data.models ?? []).map((m) => m.name);
      setOllamaModels(names);
      if (names[0]) setOllamaSelected(names[0]);
      setOllamaStatus(
        names.length > 0
          ? `Connected! Found ${names.length} offline local model(s).`
          : 'Ollama reachable, no models pulled yet (run: ollama pull llama3.2).',
      );
      logAction('Ollama Connected', `${names.length} local models`, true);
    } catch {
      setOllamaModels([]);
      setOllamaStatus(
        'Ollama not detected on 127.0.0.1:11434. Use Option [2] in the Full Installer to install Ollama free.',
      );
    }
  };

  const askOllama = async () => {
    if (!ollamaSelected || !ollamaPrompt.trim()) return;
    setOllamaBusy(true);
    setOllamaReply('');
    try {
      const clean = ollamaUrl.trim().replace(/\/+$/, '');
      const res = await fetch(`${clean}/api/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: ollamaSelected, prompt: ollamaPrompt.trim(), stream: false }),
      });
      const data = (await res.json()) as { response?: string; error?: string };
      setOllamaReply(data.response || data.error || 'Empty response from Ollama.');
    } catch {
      setOllamaReply('Could not reach local Ollama server (check OLLAMA_ORIGINS=* if blocked by CORS).');
    } finally {
      setOllamaBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* FULL INSTALLER SUITE (~220–500 MB REAL RUNTIME) */}
      <section className="glass-surface rounded-2xl p-5 space-y-4 border border-sky-400/25">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-[20px] font-bold text-slate-900 dark:text-white">
              Full Desktop Installer v3.5 (~220–500 MB+ Edition)
            </h2>
            <p className="text-[13px] text-slate-600 dark:text-slate-400 max-w-3xl mt-1 leading-relaxed">
              Instead of a fake padded file, our official one-click installer downloads and builds the genuine standalone <strong>Electron + Chromium</strong> desktop app, installs <strong>PC Bridge v3.5</strong>, creates Desktop &amp; Start Menu shortcuts, adds system tray + <strong>Ctrl+Shift+Space</strong> global hotkey, and optionally installs <strong>Ollama</strong> (offline local AI), <strong>FFmpeg</strong> &amp; <strong>yt-dlp</strong> on your PC.
            </p>
          </div>
          {!isInstalled && (
            <button
              type="button"
              onClick={onInstallPwa}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl glass-btn-primary text-[13px] font-semibold cursor-pointer whitespace-nowrap shrink-0"
            >
              <Download className="w-4 h-4" />
              <span>{isInstallable ? 'Install Browser App' : 'Instant Install'}</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="glass-surface rounded-xl p-4 flex flex-col justify-between gap-3">
            <div>
              <div className="font-mono text-[11px] text-sky-600 dark:text-sky-400 font-semibold">WINDOWS · RECOMMENDED</div>
              <div className="text-[14.5px] font-semibold text-slate-900 dark:text-white mt-0.5">
                Full Automated Installer (.bat)
              </div>
              <p className="text-[12px] text-slate-500 dark:text-slate-400 mt-1">
                Choice of Standard (~220 MB Electron) or Full Power AI (~500 MB+ w/ Ollama, FFmpeg, yt-dlp).
              </p>
            </div>
            <button
              type="button"
              onClick={() => triggerDownload('Install-BG-AI-Desktop.bat')}
              className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl glass-btn-primary text-[12.5px] font-semibold cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Download Full Installer</span>
            </button>
          </div>

          <div className="glass-surface rounded-xl p-4 flex flex-col justify-between gap-3">
            <div>
              <div className="font-mono text-[11px] text-indigo-600 dark:text-indigo-400 font-semibold">WINDOWS · DIRECT SCRIPT</div>
              <div className="text-[14.5px] font-semibold text-slate-900 dark:text-white mt-0.5">
                PowerShell Setup Script (.ps1)
              </div>
              <p className="text-[12px] text-slate-500 dark:text-slate-400 mt-1">
                Inspectable full installer script + latest PC Bridge v3.5 (25+ apps, windows, screenshot, kill-process, power).
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => triggerDownload('BG-AI-Desktop-Full-Installer.ps1')}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl glass-surface glass-surface-interactive text-[12px] font-medium text-slate-800 dark:text-slate-100 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Installer .ps1</span>
              </button>
              <button
                type="button"
                onClick={() => triggerDownload('bg-ai-desktop-bridge.ps1')}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl glass-surface glass-surface-interactive text-[12px] font-medium text-slate-800 dark:text-slate-100 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Bridge v3.5</span>
              </button>
            </div>
          </div>

          <div className="glass-surface rounded-xl p-4 flex flex-col justify-between gap-3">
            <div>
              <div className="font-mono text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold">MACOS &amp; LINUX</div>
              <div className="text-[14.5px] font-semibold text-slate-900 dark:text-white mt-0.5">
                Shell Installer (install-bg-ai.sh)
              </div>
              <p className="text-[12px] text-slate-500 dark:text-slate-400 mt-1">
                Installs native Electron Desktop shell into <span className="font-mono">~/.bg-ai-desktop</span> automatically.
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => triggerDownload('install-bg-ai.sh')}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl glass-surface glass-surface-interactive text-[12px] font-medium text-slate-800 dark:text-slate-100 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>macOS / Linux</span>
              </button>
              <button
                type="button"
                onClick={() => triggerDownload('README-BG-AI-Desktop.txt')}
                className="px-3 py-2 rounded-xl glass-surface glass-surface-interactive text-[12px] font-medium text-slate-800 dark:text-slate-100 cursor-pointer"
              >
                Guide
              </button>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 text-[12px] text-slate-500 dark:text-slate-400">
          <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
          <span>100% genuine installers with zero bloatware or dummy bytes — all runtimes install cleanly from official npm/winget sources.</span>
        </div>
      </section>

      {/* MACRO AUTOMATIONS + OFFLINE OLLAMA */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Desktop Macro Workflows */}
        <section className="lg:col-span-6 glass-surface rounded-2xl p-5 space-y-4">
          <div>
            <h3 className="text-[15px] font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <Zap className="w-4 h-4 text-amber-500" />
              <span>One-Click Desktop Routines (Macros)</span>
            </h3>
            <p className="text-[12px] text-slate-500 dark:text-slate-400">
              Chain apps, media keys, URLs, Windows notifications, and PC voice into a single tap.
            </p>
          </div>

          <div className="space-y-2.5">
            {macros.map((m) => (
              <div key={m.id} className="glass-surface rounded-xl p-3 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[13.5px] font-semibold text-slate-900 dark:text-white truncate">{m.name}</div>
                  <p className="text-[11.5px] text-slate-500 dark:text-slate-400">{m.description}</p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={runningMacroId === m.id}
                    onClick={() => void runMacro(m)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg glass-btn-primary text-[12px] font-medium cursor-pointer disabled:opacity-50"
                  >
                    {runningMacroId === m.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <Play className="w-3 h-3" />}
                    <span>Run</span>
                  </button>
                  {!DEFAULT_MACROS.some((d) => d.id === m.id) && (
                    <button
                      type="button"
                      onClick={() => saveMacros(macros.filter((item) => item.id !== m.id))}
                      aria-label="Delete macro"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="pt-2 border-t border-slate-900/6 dark:border-white/8 grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              type="text"
              value={newMacroName}
              onChange={(e) => setNewMacroName(e.target.value)}
              placeholder="New routine name"
              className="px-3 py-1.5 rounded-lg glass-surface text-[12px] text-slate-900 dark:text-white outline-none"
            />
            <select
              value={newMacroApp}
              onChange={(e) => setNewMacroApp(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg glass-surface text-[12px] text-slate-800 dark:text-slate-100 outline-none"
            >
              {['notepad', 'calc', 'vscode', 'chrome', 'edge', 'explorer', 'whatsapp', 'taskmgr'].map((a) => (
                <option key={a} value={a} className="bg-white dark:bg-slate-900">{a}</option>
              ))}
            </select>
            <button
              type="button"
              onClick={addCustomMacro}
              disabled={!newMacroName.trim()}
              className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg glass-surface glass-surface-interactive text-[12px] font-medium text-slate-800 dark:text-slate-100 cursor-pointer disabled:opacity-40"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Routine</span>
            </button>
          </div>
          <input
            type="text"
            value={newMacroMsg}
            onChange={(e) => setNewMacroMsg(e.target.value)}
            placeholder="Toast message for new routine"
            className="w-full px-3 py-1.5 rounded-lg glass-surface text-[12px] text-slate-900 dark:text-white outline-none"
          />
          {macroStatus && <p className="text-[12px] text-sky-600 dark:text-sky-400">{macroStatus}</p>}
        </section>

        {/* Offline Local AI (Ollama) Connector */}
        <section className="lg:col-span-6 glass-surface rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-[15px] font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                <Cpu className="w-4 h-4 text-emerald-500" />
                <span>Offline Local AI (Ollama Auto-Detect)</span>
              </h3>
              <p className="text-[12px] text-slate-500 dark:text-slate-400">
                Run models directly on your own PC GPU/CPU with zero API keys or internet needed.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void scanOllama()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl glass-surface glass-surface-interactive text-[12px] font-medium text-slate-800 dark:text-slate-100 cursor-pointer shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Scan PC</span>
            </button>
          </div>

          <input
            type="text"
            value={ollamaUrl}
            onChange={(e) => setOllamaUrl(e.target.value)}
            className="w-full px-3 py-2 rounded-xl glass-surface font-mono text-[12px] text-slate-900 dark:text-white outline-none"
          />

          {ollamaStatus && <p className="text-[12px] text-slate-600 dark:text-slate-300">{ollamaStatus}</p>}

          {ollamaModels.length > 0 && (
            <div className="space-y-2.5">
              <select
                value={ollamaSelected}
                onChange={(e) => setOllamaSelected(e.target.value)}
                className="w-full px-3 py-2 rounded-xl glass-surface text-[12.5px] text-slate-900 dark:text-white outline-none"
              >
                {ollamaModels.map((m) => (
                  <option key={m} value={m} className="bg-white dark:bg-slate-900">{m}</option>
                ))}
              </select>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={ollamaPrompt}
                  onChange={(e) => setOllamaPrompt(e.target.value)}
                  placeholder="Ask your local offline model..."
                  className="flex-1 min-w-0 px-3 py-2 rounded-xl glass-surface text-[12.5px] text-slate-900 dark:text-white outline-none"
                />
                <button
                  type="button"
                  disabled={ollamaBusy || !ollamaPrompt.trim()}
                  onClick={() => void askOllama()}
                  className="px-3.5 py-2 rounded-xl glass-btn-primary text-[12px] cursor-pointer disabled:opacity-40"
                >
                  {ollamaBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                </button>
              </div>
              {ollamaReply && (
                <div className="p-3 rounded-xl bg-slate-950/5 dark:bg-black/30 text-[12.5px] leading-relaxed text-slate-800 dark:text-slate-200 max-h-44 overflow-y-auto prism-scroll whitespace-pre-wrap">
                  {ollamaReply}
                </div>
              )}
            </div>
          )}
        </section>
      </div>

      {/* UNIVERSAL CLIPBOARD TRANSFORM + PC BRIDGE v3.5 CONTROLS */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <section className="lg:col-span-6 glass-surface rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[15px] font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <Wand2 className="w-4 h-4 text-sky-500" />
              <span>Universal Clipboard Intelligence</span>
            </h3>
            <button
              type="button"
              onClick={() =>
                void callBridge('/clipboard', 'GET').then((r) => {
                  if (r.ok) setClipInput(String(r.data?.text ?? ''));
                })
              }
              className="text-[12px] text-sky-600 dark:text-sky-400 cursor-pointer"
            >
              Pull PC Clipboard
            </button>
          </div>
          <textarea
            rows={4}
            value={clipInput}
            onChange={(e) => setClipInput(e.target.value)}
            placeholder="Paste text, code, or pull from your Windows clipboard..."
            className="w-full px-3 py-2.5 rounded-xl glass-surface text-[12.5px] text-slate-900 dark:text-white outline-none resize-none"
          />
          <div className="flex flex-wrap gap-1.5">
            {TRANSFORM_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                disabled={clipBusy || !clipInput.trim()}
                onClick={() => void runTransform(p.prompt, p.label)}
                className="px-2.5 py-1.5 rounded-lg glass-surface glass-surface-interactive text-[11.5px] font-medium text-slate-800 dark:text-slate-100 cursor-pointer disabled:opacity-40"
              >
                {p.label}
              </button>
            ))}
          </div>
          {clipBusy && (
            <div className="flex items-center gap-2 text-[12px] text-slate-500">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>Transforming…</span>
            </div>
          )}
          {clipOutput && (
            <div className="space-y-2">
              <div className="p-3 rounded-xl bg-slate-950/5 dark:bg-black/30 text-[12.5px] text-slate-800 dark:text-slate-200 max-h-40 overflow-y-auto prism-scroll whitespace-pre-wrap">
                {clipOutput}
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => void navigator.clipboard.writeText(clipOutput)}
                  className="px-3 py-1.5 rounded-lg glass-surface glass-surface-interactive text-[12px] text-slate-800 dark:text-slate-100 cursor-pointer"
                >
                  Copy Result
                </button>
                <button
                  type="button"
                  onClick={() => void callBridge('/clipboard', 'POST', { text: clipOutput })}
                  className="px-3 py-1.5 rounded-lg glass-btn-primary text-[12px] font-medium cursor-pointer"
                >
                  Push to PC Clipboard
                </button>
              </div>
            </div>
          )}
        </section>

        <section className="lg:col-span-6 glass-surface rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[15px] font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-indigo-500" />
              <span>PC Bridge v3.5 Power Controls</span>
            </h3>
            <button
              type="button"
              onClick={() => void fetchProcessesAndDisks()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl glass-surface glass-surface-interactive text-[12px] text-slate-800 dark:text-slate-100 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Load Processes &amp; Disks</span>
            </button>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={speakText}
              onChange={(e) => setSpeakText(e.target.value)}
              placeholder="Text to speak through PC speakers..."
              className="flex-1 min-w-0 px-3 py-2 rounded-xl glass-surface text-[12.5px] text-slate-900 dark:text-white outline-none"
            />
            <button
              type="button"
              onClick={() => void callBridge('/speak', 'POST', { text: speakText })}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl glass-btn-primary text-[12px] font-semibold cursor-pointer whitespace-nowrap"
            >
              <Volume2 className="w-3.5 h-3.5" />
              <span>Speak on PC</span>
            </button>
            <button
              type="button"
              onClick={() => void callBridge('/lock', 'POST')}
              title="Lock Windows Workstation"
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-[12px] font-semibold cursor-pointer whitespace-nowrap"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Lock PC</span>
            </button>
          </div>

          {sysMsg && <p className="text-[12px] text-rose-500">{sysMsg}</p>}

          {disks.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[11.5px] font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <HardDrive className="w-3.5 h-3.5" />
                <span>Storage Drives</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {disks.map((d) => {
                  const pct = d.totalGB > 0 ? Math.round(((d.totalGB - d.freeGB) / d.totalGB) * 100) : 0;
                  return (
                    <div key={d.drive} className="glass-surface rounded-xl p-2.5 text-[12px] font-mono tabular-nums space-y-1">
                      <div className="flex justify-between text-slate-800 dark:text-slate-200">
                        <span>{d.drive} {d.label}</span>
                        <span>{d.freeGB} GB free</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-slate-900/10 dark:bg-white/10 overflow-hidden">
                        <div className="h-full bg-sky-500 rounded-full" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {processes.length > 0 && (
            <div className="space-y-1">
              <div className="text-[11.5px] font-semibold text-slate-500 dark:text-slate-400">
                Top Memory Processes
              </div>
              <div className="max-h-44 overflow-y-auto prism-scroll space-y-1 text-[12px] font-mono tabular-nums">
                {processes.map((p) => (
                  <div key={p.id} className="flex items-center justify-between gap-2 text-slate-700 dark:text-slate-300">
                    <span className="truncate flex-1">{p.name}</span>
                    <span className="text-slate-500 shrink-0">{p.memMB} MB · {p.cpuSec}s</span>
                    <button
                      type="button"
                      title={`Close ${p.name}`}
                      onClick={() =>
                        void callBridge('/kill-process', 'POST', { id: p.id }).then((r) => {
                          if (r.ok) {
                            logAction('Closed Process', p.name, true);
                            setProcesses((prev) => prev.filter((item) => item.id !== p.id));
                          } else {
                            setSysMsg(r.error || 'Could not close process.');
                          }
                        })
                      }
                      className="px-2 py-0.5 rounded-md bg-rose-500/12 hover:bg-rose-500/24 text-rose-500 text-[10.5px] font-sans font-medium cursor-pointer shrink-0"
                    >
                      End
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
