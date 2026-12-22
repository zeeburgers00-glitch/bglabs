import { useEffect, useRef, useState, type ChangeEvent, type KeyboardEvent } from 'react';
import {
  AlertCircle,
  ArrowUp,
  Check,
  ChevronDown,
  Clapperboard,
  Code2,
  Copy,
  Download,
  FileText,
  Globe,
  ImagePlus,
  Mic,
  MicOff,
  Paperclip,
  PhoneCall,
  Plug,
  Plus,
  RotateCcw,
  Square,
  Volume2,
  Zap,
  X,
} from 'lucide-react';
import type {
  ActivePersona,
  ChatMediaItem,
  ChatMessage,
  ChatMode,
  ConnectorInfo,
  CustomConnector,
  ImageAttachment,
  RouterTask,
} from '../types.ts';
import { MarkdownRenderer } from './MarkdownRenderer.tsx';
import { TraceSteps } from './TraceSteps.tsx';

interface ChatViewProps {
  messages: ChatMessage[];
  streaming: boolean;
  mode: ChatMode;
  onModeChange: (mode: ChatMode) => void;
  routerTask: RouterTask;
  onRouterTaskChange: (task: RouterTask) => void;
  activePersona: ActivePersona | null;
  onClearPersona: () => void;
  connectors: ConnectorInfo[];
  customConnectors: CustomConnector[];
  enabledConnectorIds: string[];
  onToggleConnector: (id: string) => void;
  onAddCustomConnector: (name: string) => void;
  onOpenConnectors: () => void;
  onSend: (text: string, attachment: ImageAttachment | null) => void;
  onStop: () => void;
  onRetryWithGemini: (userText: string) => void;
  onRegenerate: (assistantIdx: number) => void;
  onSaveSnippet: (code: string, language: string) => void;
  onAppendMediaMessage: (query: string, items: ChatMediaItem[], summary: string) => void;
  onOpenVoiceCall: () => void;
  gmailConnected: boolean;
  onConnectGmail: () => Promise<boolean>;
  onOpenGmail: () => void;
  onOpenAgentSquad: () => void;
}

const SLASH_COMMANDS = [
  { cmd: '/call', label: 'Start Live AI Voice Call', action: 'call' as const, prompt: '' },
  { cmd: '/gmail', label: 'Open Gmail Workspace inbox', action: 'gmail' as const, prompt: '' },
  { cmd: '/browse', label: 'Search & read live web pages in background', action: 'insert' as const, prompt: 'Use your background browser to search and read the latest pages about: ' },
  { cmd: '/whatsapp', label: 'WhatsApp reply / Cloud API flow', action: 'insert' as const, prompt: 'Write a clean, friendly WhatsApp reply and optional Business Cloud API JSON template for: ' },
  { cmd: '/youtube', label: 'YouTube Short script & shot list', action: 'insert' as const, prompt: 'Write a high-retention 30-second YouTube Short script with hook, shot list, and voiceover about: ' },
  { cmd: '/seo', label: 'YouTube SEO titles, description & tags', action: 'insert' as const, prompt: 'Generate 5 high-CTR YouTube titles, SEO description, 20 tags, and chapters for: ' },
  { cmd: '/ebay', label: 'High-converting eBay listing', action: 'insert' as const, prompt: 'Create an SEO eBay listing (80-char title, specifics, description, pricing tips) for: ' },
  { cmd: '/upwork', label: 'Winning Upwork proposal', action: 'insert' as const, prompt: 'Write a sharp Upwork proposal under 180 words with a 3-step plan for this job: ' },
  { cmd: '/translate', label: 'Translate to Urdu / Roman Urdu / English', action: 'insert' as const, prompt: 'Translate naturally into Roman Urdu and English:\n' },
  { cmd: '/summarize', label: 'Concise bullet summary & actions', action: 'insert' as const, prompt: 'Summarize the key points and next action steps concisely:\n' },
  { cmd: '/email', label: 'Crisp outreach / reply email', action: 'insert' as const, prompt: 'Write a short, polite, high-reply email with 3 subject options for: ' },
  { cmd: '/code', label: 'Production-ready code', action: 'insert' as const, prompt: 'Write clean, typed, production-ready code with error handling for: ' },
  { cmd: '/fix', label: 'Root-cause debug & fix', action: 'insert' as const, prompt: 'Find the root cause and provide the minimal fix for this error/code:\n' },
  { cmd: '/script', label: 'Video or voiceover script', action: 'insert' as const, prompt: 'Write an engaging spoken video script with pacing cues about: ' },
];

const STARTER_PROMPTS = [
  {
    icon: Clapperboard,
    title: 'Video & Media Studio',
    subtitle: 'Find HD clips & write a 30s Short script',
    prompt: 'Use your tools to search for vertical portrait creator avatar clips and studio desk B-roll videos, then draft a 30-second YouTube Short script with shot list.',
  },
  {
    icon: Plug,
    title: 'Connect & Verify Services',
    subtitle: 'Check live YouTube, GitHub, Vercel & Pexels APIs',
    prompt: 'Check my real connector status and verify any configured APIs live. Then show me a clean publishing workflow with retries and error handling.',
  },
  {
    icon: Globe,
    title: 'Live Web Analysis',
    subtitle: 'Read any public link & extract key insights',
    prompt: 'Analyze a live eBay or Upwork opportunity: list the key signals to check before bidding or listing, and draft a high-converting proposal template.',
  },
  {
    icon: Code2,
    title: 'Multi-Model Architecture',
    subtitle: 'Combine all ready models on complex builds',
    prompt: 'Design a minimal server-side agent loop that emits structured step traces, validates tool outputs, and streams final markdown to a web UI.',
  },
];

