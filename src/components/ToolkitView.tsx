import { useMemo, useState, type ChangeEvent } from 'react';
import {
  Check,
  Copy,
  Delete,
  Download,
  ExternalLink,
  FileSpreadsheet,
  KeyRound,
  Languages,
  MessageCircle,
  Phone,
  PhoneCall,
  Send,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Trash2,
  Upload,
  Wrench,
} from 'lucide-react';

interface ToolkitViewProps {
  onOpenVoiceCall: () => void;
  onSendToChat: (prompt: string) => void;
}

type ToolkitTab = 'calls' | 'creator' | 'devtools' | 'workspace';

interface RecentCall {
  id: string;
  number: string;
  kind: 'tel' | 'whatsapp';
  at: number;
}

const RECENT_CALLS_KEY = 'prism.recentCalls.v1';

function loadRecentCalls(): RecentCall[] {
  try {
    const raw = localStorage.getItem(RECENT_CALLS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.slice(0, 12) : [];
  } catch {
    return [];
  }
}

function saveRecentCalls(list: RecentCall[]) {
  try {
    localStorage.setItem(RECENT_CALLS_KEY, JSON.stringify(list.slice(0, 12)));
  } catch {
    // ignore storage quota errors
  }
}

function digitsOnly(input: string): string {
  return input.replace(/[^\d]/g, '');
}

const WA_TEMPLATES = [
  { label: 'Client Follow-Up', text: 'Assalam o Alaikum! Just following up on our project update. Let me know a good time to chat or call.' },
  { label: 'Order Update', text: 'Hi! Your order is confirmed and being prepared. I will share tracking details shortly. Thank you!' },
  { label: 'YouTube Collab', text: 'Hey! I loved your recent video and would love to discuss a quick collaboration idea. Are you free this week?' },
  { label: 'Support Reply', text: 'Thanks for reaching out! I received your message and am checking this right now. I will reply within a few minutes.' },
];

const PROMPT_TEMPLATES = [
  { title: 'YouTube Shorts Script', tag: 'Creator', prompt: 'Write a high-retention 30-second YouTube Short script with a 2-second hook, visual shot list, and crisp voiceover about: [TOPIC]' },
  { title: 'YouTube SEO Pack', tag: 'Creator', prompt: 'Create 5 click-worthy YouTube titles, a keyword-rich description, 15 comma-separated tags, and chapter ideas for a video about: [TOPIC]' },
  { title: 'eBay Listing Optimizer', tag: 'Business', prompt: 'Write a high-converting eBay product listing with an SEO title (max 80 chars), bulleted item specifics, clear condition note, and pricing strategy for: [ITEM]' },
  { title: 'Upwork Winning Proposal', tag: 'Business', prompt: 'Draft a short, confident Upwork proposal (under 180 words) that leads with proof of understanding, a clear 3-step plan, and a friendly CTA for this job: [JOB POST]' },
  { title: 'WhatsApp Sales Reply', tag: 'Sales', prompt: 'Write 3 friendly, concise WhatsApp reply variations (polite, direct, and closing) to convert a customer asking about price for: [PRODUCT]' },
  { title: 'Cold Outreach Email', tag: 'Sales', prompt: 'Write a crisp 4-sentence cold email with 3 subject line options that feels personal and asks a low-friction question for: [OFFER]' },
  { title: 'Viral Hook Generator', tag: 'Creator', prompt: 'Generate 10 scroll-stopping hooks (curiosity, contrarian, mistake, quick-win) for Reels, TikTok, and Shorts about: [TOPIC]' },
  { title: 'SEO Blog Post Outline', tag: 'Writing', prompt: 'Build a complete SEO blog post outline with H1, H2/H3 sections, FAQ schema questions, and internal link ideas for keyword: [KEYWORD]' },
  { title: 'Root-Cause Bug Fix', tag: 'Dev', prompt: 'Debug this issue systematically: explain root cause, provide the minimal fix, and note any edge cases to test:\n[PASTE ERROR / CODE]' },
  { title: 'System Architecture Spec', tag: 'Dev', prompt: 'Write a lean production architecture spec with data flow, API routes, security rules, and failure handling for: [APP IDEA]' },
  { title: 'Urdu / Roman Urdu Polish', tag: 'Language', prompt: 'Rewrite the following text naturally in clean, polite Roman Urdu while keeping the exact meaning:\n[TEXT]' },
  { title: '7-Day Fast Study Plan', tag: 'Learning', prompt: 'Create a practical 7-day daily study plan (45 min/day) with exercises and milestone checks to learn: [SKILL]' },
];

const COUNTRY_CODES = [
  { code: '92', label: '+92 PK' },
  { code: '1', label: '+1 US' },
  { code: '44', label: '+44 UK' },
  { code: '91', label: '+91 IN' },
  { code: '971', label: '+971 AE' },
  { code: '966', label: '+966 SA' },
];

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function simpleMarkdownToHtmlDoc(md: string): string {
  const lines = md.split(/\r?\n/);
  const htmlLines = lines.map((line) => {
    const safe = escapeHtml(line)
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/\*([^*]+)\*/g, '<em>$1</em>')
      .replace(/`([^`]+)`/g, '<code>$1</code>');
    if (safe.startsWith('### ')) return `<h3>${safe.slice(4)}</h3>`;
    if (safe.startsWith('## ')) return `<h2>${safe.slice(3)}</h2>`;
    if (safe.startsWith('# ')) return `<h1>${safe.slice(2)}</h1>`;
    if (safe.startsWith('- ')) return `<li>${safe.slice(2)}</li>`;
    if (!safe.trim()) return '<br />';
    return `<p>${safe}</p>`;
  });
  return `<!doctype html><html><head><meta charset="utf-8"><title>Exported Note</title><style>body{font-family:system-ui,sans-serif;max-width:740px;margin:40px auto;padding:0 20px;line-height:1.6;color:#111}code{background:#f1f5f9;padding:2px 6px;border-radius:4px}</style></head><body>${htmlLines.join('\n')}</body></html>`;
}

function parseCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && next === '\n') i++;
      row.push(cell);
      if (row.some((c) => c.trim().length > 0)) rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    if (row.some((c) => c.trim().length > 0)) rows.push(row);
  }
  return rows;
}