export function ChatView({
  messages,
  streaming,
  mode,
  onModeChange,
  routerTask,
  onRouterTaskChange,
  activePersona,
  onClearPersona,
  connectors,
  customConnectors,
  enabledConnectorIds,
  onToggleConnector,
  onAddCustomConnector,
  onOpenConnectors,
  onSend,
  onStop,
  onRetryWithGemini,
  onRegenerate,
  onSaveSnippet,
  onAppendMediaMessage,
  onOpenVoiceCall,
  gmailConnected,
  onConnectGmail,
  onOpenGmail,
  onOpenAgentSquad,
}: ChatViewProps) {
  const [input, setInput] = useState('');
  const [attachment, setAttachment] = useState<ImageAttachment | null>(null);
  const [textFile, setTextFile] = useState<{ name: string; content: string; lines: number; kb: string } | null>(null);
  const [modeMenuOpen, setModeMenuOpen] = useState(false);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [voiceNote, setVoiceNote] = useState<string | null>(null);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);

  // Inline Pexels media search popover state
  const [mediaMenuOpen, setMediaMenuOpen] = useState(false);
  const [mediaType, setMediaType] = useState<'videos' | 'photos'>('videos');
  const [mediaOrientation, setMediaOrientation] = useState<'portrait' | 'landscape' | 'square'>('portrait');
  const [mediaQuery, setMediaQuery] = useState('');
  const [mediaSearching, setMediaSearching] = useState(false);
  const [mediaFeedback, setMediaFeedback] = useState<string | null>(null);

  const scrollEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textFileInputRef = useRef<HTMLInputElement>(null);
  const modeMenuRef = useRef<HTMLDivElement>(null);
  const mediaMenuRef = useRef<HTMLDivElement>(null);

  // Auto scroll during streaming
  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: streaming ? 'auto' : 'smooth' });
  }, [messages, streaming]);

  // Auto-grow textarea
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }, [input]);

  // Close menus on outside click
  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (modeMenuRef.current && !modeMenuRef.current.contains(e.target as Node)) {
        setModeMenuOpen(false);
      }
      if (mediaMenuRef.current && !mediaMenuRef.current.contains(e.target as Node)) {
        setMediaMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const handleSearchMedia = async () => {
    const q = mediaQuery.trim();
    if (!q) {
      setMediaFeedback('Enter a search term for avatar clips, B-roll, or photos.');
      return;
    }
    setMediaSearching(true);
    setMediaFeedback(null);
    try {
      const res = await fetch('/api/media/pexels', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: q,
          type: mediaType,
          orientation: mediaOrientation,
          perPage: 6,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        items?: ChatMediaItem[];
        message?: string;
      };
      if (!res.ok || !data.ok) {
        setMediaFeedback(
          data.message || 'Add PEXELS_API_KEY in Settings > Secrets to search HD clips and photos.',
        );
        return;
      }
      const items = Array.isArray(data.items) ? data.items : [];
      if (items.length === 0) {
        setMediaFeedback(data.message || `No ${mediaType} found for "${q}".`);
        return;
      }
      onAppendMediaMessage(q, items, data.message || `Found ${items.length} ${mediaType} for "${q}".`);
      setMediaQuery('');
      setMediaFeedback(null);
      setMediaMenuOpen(false);
    } catch {
      setMediaFeedback('Could not reach the media search endpoint.');
    } finally {
      setMediaSearching(false);
    }
  };


  const handleSubmit = () => {
    if (streaming) {
      onStop();
      return;
    }
    const baseText = input.trim();
    if (!baseText && !textFile) return;
    if (baseText === '/call') {
      setInput('');
      onOpenVoiceCall();
      return;
    }
    const composed = textFile
      ? `${baseText || `Analyze the attached file (${textFile.name}) thoroughly and highlight key insights, issues, and next steps.`}\n\n---\nAttached file: \`${textFile.name}\` (${textFile.lines} lines, ${textFile.kb} KB)\n\`\`\`\n${textFile.content.slice(0, 24000)}\n\`\`\``
      : baseText;
    onSend(composed, attachment);
    setInput('');
    setAttachment(null);
    setTextFile(null);
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    if (file.size > 4 * 1024 * 1024) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const base64 = result.includes(',') ? result.split(',')[1] : '';
      if (base64) {
        setAttachment({
          name: file.name,
          mimeType: file.type,
          data: base64,
          previewUrl: result,
        });
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleTextFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 400 * 1024) {
      setVoiceNote('Please attach text, code, or CSV files under 400 KB.');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      setTextFile({
        name: file.name,
        content,
        lines: content ? content.split(/\r?\n/).length : 0,
        kb: (file.size / 1024).toFixed(1),
      });
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const copyMessage = async (msg: ChatMessage) => {
    try {
      await navigator.clipboard.writeText(msg.content);
      setCopiedMsgId(msg.id);
      setTimeout(() => setCopiedMsgId(null), 1600);
    } catch {
      // ignore
    }
  };

  const toggleSpeak = (msg: ChatMessage) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (speakingMsgId === msg.id) {
      window.speechSynthesis.cancel();
      setSpeakingMsgId(null);
      return;
    }
    window.speechSynthesis.cancel();
    const plain = msg.content.replace(/```[\s\S]*?```/g, ' code block omitted ').replace(/[#*_`>~]/g, '');
    const utter = new SpeechSynthesisUtterance(plain.slice(0, 4000));
    utter.rate = 1.02;
    utter.onend = () => setSpeakingMsgId(null);
    utter.onerror = () => setSpeakingMsgId(null);
    setSpeakingMsgId(msg.id);
    window.speechSynthesis.speak(utter);
  };

  const downloadMessageMarkdown = (msg: ChatMessage) => {
    const blob = new Blob([msg.content], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `prism-response-${msg.id.slice(-6)}.md`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const toggleVoiceInput = () => {
    setVoiceNote(null);
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        continuous: boolean;
        onresult: ((e: { results: ArrayLike<{ 0: { transcript: string } }> }) => void) | null;
        onerror: (() => void) | null;
        onend: (() => void) | null;
        start: () => void;
        stop: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        continuous: boolean;
        onresult: ((e: { results: ArrayLike<{ 0: { transcript: string } }> }) => void) | null;
        onerror: (() => void) | null;
        onend: (() => void) | null;
        start: () => void;
        stop: () => void;
      };
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      setVoiceNote('Voice dictation is not supported in this browser. Try Chrome, Edge, or Safari.');
      return;
    }
    try {
      const rec = new SpeechRec();
      rec.lang = 'en-US';
      rec.interimResults = false;
      rec.continuous = false;
      rec.onresult = (e) => {
        const lastIdx = e.results.length - 1;
        const transcript = lastIdx >= 0 ? e.results[lastIdx][0]?.transcript?.trim() : '';
        if (transcript) {
          setInput((prev) => (prev.trim() ? `${prev.trim()} ${transcript}` : transcript));
          textareaRef.current?.focus();
        }
      };
      rec.onerror = () => {
        setListening(false);
        setVoiceNote('Microphone access was blocked or unavailable.');
      };
      rec.onend = () => {
        setListening(false);
      };
      recognitionRef.current = rec;
      setListening(true);
      rec.start();
    } catch {
      setListening(false);
      setVoiceNote('Could not start voice dictation.');
    }
  };

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const findPreviousUserText = (idx: number): string => {
    for (let i = idx - 1; i >= 0; i--) {
      if (messages[i].role === 'user') return messages[i].content;
    }
    return '';
  };

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Scrollable Message Thread */}
      <div className="flex-1 overflow-y-auto prism-scroll px-4 sm:px-8 pt-4 pb-6">
        <div className="max-w-3xl mx-auto">
          {messages.length === 0 ? (
            <div className="min-h-[54dvh] flex flex-col justify-center py-6 sm:py-10 animate-view-fade">
              <div className="max-w-2xl">
                <h1 className="text-[clamp(1.85rem,4vw,2.75rem)] font-semibold tracking-[-0.03em] text-slate-900 dark:text-white leading-[1.08] text-balance">
                  Your autonomous
                  <br />
                  Super Agent.
                </h1>
                <p className="mt-3.5 text-[14.5px] sm:text-[15.5px] leading-relaxed text-slate-600 dark:text-slate-400 max-w-[54ch]">
                  Multi-model Fusion across Gemini, Groq, OpenAI, xAI Grok &amp; more, persistent
                  memory, live Gmail, background web browser, real-time voice calls, and 683
                  specialist agents auto-activated on every prompt.
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={onOpenAgentSquad}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl glass-surface glass-surface-interactive text-[12px] font-mono text-slate-700 dark:text-slate-200 tracking-tight cursor-pointer"
                  >
                    <span>683 specialists · 10 tools · 28 connectors · 26 providers</span>
                    <span className="text-sky-600 dark:text-sky-400 font-sans font-medium">Browse →</span>
                  </button>
                </div>
              </div>

              <div className="mt-7 grid grid-cols-1 sm:grid-cols-2 gap-3">
                {STARTER_PROMPTS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.title}
                      type="button"
                      onClick={() => {
                        setInput(item.prompt);
                        textareaRef.current?.focus();
                      }}
                      className="group text-left p-4 rounded-2xl glass-surface glass-surface-interactive glass-card-lift cursor-pointer flex items-start gap-3"
                    >
                      <span className="w-9 h-9 rounded-xl glass-active flex items-center justify-center shrink-0 text-slate-700 dark:text-slate-200 group-hover:scale-105 transition-transform">
                        <Icon className="w-4 h-4" />
                      </span>
                      <span className="min-w-0 space-y-1">
                        <span className="block text-[13.5px] font-semibold text-slate-900 dark:text-white leading-snug">
                          {item.title}
                        </span>
                        <span className="block text-[12px] text-slate-500 dark:text-slate-400 leading-relaxed">
                          {item.subtitle}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="space-y-6 pb-4">
              {messages.map((msg, idx) => {
                const isLastStreaming = streaming && idx === messages.length - 1 && msg.role === 'assistant';

                if (msg.role === 'user') {
                  return (
                    <div key={msg.id} className="flex justify-end animate-message-rise">
                      <div className="max-w-[82%] rounded-2xl px-4 py-3 glass-surface text-[15px] leading-relaxed text-slate-900 dark:text-slate-100">
                        {msg.attachment?.previewUrl && (
                          <img
                            src={msg.attachment.previewUrl}
                            alt={msg.attachment.name}
                            referrerPolicy="no-referrer"
                            className="mb-2.5 max-h-52 rounded-xl object-cover border border-white/10"
                          />
                        )}
                        <div className="whitespace-pre-wrap break-words">{msg.content}</div>
                      </div>
                    </div>
                  );
                }

                return (
                  <article key={msg.id} className="animate-message-rise">
                    {/* Execution & Reasoning Traces */}
                    {(msg.traces?.length || msg.thoughtText) && (
                      <TraceSteps traces={msg.traces ?? []} thoughtText={msg.thoughtText} />
                    )}

                    {/* Assistant Response */}
                    {msg.content && (
                      <div className="text-slate-800 dark:text-slate-200">
                        <MarkdownRenderer content={msg.content} onSaveSnippet={onSaveSnippet} />
                        {isLastStreaming && <span className="animate-stream-cursor" aria-hidden="true" />}
                      </div>
                    )}

                    {/* Inline Media Grid (HD Video Clips & Photos) */}
                    {msg.mediaItems && msg.mediaItems.length > 0 && (
                      <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {msg.mediaItems.map((item) => (
                          <figure
                            key={item.id}
                            className="glass-surface rounded-2xl overflow-hidden flex flex-col"
                          >
                            <div className="relative bg-black/40 aspect-video overflow-hidden">
                              {item.kind === 'video' ? (
                                <video
                                  controls
                                  playsInline
                                  preload="metadata"
                                  poster={item.previewUrl || undefined}
                                  src={item.url}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <img
                                  src={item.url}
                                  alt={item.title}
                                  loading="lazy"
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover"
                                />
                              )}
                            </div>
                            <figcaption className="px-3 py-2 flex items-center justify-between gap-2 text-[12px]">
                              <div className="min-w-0">
                                <div className="truncate font-medium text-slate-800 dark:text-slate-100">
                                  {item.title}
                                </div>
                                <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums truncate">
                                  {item.kind === 'video'
                                    ? `${item.durationSec ?? 0}s${item.width && item.height ? ` · ${item.width}x${item.height}` : ''}`
                                    : `${item.width && item.height ? `${item.width}x${item.height}` : 'HD photo'}`}
                                  {item.author ? ` · ${item.author}` : ''}
                                </div>
                              </div>
                              <a
                                href={item.downloadUrl || item.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label={`Open ${item.title}`}
                                title="Open / Download"
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg glass-surface glass-surface-interactive text-slate-700 dark:text-slate-200 shrink-0 whitespace-nowrap"
                              >
                                <Download className="w-3 h-3" />
                                <span>Open</span>
                              </a>
                            </figcaption>
                          </figure>
                        ))}
                      </div>
                    )}

                    {/* Inline Claude-style Connector Suggestion Cards */}
                    {((msg.suggestedConnectorIds && msg.suggestedConnectorIds.length > 0) ||
                      msg.suggestedCustomConnector) && (
                      <div className="mt-3 space-y-2">
                        {(msg.suggestedConnectorIds ?? []).map((cid) => {
                          const builtin = connectors.find((c) => c.id === cid);
                          const custom = customConnectors.find((c) => c.id === cid);
                          const info = builtin ?? custom;
                          if (!info) return null;
                          const isGmail = cid === 'gmail';
                          const isConnected = isGmail
                            ? gmailConnected
                            : builtin
                              ? enabledConnectorIds.includes(builtin.id)
                              : Boolean(custom?.enabled);
                          const configured = isGmail ? gmailConnected : builtin ? builtin.configured : false;
                          const envNote = isGmail
                            ? gmailConnected
                              ? 'Live inbox connected'
                              : 'One-click Google Sign-In'
                            : info.envKeys.length > 0
                              ? configured
                                ? 'Server key ready'
                                : `Needs key: ${info.envKeys.join(', ')}`
                              : 'Custom connector';

                          return (
                            <div
                              key={cid}
                              className="glass-surface rounded-2xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                            >
                              <div className="flex items-start gap-3 min-w-0">
                                <div className="w-9 h-9 rounded-xl glass-active flex items-center justify-center shrink-0">
                                  <Plug className="w-4 h-4 text-slate-800 dark:text-slate-100" />
                                </div>
                                <div className="min-w-0">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="text-[13.5px] font-semibold text-slate-900 dark:text-white">
                                      {info.name}
                                    </span>
                                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                                      {info.category}
                                    </span>
                                    <span
                                      className={`text-[11px] font-medium ${
                                        configured
                                          ? 'text-emerald-600 dark:text-emerald-400'
                                          : 'text-amber-600 dark:text-amber-400'
                                      }`}
                                    >
                                      {envNote}
                                    </span>
                                  </div>
                                  <p className="text-[12px] text-slate-600 dark:text-slate-400 line-clamp-1 mt-0.5">
                                    {info.description}
                                  </p>
                                </div>
                              </div>

                              <div className="flex items-center gap-2 shrink-0">
                                <button
                                  type="button"
                                  onClick={isGmail ? onOpenGmail : onOpenConnectors}
                                  className="px-2.5 py-1.5 rounded-lg text-[12px] text-slate-600 dark:text-slate-300 hover:bg-slate-900/6 dark:hover:bg-white/8 cursor-pointer"
                                >
                                  {isGmail ? 'Open Inbox' : 'Manage'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (isGmail) {
                                      if (gmailConnected) {
                                        onOpenGmail();
                                      } else {
                                        void onConnectGmail().catch(() => {
                                          setVoiceNote('Gmail sign-in was cancelled or blocked.');
                                        });
                                      }
                                    } else {
                                      onToggleConnector(cid);
                                    }
                                  }}
                                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-[12.5px] font-medium cursor-pointer transition-colors ${
                                    isConnected
                                      ? 'glass-surface text-emerald-600 dark:text-emerald-400'
                                      : 'glass-btn-primary'
                                  }`}
                                >
                                  {isConnected ? (
                                    <>
                                      <Check className="w-3.5 h-3.5" />
                                      <span>{isGmail ? 'Connected' : 'Connected'}</span>
                                    </>
                                  ) : (
                                    <>
                                      <Plug className="w-3.5 h-3.5" />
                                      <span>{isGmail ? 'Connect Gmail' : 'Connect'}</span>
                                    </>
                                  )}
                                </button>
                              </div>
                            </div>
                          );
                        })}

                        {msg.suggestedCustomConnector && (() => {
                          const exists = customConnectors.some(
                            (c) =>
                              c.name.toLowerCase() === msg.suggestedCustomConnector!.toLowerCase(),
                          );
                          return (
                            <div className="glass-surface rounded-2xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                              <div className="flex items-start gap-3 min-w-0">
                                <div className="w-9 h-9 rounded-xl glass-active flex items-center justify-center shrink-0">
                                  <Plug className="w-4 h-4 text-slate-800 dark:text-slate-100" />
                                </div>
                                <div className="min-w-0">
                                  <div className="text-[13.5px] font-semibold text-slate-900 dark:text-white">
                                    Connect {msg.suggestedCustomConnector}
                                  </div>
                                  <p className="text-[12px] text-slate-600 dark:text-slate-400 mt-0.5">
                                    Add {msg.suggestedCustomConnector} as a custom connector so Agent mode can reference it in workflows.
                                  </p>
                                </div>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                <button
                                  type="button"
                                  onClick={onOpenConnectors}
                                  className="px-2.5 py-1.5 rounded-lg text-[12px] text-slate-600 dark:text-slate-300 hover:bg-slate-900/6 dark:hover:bg-white/8 cursor-pointer"
                                >
                                  Open Connectors
                                </button>
                                <button
                                  type="button"
                                  disabled={exists}
                                  onClick={() => onAddCustomConnector(msg.suggestedCustomConnector!)}
                                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-[12.5px] font-medium cursor-pointer disabled:cursor-default ${
                                    exists
                                      ? 'glass-surface text-emerald-600 dark:text-emerald-400'
                                      : 'glass-btn-primary'
                                  }`}
                                >
                                  {exists ? (
                                    <>
                                      <Check className="w-3.5 h-3.5" />
                                      <span>Added</span>
                                    </>
                                  ) : (
                                    <>
                                      <Plus className="w-3.5 h-3.5" />
                                      <span>Add &amp; Connect</span>
                                    </>
                                  )}
                                </button>
                              </div>
                            </div>
                          );
                        })()}
                      </div>
                    )}

                    {/* Streaming placeholder before first token */}
                    {isLastStreaming && !msg.content && !msg.mediaItems?.length && !msg.error && (
                      <div className="flex items-center gap-2 py-1 text-[13px] text-slate-500 dark:text-slate-400">
                        <span>Streaming response</span>
                        <span className="animate-stream-cursor" aria-hidden="true" />
                      </div>
                    )}

                    {/* Real Error Banner with Retry */}
                    {msg.error && (
                      <div className="mt-2 p-3.5 rounded-xl border border-rose-500/25 bg-rose-500/8 text-[13.5px] text-rose-700 dark:text-rose-300 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-start gap-2.5 min-w-0">
                          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                          <span className="leading-relaxed break-words">{msg.error}</span>
                        </div>
                        {msg.retryWithGemini && (
                          <button
                            type="button"
                            onClick={() => onRetryWithGemini(findPreviousUserText(idx))}
                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-medium glass-surface glass-surface-interactive text-slate-900 dark:text-white whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Retry with Gemini</span>
                          </button>
                        )}
                      </div>
                    )}

                    {/* Quiet unboxed metadata row */}
                    {!isLastStreaming && (msg.content || msg.mediaItems?.length || msg.error) && (
                      <div className="mt-2.5 flex items-center justify-between gap-3 text-[12px] text-slate-500 dark:text-slate-400">
                        <div className="flex items-center flex-wrap gap-x-2 gap-y-1 font-mono text-[11.5px] tabular-nums">
                          <span>{msg.modelName || msg.modelId || 'Model'}</span>
                          {msg.durationMs ? (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{(msg.durationMs / 1000).toFixed(2)}s</span>
                            </>
                          ) : null}
                          {msg.estimatedTokens ? (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{msg.estimatedTokens.toLocaleString()} tok</span>
                            </>
                          ) : null}
                        </div>

                        {msg.content && (
                          <div className="flex items-center gap-0.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => toggleSpeak(msg)}
                              title={speakingMsgId === msg.id ? 'Stop reading' : 'Read aloud'}
                              aria-label={speakingMsgId === msg.id ? 'Stop reading aloud' : 'Read aloud'}
                              className={`flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-slate-900/5 dark:hover:bg-white/7 transition-colors cursor-pointer whitespace-nowrap ${
                                speakingMsgId === msg.id
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'hover:text-slate-900 dark:hover:text-white'
                              }`}
                            >
                              {speakingMsgId === msg.id ? (
                                <Square className="w-3 h-3 fill-current" />
                              ) : (
                                <Volume2 className="w-3.5 h-3.5" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => downloadMessageMarkdown(msg)}
                              title="Save response as Markdown"
                              aria-label="Download response as Markdown"
                              className="flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-slate-900/5 dark:hover:bg-white/7 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer whitespace-nowrap"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onRegenerate(idx)}
                              disabled={streaming}
                              title="Regenerate with fresh Fusion run"
                              aria-label="Regenerate response"
                              className="flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-slate-900/5 dark:hover:bg-white/7 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => copyMessage(msg)}
                              className="flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-slate-900/5 dark:hover:bg-white/7 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer whitespace-nowrap"
                            >
                              {copiedMsgId === msg.id ? (
                                <Check className="w-3.5 h-3.5 text-emerald-500" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                              <span>{copiedMsgId === msg.id ? 'Copied' : 'Copy'}</span>
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
          <div ref={scrollEndRef} />
        </div>
      </div>

      {/* Floating Liquid Glass Composer */}
      <div className="px-3 sm:px-8 pt-1 safe-bottom shrink-0">
        <div className="max-w-3xl mx-auto">
          {voiceNote && (
            <div className="mb-1.5 px-3 py-1.5 rounded-xl glass-surface text-[12px] text-amber-700 dark:text-amber-300 flex items-center justify-between gap-2">
              <span>{voiceNote}</span>
              <button
                type="button"
                onClick={() => setVoiceNote(null)}
                aria-label="Dismiss voice note"
                className="cursor-pointer opacity-70 hover:opacity-100"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
          <div
            data-streaming={streaming ? 'true' : 'false'}
            data-listening={listening ? 'true' : 'false'}
            className="glass-composer rounded-2xl p-2.5 sm:p-3"
          >
            {activePersona && (
              <div className="mb-2 flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-slate-900/5 dark:bg-white/6 border border-slate-900/8 dark:border-white/8 text-[12px]">
                <span className="text-slate-700 dark:text-slate-200 truncate">
                  Active skill: <span className="font-semibold text-slate-900 dark:text-white">{activePersona.name}</span>
                </span>
                <button
                  type="button"
                  onClick={onClearPersona}
                  aria-label="Clear active skill"
                  className="text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {attachment && (
              <div className="mb-2.5 inline-flex items-center gap-2 px-2.5 py-1.5 rounded-xl glass-surface text-[12px] text-slate-700 dark:text-slate-200">
                <img
                  src={attachment.previewUrl}
                  alt={attachment.name}
                  referrerPolicy="no-referrer"
                  className="w-7 h-7 rounded-lg object-cover"
                />
                <span className="max-w-[180px] truncate">{attachment.name}</span>
                <button
                  type="button"
                  onClick={() => setAttachment(null)}
                  aria-label="Remove attachment"
                  className="text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {textFile && (
              <div className="mb-2.5 ml-1 inline-flex items-center gap-2 px-2.5 py-1.5 rounded-xl glass-surface text-[12px] text-slate-700 dark:text-slate-200">
                <FileText className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                <span className="max-w-[180px] truncate">{textFile.name}</span>
                <span className="font-mono text-[10.5px] text-slate-500 dark:text-slate-400">
                  {textFile.lines}L · {textFile.kb}KB
                </span>
                <button
                  type="button"
                  onClick={() => setTextFile(null)}
                  aria-label="Remove file attachment"
                  className="text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Slash Commands Popover */}
            {input.startsWith('/') && !input.includes(' ') && (() => {
              const matches = SLASH_COMMANDS.filter((c) =>
                c.cmd.startsWith(input.toLowerCase()),
              );
              if (matches.length === 0) return null;
              return (
                <div className="mb-2 max-h-52 overflow-y-auto prism-scroll rounded-xl glass-popover p-1.5 space-y-0.5 animate-popover-in">
                  {matches.map((item) => (
                    <button
                      key={item.cmd}
                      type="button"
                      onClick={() => {
                        if (item.action === 'call') {
                          setInput('');
                          onOpenVoiceCall();
                        } else if (item.action === 'gmail') {
                          setInput('');
                          onOpenGmail();
                        } else {
                          setInput(item.prompt);
                          textareaRef.current?.focus();
                        }
                      }}
                      className="w-full flex items-center justify-between gap-3 px-3 py-1.5 rounded-lg text-left hover:bg-slate-900/6 dark:hover:bg-white/8 cursor-pointer"
                    >
                      <span className="font-mono text-[12px] font-semibold text-emerald-600 dark:text-emerald-400 shrink-0">
                        {item.cmd}
                      </span>
                      <span className="text-[12px] text-slate-600 dark:text-slate-300 truncate">
                        {item.label}
                      </span>
                    </button>
                  ))}
                </div>
              );
            })()}

            <textarea
              ref={textareaRef}
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Message Prism — type / for commands, attach files, or tap Call..."
              className="w-full bg-transparent px-1.5 py-1 text-[15px] leading-relaxed text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 resize-none outline-none max-h-[180px] prism-scroll"
            />

            <div className="mt-2.5 pt-2 border-t border-slate-900/6 dark:border-white/7 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                {/* Mode Selector */}
                <div ref={modeMenuRef} className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      setModeMenuOpen((v) => !v);
                    }}
                    className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[12.5px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-900/6 dark:hover:bg-white/8 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <span>{mode === 'agent' ? 'Agent' : 'Chat'}</span>
                    <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                  </button>

                  {modeMenuOpen && (
                    <div className="absolute bottom-full left-0 mb-2 w-52 glass-popover rounded-xl p-1.5 z-30 animate-popover-in">
                      {[
                        {
                          id: 'agent' as ChatMode,
                          title: 'Agent',
                          desc: 'Structured reasoning & code artifacts',
                        },
                        {
                          id: 'chat' as ChatMode,
                          title: 'Chat',
                          desc: 'Direct concise conversation',
                        },
                      ].map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            onModeChange(opt.id);
                            setModeMenuOpen(false);
                          }}
                          className={`w-full text-left px-3 py-2 rounded-lg transition-colors cursor-pointer ${
                            mode === opt.id
                              ? 'glass-active text-slate-900 dark:text-white'
                              : 'hover:bg-slate-900/5 dark:hover:bg-white/6 text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          <div className="text-[13px] font-medium flex items-center justify-between">
                            <span>{opt.title}</span>
                            {mode === opt.id && <Check className="w-3.5 h-3.5" />}
                          </div>
                          <div className="text-[11.5px] text-slate-500 dark:text-slate-400 mt-0.5">
                            {opt.desc}
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Image attachment button */}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  title="Attach image for multimodal prompt"
                  aria-label="Attach image"
                  className="w-8 h-8 rounded-xl flex items-center justify-center text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-900/6 dark:hover:bg-white/8 transition-colors cursor-pointer shrink-0"
                >
                  <ImagePlus className="w-4 h-4" />
                </button>

                {/* Text / Code / CSV file attachment button */}
                <input
                  ref={textFileInputRef}
                  type="file"
                  accept=".txt,.md,.csv,.json,.js,.ts,.tsx,.jsx,.py,.html,.css,.log,.sql,.xml"
                  onChange={handleTextFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => textFileInputRef.current?.click()}
                  title="Attach text, code, or CSV file (max 400 KB)"
                  aria-label="Attach file"
                  className="w-8 h-8 rounded-xl flex items-center justify-center text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-900/6 dark:hover:bg-white/8 transition-colors cursor-pointer shrink-0"
                >
                  <Paperclip className="w-4 h-4" />
                </button>

                {/* Native Voice Dictation button */}
                <button
                  type="button"
                  onClick={toggleVoiceInput}
                  title={listening ? 'Stop voice dictation' : 'Voice dictation'}
                  aria-label={listening ? 'Stop voice dictation' : 'Start voice dictation'}
                  className={`w-8 h-8 rounded-xl flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                    listening
                      ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 animate-pulse'
                      : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-900/6 dark:hover:bg-white/8'
                  }`}
                >
                  {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                </button>

                {/* Live AI Voice Call trigger */}
                <button
                  type="button"
                  onClick={onOpenVoiceCall}
                  title="Start live AI voice call"
                  aria-label="Start live AI voice call"
                  className="w-8 h-8 rounded-xl flex items-center justify-center text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/15 transition-colors cursor-pointer shrink-0"
                >
                  <PhoneCall className="w-4 h-4" />
                </button>

                {/* Inline Pexels media search button & popover */}
                <div ref={mediaMenuRef} className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      setMediaMenuOpen((v) => !v);
                      setModeMenuOpen(false);
                    }}
                    title="Find HD avatar clips & photos"
                    aria-label="Find HD avatar clips and photos"
                    className={`w-8 h-8 rounded-xl flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                      mediaMenuOpen
                        ? 'glass-active text-slate-900 dark:text-white'
                        : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-900/6 dark:hover:bg-white/8'
                    }`}
                  >
                    <Clapperboard className="w-4 h-4" />
                  </button>

                  {mediaMenuOpen && (
                    <div className="absolute bottom-full left-0 mb-2 w-72 max-w-[85vw] glass-popover rounded-2xl p-3 z-30 animate-popover-in space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[12.5px] font-semibold text-slate-900 dark:text-white">
                          Media Search
                        </span>
                        <div className="flex items-center gap-1 p-0.5 rounded-lg glass-surface text-[11.5px]">
                          {(['videos', 'photos'] as const).map((t) => (
                            <button
                              key={t}
                              type="button"
                              onClick={() => setMediaType(t)}
                              className={`px-2 py-0.5 rounded-md capitalize cursor-pointer transition-colors ${
                                mediaType === t
                                  ? 'glass-active text-slate-900 dark:text-white font-medium'
                                  : 'text-slate-500 dark:text-slate-400'
                              }`}
                            >
                              {t}
                            </button>
                          ))}
                        </div>
                      </div>

                      <input
                        type="text"
                        value={mediaQuery}
                        onChange={(e) => setMediaQuery(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            void handleSearchMedia();
                          }
                        }}
                        placeholder={
                          mediaType === 'videos'
                            ? 'e.g. talking avatar studio, neon city'
                            : 'e.g. minimalist desk setup'
                        }
                        autoFocus
                        className="w-full px-3 py-1.5 rounded-xl text-[12.5px] glass-surface text-slate-900 dark:text-white placeholder:text-slate-400 outline-none"
                      />

                      <div className="flex items-center justify-between gap-2">
                        <select
                          aria-label="Media orientation"
                          value={mediaOrientation}
                          onChange={(e) =>
                            setMediaOrientation(
                              e.target.value as 'portrait' | 'landscape' | 'square',
                            )
                          }
                          className="px-2 py-1.5 rounded-lg text-[12px] glass-surface text-slate-700 dark:text-slate-200 outline-none cursor-pointer"
                        >
                          <option value="portrait" className="bg-white dark:bg-slate-900">
                            Portrait (9:16)
                          </option>
                          <option value="landscape" className="bg-white dark:bg-slate-900">
                            Landscape (16:9)
                          </option>
                          <option value="square" className="bg-white dark:bg-slate-900">
                            Square (1:1)
                          </option>
                        </select>

                        <button
                          type="button"
                          onClick={() => void handleSearchMedia()}
                          disabled={mediaSearching}
                          className="px-3 py-1.5 rounded-xl text-[12px] font-medium glass-btn-primary cursor-pointer whitespace-nowrap disabled:opacity-50"
                        >
                          {mediaSearching ? 'Searching...' : 'Find'}
                        </button>
                      </div>

                      {mediaFeedback && (
                        <p className="text-[11.5px] leading-snug text-amber-700 dark:text-amber-300">
                          {mediaFeedback}
                        </p>
                      )}
                    </div>
                  )}
                </div>

                {/* Task selector (phone + desktop) */}
                <select
                  aria-label="Brain routing mode"
                  value={routerTask}
                  onChange={(e) => onRouterTaskChange(e.target.value as RouterTask)}
                  className="ml-0.5 px-2 py-1 rounded-lg text-[11.5px] sm:text-[12px] font-medium glass-surface text-slate-700 dark:text-slate-200 outline-none cursor-pointer max-w-[138px] sm:max-w-none"
                >
                  <option value="fusion" className="bg-white dark:bg-slate-900">Fusion · All Models</option>
                  <option value="assistant" className="bg-white dark:bg-slate-900">Auto · Single</option>
                  <option value="coding" className="bg-white dark:bg-slate-900">Coding</option>
                  <option value="research" className="bg-white dark:bg-slate-900">Research</option>
                  <option value="quick" className="bg-white dark:bg-slate-900">Quick</option>
                </select>
              </div>

              <div className="flex items-center gap-2 min-w-0">
                <button
                  type="button"
                  onClick={() => onRouterTaskChange(routerTask === 'fusion' ? 'assistant' : 'fusion')}
                  title={routerTask === 'fusion' ? 'Multi-Model Fusion active (tap for single fast route)' : 'Tap to combine all ready AI models'}
                  className={`hidden sm:inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11.5px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    routerTask === 'fusion'
                      ? 'glass-active text-emerald-700 dark:text-emerald-400'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Zap className="w-3 h-3" />
                  <span>{routerTask === 'fusion' ? 'Fusion On' : 'Fusion'}</span>
                </button>

                {/* Send / Stop button */}
                <button
                  type="button"
                  onClick={handleSubmit}
                  disabled={!streaming && !input.trim() && !textFile}
                  aria-label={streaming ? 'Stop generating' : 'Send message'}
                  className="w-9 h-9 rounded-xl glass-btn-primary flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                >
                  {streaming ? (
                    <Square className="w-3.5 h-3.5 fill-current" />
                  ) : (
                    <ArrowUp className="w-4 h-4 stroke-[2.2]" />
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