export function ToolkitView({ onOpenVoiceCall, onSendToChat }: ToolkitViewProps) {
  const [tab, setTab] = useState<ToolkitTab>('calls');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // WhatsApp & Dialer state
  const [countryCode, setCountryCode] = useState('92');
  const [waPhone, setWaPhone] = useState('');
  const [waMessage, setWaMessage] = useState(WA_TEMPLATES[0].text);
  const [dialNumber, setDialNumber] = useState('+92');
  const [recentCalls, setRecentCalls] = useState<RecentCall[]>(() => loadRecentCalls());

  // Creator tools state
  const [ytTopic, setYtTopic] = useState('');
  const [ytMinutes, setYtMinutes] = useState('8');
  const [ytTagsRaw, setYtTagsRaw] = useState('');
  const [transText, setTransText] = useState('');
  const [transLang, setTransLang] = useState('Roman Urdu');
  const [transTone, setTransTone] = useState('Friendly & Clear');

  // Dev & Data tools state
  const [activeDevTool, setActiveDevTool] = useState<
    'csv' | 'json' | 'text' | 'diff' | 'regex' | 'markdown' | 'crypto' | 'time'
  >('json');

  const [csvText, setCsvText] = useState('name,role,city\nAli,Creator,Lahore\nSara,Designer,Karachi\nOmar,Developer,Islamabad');
  const [jsonInput, setJsonInput] = useState('{\n  "app": "Prism",\n  "fusion": true,\n  "tools": 23\n}');
  const [jsonStatus, setJsonStatus] = useState<{ ok: boolean; msg: string } | null>(null);

  const [textBox, setTextBox] = useState('');
  const [diffLeft, setDiffLeft] = useState('line one\nline two\nline three');
  const [diffRight, setDiffRight] = useState('line one\nline TWO updated\nline three\nline four');

  const [regexPattern, setRegexPattern] = useState('\\b[a-z0-9._%+-]+@[a-z0-9.-]+\\.[a-z]{2,}\\b');
  const [regexFlags, setRegexFlags] = useState('gi');
  const [regexSample, setRegexSample] = useState('Contact hello@example.com or support@prism.app for updates.');

  const [mdInput, setMdInput] = useState('# Launch Checklist\n\n- **WhatsApp** link ready\n- Voice call tested\n- Backups exported');

  const [cryptoInput, setCryptoInput] = useState('Hello Prism');
  const [base64Out, setBase64Out] = useState('');
  const [sha256Out, setSha256Out] = useState('');
  const [uuids, setUuids] = useState<string[]>([]);
  const [pwLen, setPwLen] = useState(20);
  const [pwSymbols, setPwSymbols] = useState(true);
  const [pwNumbers, setPwNumbers] = useState(true);
  const [generatedPw, setGeneratedPw] = useState('');

  const [unixInput, setUnixInput] = useState(() => String(Math.floor(Date.now() / 1000)));
  const [dateInput, setDateInput] = useState(() => new Date().toISOString().slice(0, 16));

  // Workspace backup status
  const [backupStatus, setBackupStatus] = useState<string | null>(null);

  const copyText = async (id: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // ignore
    }
  };

  const recordCall = (number: string, kind: 'tel' | 'whatsapp') => {
    const clean = number.trim();
    if (!clean) return;
    const next: RecentCall[] = [
      { id: `${Date.now()}`, number: clean, kind, at: Date.now() },
      ...recentCalls.filter((c) => !(c.number === clean && c.kind === kind)),
    ].slice(0, 12);
    setRecentCalls(next);
    saveRecentCalls(next);
  };

  const waDigits = useMemo(() => {
    const raw = digitsOnly(waPhone);
    if (!raw) return '';
    if (raw.startsWith('0')) return `${countryCode}${raw.slice(1)}`;
    if (raw.length <= 10 && !raw.startsWith(countryCode)) return `${countryCode}${raw}`;
    return raw;
  }, [countryCode, waPhone]);

  const waLink = useMemo(() => {
    if (!waDigits) return '';
    const q = waMessage.trim() ? `?text=${encodeURIComponent(waMessage.trim())}` : '';
    return `https://wa.me/${waDigits}${q}`;
  }, [waDigits, waMessage]);

  const cleanTelHref = useMemo(() => {
    const hasPlus = dialNumber.trim().startsWith('+');
    const d = digitsOnly(dialNumber);
    if (!d) return '';
    return `tel:${hasPlus ? '+' : ''}${d}`;
  }, [dialNumber]);

  const ytChapters = useMemo(() => {
    const mins = Math.max(1, Math.min(180, Number(ytMinutes) || 8));
    const totalSec = mins * 60;
    const step = Math.floor(totalSec / 5);
    const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    return [
      `0:00 Hook & Overview`,
      `${fmt(step)} Core Setup`,
      `${fmt(step * 2)} Step-by-Step Walkthrough`,
      `${fmt(step * 3)} Pro Tips & Common Mistakes`,
      `${fmt(step * 4)} Final Result & Next Steps`,
    ].join('\n');
  }, [ytMinutes]);

  const cleanTags = useMemo(() => {
    const seen = new Set<string>();
    return ytTagsRaw
      .split(/[,\n]+/)
      .map((t) => t.trim())
      .filter((t) => {
        if (!t) return false;
        const low = t.toLowerCase();
        if (seen.has(low)) return false;
        seen.add(low);
        return true;
      })
      .join(', ');
  }, [ytTagsRaw]);

  const csvParsed = useMemo(() => {
    const rows = parseCsvRows(csvText);
    const headers = rows[0] ?? [];
    const dataRows = rows.slice(1);
    const emptyCells = dataRows.reduce(
      (sum, r) => sum + headers.filter((_, idx) => !(r[idx] ?? '').trim()).length,
      0,
    );
    return { headers, dataRows, emptyCells };
  }, [csvText]);

  const textStats = useMemo(() => {
    const words = textBox.trim() ? textBox.trim().split(/\s+/).length : 0;
    const chars = textBox.length;
    const lines = textBox ? textBox.split(/\r?\n/).length : 0;
    const readMin = Math.max(words ? 1 : 0, Math.ceil(words / 220));
    const slug = textBox
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9\s-]/g, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-');
    return { words, chars, lines, readMin, slug };
  }, [textBox]);

  const diffRows = useMemo(() => {
    const a = diffLeft.split(/\r?\n/);
    const b = diffRight.split(/\r?\n/);
    const max = Math.max(a.length, b.length);
    const out: Array<{ line: number; status: 'same' | 'changed' | 'added' | 'removed'; left: string; right: string }> = [];
    for (let i = 0; i < max; i++) {
      const l = a[i];
      const r = b[i];
      if (l === r) out.push({ line: i + 1, status: 'same', left: l ?? '', right: r ?? '' });
      else if (l === undefined) out.push({ line: i + 1, status: 'added', left: '', right: r ?? '' });
      else if (r === undefined) out.push({ line: i + 1, status: 'removed', left: l, right: '' });
      else out.push({ line: i + 1, status: 'changed', left: l, right: r });
    }
    return out;
  }, [diffLeft, diffRight]);

  const regexResult = useMemo(() => {
    if (!regexPattern) return { matches: [] as string[], error: null as string | null };
    try {
      const safeFlags = regexFlags.includes('g') ? regexFlags : `${regexFlags}g`;
      const re = new RegExp(regexPattern, safeFlags);
      const found = Array.from(regexSample.matchAll(re)).map((m) => m[0]);
      return { matches: found, error: null as string | null };
    } catch (e) {
      return { matches: [] as string[], error: e instanceof Error ? e.message : 'Invalid regex' };
    }
  }, [regexFlags, regexPattern, regexSample]);

  const convertCase = (kind: 'upper' | 'lower' | 'title' | 'camel' | 'snake' | 'kebab') => {
    const s = textBox;
    if (!s) return;
    const words = s
      .replace(/([a-z])([A-Z])/g, '$1 $2')
      .replace(/[_-]+/g, ' ')
      .trim()
      .split(/\s+/);
    let out = s;
    switch (kind) {
      case 'upper':
        out = s.toUpperCase();
        break;
      case 'lower':
        out = s.toLowerCase();
        break;
      case 'title':
        out = words.map((w) => (w ? w[0].toUpperCase() + w.slice(1).toLowerCase() : '')).join(' ');
        break;
      case 'camel':
        out = words
          .map((w, i) =>
            i === 0 ? w.toLowerCase() : w ? w[0].toUpperCase() + w.slice(1).toLowerCase() : '',
          )
          .join('');
        break;
      case 'snake':
        out = words.map((w) => w.toLowerCase()).join('_');
        break;
      case 'kebab':
        out = words.map((w) => w.toLowerCase()).join('-');
        break;
    }
    setTextBox(out);
  };

  const handleJsonAction = (mode: 'format' | 'minify' | 'validate') => {
    try {
      const parsed = JSON.parse(jsonInput);
      if (mode === 'format') setJsonInput(JSON.stringify(parsed, null, 2));
      if (mode === 'minify') setJsonInput(JSON.stringify(parsed));
      setJsonStatus({ ok: true, msg: 'Valid JSON.' });
    } catch (e) {
      setJsonStatus({ ok: false, msg: e instanceof Error ? e.message : 'Invalid JSON' });
    }
  };

  const handleCsvUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || file.size > 2 * 1024 * 1024) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setCsvText(reader.result);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const runEncodeBase64 = () => {
    const bytes = new TextEncoder().encode(cryptoInput);
    let bin = '';
    bytes.forEach((b) => {
      bin += String.fromCharCode(b);
    });
    setBase64Out(btoa(bin));
  };

  const runDecodeBase64 = () => {
    try {
      const bin = atob(cryptoInput.trim());
      const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
      setBase64Out(new TextDecoder().decode(bytes));
    } catch {
      setBase64Out('Invalid Base64 input.');
    }
  };

  const runSha256 = async () => {
    const bytes = new TextEncoder().encode(cryptoInput);
    const hashBuf = await crypto.subtle.digest('SHA-256', bytes);
    const hex = Array.from(new Uint8Array(hashBuf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
    setSha256Out(hex);
  };

  const generateUuids = (count: number) => {
    const list: string[] = [];
    for (let i = 0; i < count; i++) list.push(crypto.randomUUID());
    setUuids(list);
  };

  const generatePassword = () => {
    const chars =
      'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ' +
      (pwNumbers ? '23456789' : '') +
      (pwSymbols ? '!@#$%^&*()-_=+[]{}' : '');
    const arr = new Uint32Array(pwLen);
    crypto.getRandomValues(arr);
    let out = '';
    for (let i = 0; i < pwLen; i++) out += chars[arr[i] % chars.length];
    setGeneratedPw(out);
  };

  const downloadHtml = () => {
    const html = simpleMarkdownToHtmlDoc(mdInput);
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'prism-note.html';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const exportBackup = () => {
    const dump: Record<string, string> = {};
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith('prism.')) {
        const v = localStorage.getItem(k);
        if (v !== null) dump[k] = v;
      }
    }
    const blob = new Blob([JSON.stringify({ app: 'prism', exportedAt: Date.now(), data: dump }, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `prism-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setBackupStatus(`Exported ${Object.keys(dump).length} workspace collections.`);
  };

  const importBackup = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as { data?: Record<string, unknown> };
        if (!parsed.data || typeof parsed.data !== 'object') {
          setBackupStatus('Invalid backup file format.');
          return;
        }
        let count = 0;
        for (const [k, v] of Object.entries(parsed.data)) {
          if (k.startsWith('prism.') && typeof v === 'string') {
            localStorage.setItem(k, v);
            count++;
          }
        }
        setBackupStatus(`Restored ${count} workspace collections. Reload the page to see updates.`);
      } catch {
        setBackupStatus('Could not parse backup JSON.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const unixAsDate = useMemo(() => {
    const num = Number(unixInput);
    if (!Number.isFinite(num)) return 'Invalid timestamp';
    const ms = Math.abs(num) < 1e12 ? num * 1000 : num;
    const d = new Date(ms);
    return Number.isNaN(d.getTime()) ? 'Invalid timestamp' : d.toUTCString();
  }, [unixInput]);

  const dateAsUnix = useMemo(() => {
    const d = new Date(dateInput);
    return Number.isNaN(d.getTime()) ? 'Invalid date' : String(Math.floor(d.getTime() / 1000));
  }, [dateInput]);

  return (
    <div className="h-full overflow-y-auto prism-scroll px-4 sm:px-8 py-5 sm:py-7 animate-view-fade">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Header & Tab Strip */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="text-[clamp(1.45rem,2.6vw,1.95rem)] font-semibold tracking-tight text-slate-900 dark:text-white">
              Calls, WhatsApp &amp; Toolkit
            </h1>
            <p className="mt-1 text-[13.5px] text-slate-600 dark:text-slate-400">
              Live AI voice calls, simple phone dialer, WhatsApp launcher, creator templates, and 15+ real browser utilities.
            </p>
          </div>

          <button
            type="button"
            onClick={onOpenVoiceCall}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl glass-btn-primary text-[13.5px] font-medium cursor-pointer whitespace-nowrap shrink-0"
          >
            <PhoneCall className="w-4 h-4" />
            <span>Start AI Voice Call</span>
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5 p-1 rounded-2xl glass-surface w-fit">
          {(
            [
              { id: 'calls', label: 'Calls & WhatsApp', icon: Phone },
              { id: 'creator', label: 'Creator & Templates', icon: Sparkles },
              { id: 'devtools', label: 'Data & Dev Tools', icon: Wrench },
              { id: 'workspace', label: 'Backup & App', icon: ShieldCheck },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-[13px] font-medium cursor-pointer transition-colors ${
                  tab === t.id
                    ? 'glass-active text-slate-900 dark:text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* TAB 1: CALLS & WHATSAPP */}
        {tab === 'calls' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Live Voice Call Hero Card */}
            <div className="lg:col-span-2 glass-surface rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <h2 className="text-[16px] font-semibold text-slate-900 dark:text-white">
                  Live AI Voice-to-Voice Call
                </h2>
                <p className="text-[13px] text-slate-600 dark:text-slate-400 max-w-2xl">
                  Hands-free continuous conversation: speak in English, Urdu, Hindi, or Arabic — Prism listens, thinks with multi-model routing, and speaks back automatically.
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenVoiceCall}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-600 text-white text-[13.5px] font-semibold shadow-lg shadow-emerald-500/20 transition-colors cursor-pointer shrink-0"
              >
                <PhoneCall className="w-4 h-4" />
                <span>Call Prism Now</span>
              </button>
            </div>

            {/* WhatsApp Click-to-Chat Builder */}
            <section className="glass-surface rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <MessageCircle className="w-4 h-4 text-emerald-500" />
                  <h2 className="text-[15px] font-semibold text-slate-900 dark:text-white">
                    WhatsApp Direct Launcher
                  </h2>
                </div>
                <span className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400">
                  wa.me · Ready
                </span>
              </div>

              <div className="flex gap-2">
                <select
                  aria-label="Country code"
                  value={countryCode}
                  onChange={(e) => setCountryCode(e.target.value)}
                  className="px-2.5 py-2 rounded-xl text-[13px] glass-surface text-slate-800 dark:text-slate-100 outline-none cursor-pointer"
                >
                  {COUNTRY_CODES.map((c) => (
                    <option key={c.code} value={c.code} className="bg-white dark:bg-slate-900">
                      {c.label}
                    </option>
                  ))}
                </select>
                <input
                  type="tel"
                  value={waPhone}
                  onChange={(e) => setWaPhone(e.target.value)}
                  placeholder="300 1234567"
                  className="flex-1 min-w-0 px-3.5 py-2 rounded-xl text-[13.5px] glass-surface text-slate-900 dark:text-white placeholder:text-slate-400 outline-none"
                />
              </div>

              <div className="flex flex-wrap gap-1.5">
                {WA_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.label}
                    type="button"
                    onClick={() => setWaMessage(tpl.text)}
                    className="px-2.5 py-1 rounded-lg text-[11.5px] glass-surface glass-surface-interactive text-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    {tpl.label}
                  </button>
                ))}
              </div>

              <textarea
                rows={3}
                value={waMessage}
                onChange={(e) => setWaMessage(e.target.value)}
                placeholder="Type your WhatsApp message..."
                className="w-full px-3.5 py-2.5 rounded-xl text-[13px] glass-surface text-slate-900 dark:text-white placeholder:text-slate-400 outline-none resize-none"
              />

              <div className="flex flex-wrap items-center gap-2">
                {waLink ? (
                  <a
                    href={waLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => recordCall(`+${waDigits}`, 'whatsapp')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-[13px] font-medium transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Open WhatsApp</span>
                  </a>
                ) : (
                  <span className="text-[12px] text-slate-500 dark:text-slate-400">
                    Enter a number to activate WhatsApp link.
                  </span>
                )}
                {waLink && (
                  <button
                    type="button"
                    onClick={() => void copyText('wa', waLink)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl glass-surface glass-surface-interactive text-[12.5px] text-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    {copiedId === 'wa' ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedId === 'wa' ? 'Copied' : 'Copy Link'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() =>
                    onSendToChat(
                      'Generate a production-ready WhatsApp Business Cloud API template (Node.js + cURL) reading WHATSAPP_ACCESS_TOKEN and WHATSAPP_PHONE_NUMBER_ID strictly from process.env, with webhook verification and auto-reply logic.',
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl glass-surface glass-surface-interactive text-[12.5px] text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Cloud API Code</span>
                </button>
              </div>
            </section>

            {/* Simple Phone Call Dialer */}
            <section className="glass-surface rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Phone className="w-4 h-4 text-sky-500" />
                  <h2 className="text-[15px] font-semibold text-slate-900 dark:text-white">
                    Simple Phone Dialer
                  </h2>
                </div>
                <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                  tel: native
                </span>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="tel"
                  value={dialNumber}
                  onChange={(e) => setDialNumber(e.target.value)}
                  placeholder="+92 300 1234567"
                  className="flex-1 px-3.5 py-2.5 rounded-xl font-mono text-[16px] tracking-wider glass-surface text-slate-900 dark:text-white outline-none text-center"
                />
                <button
                  type="button"
                  onClick={() => setDialNumber((n) => n.slice(0, -1))}
                  aria-label="Backspace digit"
                  className="w-11 h-11 rounded-xl glass-surface glass-surface-interactive flex items-center justify-center text-slate-600 dark:text-slate-300 cursor-pointer"
                >
                  <Delete className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {['1', '2', '3', '4', '5', '6', '7', '8', '9', '+', '0', '#'].map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setDialNumber((n) => `${n}${key}`)}
                    className="py-2.5 rounded-xl glass-surface glass-surface-interactive font-mono text-[15px] font-medium text-slate-800 dark:text-slate-100 cursor-pointer"
                  >
                    {key}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {cleanTelHref && (
                  <a
                    href={cleanTelHref}
                    onClick={() => recordCall(dialNumber, 'tel')}
                    className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-[13.5px] font-semibold transition-colors"
                  >
                    <PhoneCall className="w-4 h-4" />
                    <span>Call Number</span>
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => setWaPhone(digitsOnly(dialNumber))}
                  className="px-3.5 py-2.5 rounded-xl glass-surface glass-surface-interactive text-[12.5px] text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  Send to WA
                </button>
              </div>

              {recentCalls.length > 0 && (
                <div className="pt-2 border-t border-slate-900/6 dark:border-white/8 space-y-1.5">
                  <div className="flex items-center justify-between text-[11.5px] text-slate-500 dark:text-slate-400">
                    <span>Recent Calls</span>
                    <button
                      type="button"
                      onClick={() => {
                        setRecentCalls([]);
                        saveRecentCalls([]);
                      }}
                      className="hover:text-rose-500 cursor-pointer"
                    >
                      Clear
                    </button>
                  </div>
                  <div className="space-y-1 max-h-28 overflow-y-auto prism-scroll">
                    {recentCalls.map((c) => (
                      <div key={c.id} className="flex items-center justify-between text-[12px] px-2 py-1 rounded-lg hover:bg-slate-900/5 dark:hover:bg-white/6">
                        <span className="font-mono text-slate-800 dark:text-slate-200">{c.number}</span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 uppercase">{c.kind}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>
          </div>
        )}

        {/* TAB 2: CREATOR & TEMPLATES */}
        {tab === 'creator' && (
          <div className="space-y-5">
            {/* Prompt Template Library */}
            <section className="space-y-3">
              <h2 className="text-[15px] font-semibold text-slate-900 dark:text-white">
                12 Ready Prompt Templates
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {PROMPT_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.title}
                    type="button"
                    onClick={() => onSendToChat(tpl.prompt)}
                    className="text-left p-4 rounded-2xl glass-surface glass-surface-interactive glass-card-lift cursor-pointer space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13.5px] font-semibold text-slate-900 dark:text-white">
                        {tpl.title}
                      </span>
                      <span className="text-[10.5px] font-mono text-slate-500 dark:text-slate-400">
                        {tpl.tag}
                      </span>
                    </div>
                    <p className="text-[12px] text-slate-600 dark:text-slate-400 line-clamp-2">
                      {tpl.prompt}
                    </p>
                  </button>
                ))}
              </div>
            </section>

            {/* YouTube SEO & Chapters + Translator */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <section className="glass-surface rounded-2xl p-5 space-y-3">
                <h3 className="text-[14.5px] font-semibold text-slate-900 dark:text-white">
                  YouTube Chapters &amp; Tag Cleaner
                </h3>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={ytTopic}
                    onChange={(e) => setYtTopic(e.target.value)}
                    placeholder="Video topic..."
                    className="flex-1 px-3 py-2 rounded-xl text-[13px] glass-surface text-slate-900 dark:text-white outline-none"
                  />
                  <input
                    type="number"
                    min={1}
                    max={180}
                    value={ytMinutes}
                    onChange={(e) => setYtMinutes(e.target.value)}
                    aria-label="Video duration minutes"
                    className="w-20 px-3 py-2 rounded-xl text-[13px] glass-surface text-slate-900 dark:text-white outline-none"
                  />
                </div>
                <pre className="p-3 rounded-xl glass-surface font-mono text-[11.5px] text-slate-700 dark:text-slate-200 whitespace-pre-wrap">
                  {ytChapters}
                </pre>
                <input
                  type="text"
                  value={ytTagsRaw}
                  onChange={(e) => setYtTagsRaw(e.target.value)}
                  placeholder="Paste duplicate tags (comma separated)..."
                  className="w-full px-3 py-2 rounded-xl text-[12.5px] glass-surface text-slate-900 dark:text-white outline-none"
                />
                {cleanTags && (
                  <div className="flex items-center justify-between gap-2 text-[12px] text-slate-600 dark:text-slate-300">
                    <span className="truncate">{cleanTags}</span>
                    <button
                      type="button"
                      onClick={() => void copyText('yttags', cleanTags)}
                      className="px-2.5 py-1 rounded-lg glass-surface cursor-pointer shrink-0"
                    >
                      {copiedId === 'yttags' ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() =>
                    onSendToChat(
                      `Write full YouTube SEO (5 viral titles, description, 20 tags, and custom chapters for a ${ytMinutes}-minute video) on: ${ytTopic || 'my video topic'}.`,
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl glass-btn-primary text-[12.5px] font-medium cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Generate Full SEO Pack</span>
                </button>
              </section>

              <section className="glass-surface rounded-2xl p-5 space-y-3">
                <div className="flex items-center gap-2">
                  <Languages className="w-4 h-4 text-sky-500" />
                  <h3 className="text-[14.5px] font-semibold text-slate-900 dark:text-white">
                    Quick Translator &amp; Tone Rewriter
                  </h3>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={transLang}
                    onChange={(e) => setTransLang(e.target.value)}
                    className="px-3 py-2 rounded-xl text-[12.5px] glass-surface text-slate-800 dark:text-slate-100 outline-none cursor-pointer"
                  >
                    {['Roman Urdu', 'Urdu', 'English', 'Arabic', 'Hindi', 'Spanish'].map((l) => (
                      <option key={l} value={l} className="bg-white dark:bg-slate-900">{l}</option>
                    ))}
                  </select>
                  <select
                    value={transTone}
                    onChange={(e) => setTransTone(e.target.value)}
                    className="px-3 py-2 rounded-xl text-[12.5px] glass-surface text-slate-800 dark:text-slate-100 outline-none cursor-pointer"
                  >
                    {['Friendly & Clear', 'Professional', 'Short & Direct', 'Sales Persuasive'].map((t) => (
                      <option key={t} value={t} className="bg-white dark:bg-slate-900">{t}</option>
                    ))}
                  </select>
                </div>
                <textarea
                  rows={5}
                  value={transText}
                  onChange={(e) => setTransText(e.target.value)}
                  placeholder="Paste text to translate or rewrite..."
                  className="w-full px-3.5 py-2.5 rounded-xl text-[13px] glass-surface text-slate-900 dark:text-white outline-none resize-none"
                />
                <button
                  type="button"
                  disabled={!transText.trim()}
                  onClick={() =>
                    onSendToChat(
                      `Translate and rewrite the following text into ${transLang} with a ${transTone} tone. Keep it natural and ready to send:\n\n${transText}`,
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl glass-btn-primary text-[12.5px] font-medium cursor-pointer disabled:opacity-40"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Translate in Chat</span>
                </button>
              </section>
            </div>
          </div>
        )}

        {/* TAB 3: DATA & DEV TOOLS */}
        {tab === 'devtools' && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'json', label: 'JSON Tool' },
                  { id: 'csv', label: 'CSV Inspector' },
                  { id: 'text', label: 'Word / Case / Slug' },
                  { id: 'diff', label: 'Text Diff' },
                  { id: 'regex', label: 'Regex Tester' },
                  { id: 'markdown', label: 'Markdown → HTML' },
                  { id: 'crypto', label: 'Base64 / SHA / UUID / PW' },
                  { id: 'time', label: 'Unix Timestamp' },
                ] as const
              ).map((tool) => (
                <button
                  key={tool.id}
                  type="button"
                  onClick={() => setActiveDevTool(tool.id)}
                  className={`px-3 py-1.5 rounded-xl text-[12.5px] font-medium cursor-pointer transition-colors ${
                    activeDevTool === tool.id
                      ? 'glass-active text-slate-900 dark:text-white'
                      : 'glass-surface text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {tool.label}
                </button>
              ))}
            </div>

            {activeDevTool === 'json' && (
              <div className="glass-surface rounded-2xl p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-[14.5px] font-semibold text-slate-900 dark:text-white">
                    JSON Formatter &amp; Validator
                  </h3>
                  <div className="flex gap-1.5">
                    <button type="button" onClick={() => handleJsonAction('format')} className="px-3 py-1.5 rounded-lg glass-surface glass-surface-interactive text-[12px] cursor-pointer">Format</button>
                    <button type="button" onClick={() => handleJsonAction('minify')} className="px-3 py-1.5 rounded-lg glass-surface glass-surface-interactive text-[12px] cursor-pointer">Minify</button>
                    <button type="button" onClick={() => handleJsonAction('validate')} className="px-3 py-1.5 rounded-lg glass-btn-primary text-[12px] cursor-pointer">Validate</button>
                  </div>
                </div>
                <textarea
                  rows={10}
                  value={jsonInput}
                  onChange={(e) => setJsonInput(e.target.value)}
                  className="w-full p-3.5 rounded-xl font-mono text-[12.5px] glass-surface text-slate-900 dark:text-slate-100 outline-none resize-y"
                />
                {jsonStatus && (
                  <p className={`text-[12.5px] font-medium ${jsonStatus.ok ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500'}`}>
                    {jsonStatus.msg}
                  </p>
                )}
              </div>
            )}

            {activeDevTool === 'csv' && (
              <div className="glass-surface rounded-2xl p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <FileSpreadsheet className="w-4 h-4 text-emerald-500" />
                    <h3 className="text-[14.5px] font-semibold text-slate-900 dark:text-white">
                      CSV Quick Inspector
                    </h3>
                  </div>
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg glass-surface glass-surface-interactive text-[12px] cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload .csv</span>
                    <input type="file" accept=".csv,text/csv" onChange={handleCsvUpload} className="hidden" />
                  </label>
                </div>
                <textarea
                  rows={4}
                  value={csvText}
                  onChange={(e) => setCsvText(e.target.value)}
                  className="w-full p-3 rounded-xl font-mono text-[12px] glass-surface text-slate-900 dark:text-slate-100 outline-none"
                />
                <div className="flex flex-wrap gap-4 text-[12px] font-mono text-slate-600 dark:text-slate-300">
                  <span>Rows: {csvParsed.dataRows.length}</span>
                  <span>Cols: {csvParsed.headers.length}</span>
                  <span>Empty cells: {csvParsed.emptyCells}</span>
                </div>
                <div className="overflow-x-auto prism-scroll rounded-xl border border-slate-900/10 dark:border-white/10">
                  <table className="w-full text-left text-[12px]">
                    <thead className="bg-slate-900/5 dark:bg-white/6">
                      <tr>
                        {csvParsed.headers.map((h, i) => (
                          <th key={i} className="px-3 py-2 font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap">{h || `Col ${i + 1}`}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {csvParsed.dataRows.slice(0, 15).map((r, ri) => (
                        <tr key={ri} className="border-t border-slate-900/6 dark:border-white/6">
                          {csvParsed.headers.map((_, ci) => (
                            <td key={ci} className="px-3 py-2 text-slate-700 dark:text-slate-300 whitespace-nowrap">{r[ci] ?? ''}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {activeDevTool === 'text' && (
              <div className="glass-surface rounded-2xl p-5 space-y-3">
                <h3 className="text-[14.5px] font-semibold text-slate-900 dark:text-white">
                  Word Counter, Case Converter &amp; URL Slug
                </h3>
                <textarea
                  rows={6}
                  value={textBox}
                  onChange={(e) => setTextBox(e.target.value)}
                  placeholder="Paste or type text here..."
                  className="w-full p-3.5 rounded-xl text-[13px] glass-surface text-slate-900 dark:text-white outline-none"
                />
                <div className="flex flex-wrap gap-4 text-[12px] font-mono text-slate-600 dark:text-slate-300">
                  <span>Words: {textStats.words}</span>
                  <span>Chars: {textStats.chars}</span>
                  <span>Lines: {textStats.lines}</span>
                  <span>Read: ~{textStats.readMin} min</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(['upper', 'lower', 'title', 'camel', 'snake', 'kebab'] as const).map((k) => (
                    <button key={k} type="button" onClick={() => convertCase(k)} className="px-3 py-1.5 rounded-lg glass-surface glass-surface-interactive text-[12px] font-mono cursor-pointer">
                      {k}
                    </button>
                  ))}
                  <button type="button" onClick={() => void copyText('txt', textBox)} className="px-3 py-1.5 rounded-lg glass-btn-primary text-[12px] cursor-pointer">
                    {copiedId === 'txt' ? 'Copied' : 'Copy Text'}
                  </button>
                </div>
                {textStats.slug && (
                  <div className="px-3 py-2 rounded-xl glass-surface font-mono text-[12px] text-slate-700 dark:text-slate-200 flex items-center justify-between gap-2">
                    <span className="truncate">Slug: {textStats.slug}</span>
                    <button type="button" onClick={() => void copyText('slug', textStats.slug)} className="text-sky-500 cursor-pointer shrink-0">
                      {copiedId === 'slug' ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                )}
              </div>
            )}

            {activeDevTool === 'diff' && (
              <div className="glass-surface rounded-2xl p-5 space-y-3">
                <h3 className="text-[14.5px] font-semibold text-slate-900 dark:text-white">
                  Line-by-Line Text Diff Checker
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <textarea rows={5} value={diffLeft} onChange={(e) => setDiffLeft(e.target.value)} className="w-full p-3 rounded-xl font-mono text-[12px] glass-surface text-slate-900 dark:text-white outline-none" />
                  <textarea rows={5} value={diffRight} onChange={(e) => setDiffRight(e.target.value)} className="w-full p-3 rounded-xl font-mono text-[12px] glass-surface text-slate-900 dark:text-white outline-none" />
                </div>
                <div className="space-y-1 font-mono text-[12px]">
                  {diffRows.map((r) => (
                    <div
                      key={r.line}
                      className={`px-3 py-1.5 rounded-lg flex gap-3 ${
                        r.status === 'same'
                          ? 'text-slate-500 dark:text-slate-400'
                          : r.status === 'added'
                            ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                            : r.status === 'removed'
                              ? 'bg-rose-500/12 text-rose-700 dark:text-rose-300'
                              : 'bg-amber-500/12 text-amber-800 dark:text-amber-300'
                      }`}
                    >
                      <span className="w-6 shrink-0 opacity-60">{r.line}</span>
                      <span className="truncate">
                        {r.status === 'same' ? r.left : r.status === 'added' ? `+ ${r.right}` : r.status === 'removed' ? `- ${r.left}` : `- ${r.left}  →  + ${r.right}`}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activeDevTool === 'regex' && (
              <div className="glass-surface rounded-2xl p-5 space-y-3">
                <h3 className="text-[14.5px] font-semibold text-slate-900 dark:text-white">
                  Regex Live Tester
                </h3>
                <div className="flex gap-2">
                  <input value={regexPattern} onChange={(e) => setRegexPattern(e.target.value)} placeholder="Pattern" className="flex-1 px-3 py-2 rounded-xl font-mono text-[12.5px] glass-surface text-slate-900 dark:text-white outline-none" />
                  <input value={regexFlags} onChange={(e) => setRegexFlags(e.target.value)} placeholder="Flags" className="w-20 px-3 py-2 rounded-xl font-mono text-[12.5px] glass-surface text-slate-900 dark:text-white outline-none" />
                </div>
                <textarea rows={4} value={regexSample} onChange={(e) => setRegexSample(e.target.value)} className="w-full p-3 rounded-xl font-mono text-[12.5px] glass-surface text-slate-900 dark:text-white outline-none" />
                {regexResult.error ? (
                  <p className="text-[12.5px] text-rose-500">{regexResult.error}</p>
                ) : (
                  <div className="text-[12.5px] text-slate-700 dark:text-slate-200 space-y-1">
                    <div className="font-mono text-emerald-600 dark:text-emerald-400">Matches ({regexResult.matches.length})</div>
                    <div className="flex flex-wrap gap-1.5">
                      {regexResult.matches.map((m, i) => (
                        <span key={i} className="px-2 py-0.5 rounded-md glass-active font-mono text-[12px]">{m}</span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {activeDevTool === 'markdown' && (
              <div className="glass-surface rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-[14.5px] font-semibold text-slate-900 dark:text-white">
                    Markdown to HTML Exporter
                  </h3>
                  <button type="button" onClick={downloadHtml} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl glass-btn-primary text-[12px] cursor-pointer">
                    <Download className="w-3.5 h-3.5" />
                    <span>Download .html</span>
                  </button>
                </div>
                <textarea rows={7} value={mdInput} onChange={(e) => setMdInput(e.target.value)} className="w-full p-3.5 rounded-xl font-mono text-[12.5px] glass-surface text-slate-900 dark:text-white outline-none" />
              </div>
            )}

            {activeDevTool === 'crypto' && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="glass-surface rounded-2xl p-5 space-y-3">
                  <div className="flex items-center gap-2">
                    <KeyRound className="w-4 h-4 text-amber-500" />
                    <h3 className="text-[14.5px] font-semibold text-slate-900 dark:text-white">
                      Base64 &amp; SHA-256 Hash
                    </h3>
                  </div>
                  <input value={cryptoInput} onChange={(e) => setCryptoInput(e.target.value)} className="w-full px-3 py-2 rounded-xl text-[13px] glass-surface text-slate-900 dark:text-white outline-none" />
                  <div className="flex flex-wrap gap-1.5">
                    <button type="button" onClick={runEncodeBase64} className="px-3 py-1.5 rounded-lg glass-surface glass-surface-interactive text-[12px] cursor-pointer">Encode B64</button>
                    <button type="button" onClick={runDecodeBase64} className="px-3 py-1.5 rounded-lg glass-surface glass-surface-interactive text-[12px] cursor-pointer">Decode B64</button>
                    <button type="button" onClick={() => void runSha256()} className="px-3 py-1.5 rounded-lg glass-btn-primary text-[12px] cursor-pointer">SHA-256</button>
                  </div>
                  {base64Out && <div className="p-2.5 rounded-lg glass-surface font-mono text-[11.5px] break-all text-slate-700 dark:text-slate-200">{base64Out}</div>}
                  {sha256Out && <div className="p-2.5 rounded-lg glass-surface font-mono text-[11.5px] break-all text-emerald-700 dark:text-emerald-300">{sha256Out}</div>}
                </div>

                <div className="glass-surface rounded-2xl p-5 space-y-3">
                  <h3 className="text-[14.5px] font-semibold text-slate-900 dark:text-white">
                    Strong Password &amp; UUID Generator
                  </h3>
                  <div className="flex flex-wrap items-center gap-3 text-[12px]">
                    <label className="flex items-center gap-1.5">
                      <span>Len {pwLen}</span>
                      <input type="range" min={8} max={48} value={pwLen} onChange={(e) => setPwLen(Number(e.target.value))} />
                    </label>
                    <label className="flex items-center gap-1 cursor-pointer">
                      <input type="checkbox" checked={pwNumbers} onChange={(e) => setPwNumbers(e.target.checked)} />
                      <span>0-9</span>
                    </label>
                    <label className="flex items-center gap-1 cursor-pointer">
                      <input type="checkbox" checked={pwSymbols} onChange={(e) => setPwSymbols(e.target.checked)} />
                      <span>!@#</span>
                    </label>
                  </div>
                  <div className="flex gap-2">
                    <button type="button" onClick={generatePassword} className="px-3 py-1.5 rounded-lg glass-btn-primary text-[12px] cursor-pointer">Generate PW</button>
                    <button type="button" onClick={() => generateUuids(5)} className="px-3 py-1.5 rounded-lg glass-surface glass-surface-interactive text-[12px] cursor-pointer">5 UUIDs</button>
                  </div>
                  {generatedPw && (
                    <div className="p-2.5 rounded-lg glass-surface font-mono text-[12px] flex items-center justify-between gap-2">
                      <span className="truncate">{generatedPw}</span>
                      <button type="button" onClick={() => void copyText('pw', generatedPw)} className="text-sky-500 cursor-pointer shrink-0">{copiedId === 'pw' ? 'Copied' : 'Copy'}</button>
                    </div>
                  )}
                  {uuids.length > 0 && (
                    <pre className="p-2.5 rounded-lg glass-surface font-mono text-[11px] text-slate-700 dark:text-slate-200 overflow-x-auto">{uuids.join('\n')}</pre>
                  )}
                </div>
              </div>
            )}

            {activeDevTool === 'time' && (
              <div className="glass-surface rounded-2xl p-5 grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="block text-[12.5px] font-medium text-slate-700 dark:text-slate-200">Unix Timestamp → UTC Date</label>
                  <input value={unixInput} onChange={(e) => setUnixInput(e.target.value)} className="w-full px-3 py-2 rounded-xl font-mono text-[13px] glass-surface text-slate-900 dark:text-white outline-none" />
                  <p className="font-mono text-[12px] text-emerald-600 dark:text-emerald-400">{unixAsDate}</p>
                </div>
                <div className="space-y-2">
                  <label className="block text-[12.5px] font-medium text-slate-700 dark:text-slate-200">Local Date → Unix Seconds</label>
                  <input type="datetime-local" value={dateInput} onChange={(e) => setDateInput(e.target.value)} className="w-full px-3 py-2 rounded-xl font-mono text-[13px] glass-surface text-slate-900 dark:text-white outline-none" />
                  <p className="font-mono text-[12px] text-sky-600 dark:text-sky-400">{dateAsUnix}</p>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 4: WORKSPACE BACKUP & APP */}
        {tab === 'workspace' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <section className="glass-surface rounded-2xl p-5 space-y-3">
              <h2 className="text-[15px] font-semibold text-slate-900 dark:text-white">
                Full Workspace Backup &amp; Restore
              </h2>
              <p className="text-[13px] text-slate-600 dark:text-slate-400">
                Export all your local chats, saved notes, snippets, custom connectors, and call history as one JSON file, or restore anytime.
              </p>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={exportBackup} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl glass-btn-primary text-[13px] font-medium cursor-pointer">
                  <Download className="w-4 h-4" />
                  <span>Export JSON Backup</span>
                </button>
                <label className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl glass-surface glass-surface-interactive text-[13px] font-medium text-slate-800 dark:text-slate-100 cursor-pointer">
                  <Upload className="w-4 h-4" />
                  <span>Restore Backup</span>
                  <input type="file" accept="application/json,.json" onChange={importBackup} className="hidden" />
                </label>
              </div>
              {backupStatus && <p className="text-[12.5px] text-emerald-600 dark:text-emerald-400">{backupStatus}</p>}
            </section>

            <section className="glass-surface rounded-2xl p-5 space-y-3">
              <div className="flex items-center gap-2">
                <Smartphone className="w-4 h-4 text-sky-500" />
                <h2 className="text-[15px] font-semibold text-slate-900 dark:text-white">
                  Install Prism on Phone / Desktop
                </h2>
              </div>
              <p className="text-[13px] text-slate-600 dark:text-slate-400 leading-relaxed">
                Open your browser menu (Chrome/Edge: <strong>Install App</strong> · iPhone Safari: <strong>Share → Add to Home Screen</strong>) to launch Prism full-screen like a native app.
              </p>
              <div className="pt-2 border-t border-slate-900/6 dark:border-white/8 space-y-1.5 text-[12.5px] text-slate-700 dark:text-slate-300">
                <div className="flex justify-between"><span>Search chats</span><kbd className="font-mono text-[11px] px-1.5 py-0.5 rounded glass-active">Ctrl / ⌘ + K</kbd></div>
                <div className="flex justify-between"><span>Slash commands in chat</span><kbd className="font-mono text-[11px] px-1.5 py-0.5 rounded glass-active">/</kbd></div>
                <div className="flex justify-between"><span>New line in composer</span><kbd className="font-mono text-[11px] px-1.5 py-0.5 rounded glass-active">Shift + Enter</kbd></div>
                <div className="flex justify-between"><span>Close menus / modals</span><kbd className="font-mono text-[11px] px-1.5 py-0.5 rounded glass-active">Esc</kbd></div>
              </div>
              <div className="pt-2 flex items-center justify-between text-[12px] text-slate-500 dark:text-slate-400">
                <span>Local call history stored on this device only.</span>
                <button
                  type="button"
                  onClick={() => {
                    setRecentCalls([]);
                    saveRecentCalls([]);
                    setBackupStatus('Cleared local call log.');
                  }}
                  className="inline-flex items-center gap-1 text-rose-500 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>Clear Log</span>
                </button>
              </div>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
