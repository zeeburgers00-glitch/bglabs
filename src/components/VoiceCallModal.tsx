import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Gauge,
  MessageSquarePlus,
  Mic,
  MicOff,
  PhoneOff,
  Send,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import type { ActiveConnectorPayload, RouterTask } from '../types.ts';
import { streamChatRequest } from '../utils/stream.ts';

interface VoiceCallModalProps {
  open: boolean;
  onClose: () => void;
  activeConnectors: ActiveConnectorPayload[];
  onSaveTranscript: (entries: Array<{ role: 'user' | 'assistant'; content: string }>) => void;
}

type CallState = 'idle' | 'listening' | 'thinking' | 'speaking' | 'muted' | 'error';

interface TranscriptEntry {
  id: string;
  role: 'user' | 'assistant';
  content: string;
}

interface SpeechRecInstance {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: { results: ArrayLike<{ 0: { transcript: string }; isFinal?: boolean }> }) => void) | null;
  onerror: ((e: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

const LANG_OPTIONS = [
  { code: 'en-US', label: 'English' },
  { code: 'ur-PK', label: 'Urdu' },
  { code: 'hi-IN', label: 'Hindi' },
  { code: 'ar-SA', label: 'Arabic' },
];

const SPEED_PRESETS = [0.75, 1.0, 1.25, 1.5, 1.75, 2.0];
const VOICE_RATE_KEY = 'prism.voiceRate.v1';

function loadVoiceRate(): number {
  try {
    const raw = localStorage.getItem(VOICE_RATE_KEY);
    const num = raw ? Number(raw) : 1.0;
    if (Number.isFinite(num) && num >= 0.5 && num <= 2.0) return num;
  } catch {
    // ignore storage errors
  }
  return 1.0;
}

function stripMarkdownForSpeech(text: string): string {
  return text
    .replace(/```[\s\S]*?```/g, ' Code snippet omitted. ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[#*_>~|]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 1400);
}

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function VoiceCallModal({
  open,
  onClose,
  activeConnectors,
  onSaveTranscript,
}: VoiceCallModalProps) {
  const [callState, setCallState] = useState<CallState>('idle');
  const [muted, setMuted] = useState(false);
  const [speakerOn, setSpeakerOn] = useState(true);
  const [lang, setLang] = useState('en-US');
  const [useFusion, setUseFusion] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [interimText, setInterimText] = useState('');
  const [typedInput, setTypedInput] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [speechSupported, setSpeechSupported] = useState(true);
  const [speechRate, setSpeechRate] = useState<number>(() => loadVoiceRate());
  const [micMeterActive, setMicMeterActive] = useState(false);
  const [transcript, setTranscript] = useState<TranscriptEntry[]>([]);

  const activeRef = useRef(false);
  const mutedRef = useRef(false);
  const speakerRef = useRef(true);
  const langRef = useRef('en-US');
  const fusionRef = useRef(false);
  const speechRateRef = useRef<number>(speechRate);
  const callStateRef = useRef<CallState>('idle');
  const speakPulseRef = useRef(0);
  const busyRef = useRef(false);
  const transcriptRef = useRef<TranscriptEntry[]>([]);
  const recRef = useRef<SpeechRecInstance | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const transcriptEndRef = useRef<HTMLDivElement>(null);

  // Real-time Web Audio waveform refs
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);

  mutedRef.current = muted;
  speakerRef.current = speakerOn;
  langRef.current = lang;
  fusionRef.current = useFusion;
  speechRateRef.current = speechRate;
  callStateRef.current = callState;
  transcriptRef.current = transcript;

  useEffect(() => {
    try {
      localStorage.setItem(VOICE_RATE_KEY, String(speechRate));
    } catch {
      // ignore
    }
  }, [speechRate]);

  const stopMicMeter = useCallback(() => {
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((track) => track.stop());
      micStreamRef.current = null;
    }
    analyserRef.current = null;
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    setMicMeterActive(false);
  }, []);

  const startMicMeter = useCallback(async () => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) return;
    if (micStreamRef.current) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!activeRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      const win = window as unknown as {
        AudioContext?: typeof AudioContext;
        webkitAudioContext?: typeof AudioContext;
      };
      const AudioCtx = win.AudioContext || win.webkitAudioContext;
      if (!AudioCtx) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      const ctx = new AudioCtx();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 128;
      analyser.smoothingTimeConstant = 0.82;
      source.connect(analyser);
      micStreamRef.current = stream;
      audioCtxRef.current = ctx;
      analyserRef.current = analyser;
      setMicMeterActive(true);
    } catch {
      // Graceful fallback when mic permission is denied or unavailable
      setMicMeterActive(false);
    }
  }, []);

  const stopAllAudio = useCallback(() => {
    try {
      recRef.current?.stop();
    } catch {
      // ignore
    }
    recRef.current = null;
    abortRef.current?.abort();
    abortRef.current = null;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    stopMicMeter();
  }, [stopMicMeter]);

  const getSpeechCtor = useCallback((): (new () => SpeechRecInstance) | null => {
    if (typeof window === 'undefined') return null;
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecInstance;
      webkitSpeechRecognition?: new () => SpeechRecInstance;
    };
    return win.SpeechRecognition || win.webkitSpeechRecognition || null;
  }, []);

  const startListeningRef = useRef<() => void>(() => {});
  const sendTurnRef = useRef<(text: string) => Promise<void>>(async () => {});

  const startListening = useCallback(() => {
    if (!activeRef.current || busyRef.current) return;
    if (mutedRef.current) {
      setCallState('muted');
      return;
    }
    const SpeechRec = getSpeechCtor();
    if (!SpeechRec) {
      setSpeechSupported(false);
      setNotice('Voice recognition requires Chrome, Edge, or Safari. You can still type below during the call.');
      setCallState('idle');
      return;
    }

    try {
      recRef.current?.stop();
    } catch {
      // ignore
    }

    try {
      const rec = new SpeechRec();
      rec.lang = langRef.current;
      rec.interimResults = true;
      rec.continuous = false;

      let finalCaptured = '';

      rec.onresult = (e) => {
        let interim = '';
        for (let i = 0; i < e.results.length; i++) {
          const res = e.results[i];
          const text = res[0]?.transcript ?? '';
          if (res.isFinal) {
            finalCaptured += ` ${text}`;
          } else {
            interim += ` ${text}`;
          }
        }
        setInterimText((finalCaptured + ' ' + interim).trim());
      };

      rec.onerror = (e) => {
        if (e?.error === 'no-speech' || e?.error === 'aborted') return;
        setNotice(
          e?.error === 'not-allowed'
            ? 'Microphone access blocked. Allow microphone permission or type below.'
            : `Mic issue: ${e?.error || 'unavailable'}`,
        );
        setCallState('error');
      };

      rec.onend = () => {
        const spoken = finalCaptured.trim();
        setInterimText('');
        if (!activeRef.current) return;
        if (spoken && !busyRef.current) {
          void sendTurnRef.current(spoken);
        } else if (!busyRef.current && !mutedRef.current) {
          setTimeout(() => {
            if (activeRef.current && !busyRef.current && !mutedRef.current) {
              startListeningRef.current();
            }
          }, 260);
        }
      };

      recRef.current = rec;
      setCallState('listening');
      rec.start();
    } catch {
      setNotice('Could not start microphone listener.');
      setCallState('error');
    }
  }, [getSpeechCtor]);

  startListeningRef.current = startListening;

  const speakText = useCallback((text: string, onComplete: () => void) => {
    if (!speakerRef.current || typeof window === 'undefined' || !('speechSynthesis' in window)) {
      onComplete();
      return;
    }
    const clean = stripMarkdownForSpeech(text);
    if (!clean) {
      onComplete();
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(clean);
    utter.lang = langRef.current;
    utter.rate = speechRateRef.current;
    utter.onboundary = () => {
      speakPulseRef.current = 1.0;
    };
    utter.onend = () => {
      speakPulseRef.current = 0;
      onComplete();
    };
    utter.onerror = () => {
      speakPulseRef.current = 0;
      onComplete();
    };
    setCallState('speaking');
    window.speechSynthesis.speak(utter);
  }, []);

  const handlePreviewVoiceSpeed = useCallback(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (callStateRef.current === 'speaking') return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(`Voice speed ${speechRateRef.current.toFixed(2)} times.`);
    utter.lang = langRef.current;
    utter.rate = speechRateRef.current;
    utter.onboundary = () => {
      speakPulseRef.current = 1.0;
    };
    utter.onend = () => {
      speakPulseRef.current = 0;
      if (activeRef.current && !busyRef.current) {
        setCallState(mutedRef.current ? 'muted' : 'listening');
      }
    };
    utter.onerror = () => {
      speakPulseRef.current = 0;
    };
    setCallState('speaking');
    window.speechSynthesis.speak(utter);
  }, []);

  const sendTurn = useCallback(
    async (userText: string) => {
      const clean = userText.trim();
      if (!clean || busyRef.current || !activeRef.current) return;

      busyRef.current = true;
      setNotice(null);
      try {
        recRef.current?.stop();
      } catch {
        // ignore
      }

      const userEntry: TranscriptEntry = {
        id: `u-${Date.now()}`,
        role: 'user',
        content: clean,
      };
      const assistantId = `a-${Date.now()}`;
      const historyForApi = [
        ...transcriptRef.current.map((t) => ({ role: t.role, content: t.content })),
        { role: 'user' as const, content: clean },
      ];

      setTranscript((prev) => [...prev, userEntry, { id: assistantId, role: 'assistant', content: '' }]);
      setCallState('thinking');

      const controller = new AbortController();
      abortRef.current = controller;
      let reply = '';
      let errMsg: string | null = null;

      try {
        const task: RouterTask = fusionRef.current ? 'fusion' : 'quick';
        await streamChatRequest(
          {
            providerId: 'auto',
            modelId: 'auto',
            mode: 'chat',
            task,
            systemPrompt:
              'You are on a live voice phone call with the user. Reply naturally, warmly, and concisely in 1 to 3 spoken sentences. Avoid markdown tables, asterisks, or long lists. Match the user language (English, Urdu, Roman Urdu, Hindi, or Arabic).',
            activeConnectors,
            messages: historyForApi.slice(-12),
            signal: controller.signal,
          },
          {
            onTrace: () => {},
            onThought: () => {},
            onDelta: (chunk) => {
              reply += chunk;
              setTranscript((prev) =>
                prev.map((item) =>
                  item.id === assistantId ? { ...item, content: reply } : item,
                ),
              );
            },
            onDone: () => {},
            onError: (e) => {
              errMsg = e.message;
            },
          },
        );
      } catch {
        if (!controller.signal.aborted) {
          errMsg = 'Connection interrupted during voice turn.';
        }
      }

      if (errMsg && !reply) {
        setNotice(errMsg);
        setTranscript((prev) =>
          prev.map((item) =>
            item.id === assistantId ? { ...item, content: `(Error: ${errMsg})` } : item,
          ),
        );
        busyRef.current = false;
        if (activeRef.current) setCallState('error');
        return;
      }

      if (!activeRef.current || controller.signal.aborted) {
        busyRef.current = false;
        return;
      }

      speakText(reply, () => {
        busyRef.current = false;
        if (activeRef.current && !mutedRef.current) {
          startListeningRef.current();
        } else if (activeRef.current && mutedRef.current) {
          setCallState('muted');
        }
      });
    },
    [activeConnectors, speakText],
  );

  sendTurnRef.current = sendTurn;

  // Start / stop call lifecycle with modal open prop
  useEffect(() => {
    if (!open) {
      activeRef.current = false;
      busyRef.current = false;
      stopAllAudio();
      return;
    }

    activeRef.current = true;
    busyRef.current = false;
    setMuted(false);
    setElapsedSec(0);
    setNotice(null);
    setInterimText('');
    setTranscript([]);

    const timer = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);

    const startTimeout = window.setTimeout(() => {
      void startMicMeter();
      startListeningRef.current();
    }, 320);

    return () => {
      activeRef.current = false;
      busyRef.current = false;
      window.clearInterval(timer);
      window.clearTimeout(startTimeout);
      stopAllAudio();
    };
  }, [open, startMicMeter, stopAllAudio]);

  // Real-time speech visualization waveform canvas loop
  useEffect(() => {
    if (!open) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const bars = 36;
    const smoothed = new Float32Array(bars);
    let freqData: Uint8Array<ArrayBuffer> | null = null;
    let phase = 0;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(200, Math.floor(rect.width));
      const h = Math.max(48, Math.floor(rect.height));
      if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
        canvas.width = w * dpr;
        canvas.height = h * dpr;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return { w, h };
    };

    const draw = () => {
      const { w, h } = resize();
      ctx.clearRect(0, 0, w, h);

      const state = callStateRef.current;
      const speedFactor = speechRateRef.current;
      phase += state === 'speaking' ? 0.14 * speedFactor : state === 'thinking' ? 0.09 : 0.055;
      speakPulseRef.current *= 0.88;

      const analyser = analyserRef.current;
      let hasLiveFreq = false;
      if (analyser && state === 'listening' && !mutedRef.current) {
        if (!freqData || freqData.length !== analyser.frequencyBinCount) {
          freqData = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
        }
        analyser.getByteFrequencyData(freqData);
        hasLiveFreq = true;
      }

      const centerY = h / 2;
      const maxBarH = h * 0.44;
      const gap = w / bars;
      const barW = Math.max(2.5, Math.min(6, gap * 0.56));

      const grad = ctx.createLinearGradient(0, 0, w, 0);
      if (state === 'listening') {
        grad.addColorStop(0, 'rgba(16, 185, 129, 0.82)');
        grad.addColorStop(0.5, 'rgba(34, 211, 238, 0.95)');
        grad.addColorStop(1, 'rgba(56, 189, 248, 0.82)');
      } else if (state === 'thinking') {
        grad.addColorStop(0, 'rgba(251, 191, 36, 0.78)');
        grad.addColorStop(0.5, 'rgba(56, 189, 248, 0.9)');
        grad.addColorStop(1, 'rgba(129, 140, 248, 0.82)');
      } else if (state === 'speaking') {
        grad.addColorStop(0, 'rgba(56, 189, 248, 0.92)');
        grad.addColorStop(0.5, 'rgba(129, 140, 248, 0.98)');
        grad.addColorStop(1, 'rgba(52, 211, 153, 0.88)');
      } else if (state === 'error') {
        grad.addColorStop(0, 'rgba(244, 63, 94, 0.7)');
        grad.addColorStop(1, 'rgba(251, 146, 60, 0.7)');
      } else {
        grad.addColorStop(0, 'rgba(148, 163, 184, 0.35)');
        grad.addColorStop(0.5, 'rgba(148, 163, 184, 0.55)');
        grad.addColorStop(1, 'rgba(148, 163, 184, 0.35)');
      }

      ctx.fillStyle = grad;

      const half = bars / 2;
      for (let i = 0; i < bars; i++) {
        // Symmetrical center weighting for refined optical symmetry
        const dist = Math.abs(i - (bars - 1) / 2) / half;
        const envelope = Math.max(0.18, Math.cos(dist * Math.PI * 0.48));

        let target = 0.08;
        if (hasLiveFreq && freqData) {
          const binIdx = Math.min(
            freqData.length - 1,
            Math.floor(Math.abs(i - half) * (freqData.length / half) * 0.72),
          );
          const norm = freqData[binIdx] / 255;
          // Blend live mic signal with gentle idle breathing floor
          target = Math.max(0.1, norm * 1.15 * envelope + 0.04 * Math.sin(phase + i * 0.4));
        } else if (state === 'listening') {
          target = (0.18 + 0.16 * Math.abs(Math.sin(phase * 1.4 + i * 0.42))) * envelope;
        } else if (state === 'thinking') {
          target = (0.14 + 0.38 * Math.pow(0.5 + 0.5 * Math.sin(phase * 1.6 - i * 0.36), 2)) * envelope;
        } else if (state === 'speaking') {
          const h1 = Math.sin(phase * 1.8 + i * 0.52);
          const h2 = Math.sin(phase * 2.9 - i * 0.27) * 0.6;
          const wordBoost = 0.68 + speakPulseRef.current * 0.48;
          target = Math.max(0.12, (0.28 + 0.46 * Math.abs(h1 + h2 * 0.5)) * wordBoost * envelope);
        } else if (state === 'muted') {
          target = 0.07;
        } else if (state === 'error') {
          target = (0.12 + 0.1 * Math.abs(Math.sin(phase * 2 + i))) * envelope;
        }

        smoothed[i] += (Math.min(1, target) - smoothed[i]) * 0.24;
        const barH = Math.max(4, smoothed[i] * maxBarH * 2);
        const x = i * gap + (gap - barW) / 2;
        const y = centerY - barH / 2;
        const radius = barW / 2;

        ctx.beginPath();
        ctx.roundRect(x, y, barW, barH, radius);
        ctx.fill();
      }

      rafRef.current = window.requestAnimationFrame(draw);
    };

    rafRef.current = window.requestAnimationFrame(draw);

    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [open]);

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [transcript, interimText]);

  const handleToggleMute = () => {
    const nextMuted = !muted;
    setMuted(nextMuted);
    mutedRef.current = nextMuted;
    if (nextMuted) {
      try {
        recRef.current?.stop();
      } catch {
        // ignore
      }
      if (!busyRef.current) setCallState('muted');
    } else if (!busyRef.current) {
      startListening();
    }
  };

  const handleToggleSpeaker = () => {
    const next = !speakerOn;
    setSpeakerOn(next);
    speakerRef.current = next;
    if (!next && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      if (callState === 'speaking') {
        busyRef.current = false;
        if (!mutedRef.current) startListening();
        else setCallState('muted');
      }
    }
  };

  const handleEndCall = () => {
    activeRef.current = false;
    busyRef.current = false;
    stopAllAudio();
    onClose();
  };

  const handleSaveAndClose = () => {
    const cleanEntries = transcript
      .filter((t) => t.content.trim() && !t.content.startsWith('(Error:'))
      .map((t) => ({ role: t.role, content: t.content }));
    if (cleanEntries.length > 0) {
      onSaveTranscript(cleanEntries);
    }
    handleEndCall();
  };

  const handleSendTyped = () => {
    const text = typedInput.trim();
    if (!text) return;
    setTypedInput('');
    void sendTurn(text);
  };

  if (!open) return null;

  const orbStateClasses =
    callState === 'listening'
      ? 'bg-gradient-to-br from-emerald-400/70 via-cyan-400/60 to-sky-500/70 shadow-[0_0_80px_-10px_rgba(16,185,129,0.55)] scale-105 animate-pulse'
      : callState === 'thinking'
        ? 'bg-gradient-to-br from-amber-300/70 via-sky-400/60 to-indigo-500/70 shadow-[0_0_80px_-10px_rgba(56,189,248,0.5)] animate-pulse'
        : callState === 'speaking'
          ? 'bg-gradient-to-br from-sky-300/80 via-indigo-400/70 to-emerald-400/70 shadow-[0_0_96px_-8px_rgba(99,102,241,0.58)] scale-110'
          : callState === 'muted'
            ? 'bg-gradient-to-br from-slate-500/50 via-slate-600/40 to-slate-700/50'
            : callState === 'error'
              ? 'bg-gradient-to-br from-rose-500/60 via-orange-400/50 to-rose-700/60'
              : 'bg-gradient-to-br from-slate-400/50 via-sky-400/40 to-indigo-500/50';

  const statusLabel =
    callState === 'listening'
      ? 'Listening...'
      : callState === 'thinking'
        ? 'Thinking...'
        : callState === 'speaking'
          ? 'Speaking...'
          : callState === 'muted'
            ? 'Microphone muted'
            : callState === 'error'
              ? 'Tap orb to retry mic'
              : 'Ready';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/75 backdrop-blur-2xl animate-view-fade"
      role="dialog"
      aria-modal="true"
      aria-label="Live AI Voice Call"
    >
      <div className="glass-panel w-full max-w-2xl h-[min(92dvh,720px)] rounded-3xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 flex items-center justify-between gap-3 border-b border-slate-900/8 dark:border-white/10 shrink-0">
          <div>
            <h2 className="font-display text-[16px] font-semibold text-slate-900 dark:text-white tracking-tight">
              BG AI Live Voice Call
            </h2>
            <p className="text-[12px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
              {formatDuration(elapsedSec)} · {useFusion ? 'Multi-Model Fusion' : 'Fast Voice Route'}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <select
              aria-label="Call language"
              value={lang}
              onChange={(e) => setLang(e.target.value)}
              className="px-2.5 py-1.5 rounded-xl text-[12px] glass-surface text-slate-800 dark:text-slate-200 outline-none cursor-pointer"
            >
              {LANG_OPTIONS.map((opt) => (
                <option key={opt.code} value={opt.code} className="bg-white dark:bg-slate-900">
                  {opt.label}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setUseFusion((v) => !v)}
              title="Toggle Multi-Model Fusion for deeper spoken answers"
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[12px] font-medium cursor-pointer transition-colors ${
                useFusion
                  ? 'glass-active text-emerald-600 dark:text-emerald-400'
                  : 'glass-surface text-slate-600 dark:text-slate-300'
              }`}
            >
              <Zap className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Fusion</span>
            </button>

            <button
              type="button"
              onClick={handleEndCall}
              aria-label="Close voice call"
              className="w-8 h-8 rounded-xl glass-surface glass-surface-interactive flex items-center justify-center text-slate-500 dark:text-slate-300 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Center Orb Stage + Live Speech Waveform & Speed Controls */}
        <div className="px-5 pt-5 pb-3 flex flex-col items-center justify-center shrink-0">
          <div className="flex items-center justify-center gap-4 sm:gap-6 w-full max-w-lg">
            <button
              type="button"
              onClick={() => {
                if (callState === 'speaking') {
                  window.speechSynthesis?.cancel();
                  busyRef.current = false;
                  startListening();
                } else if (callState === 'error' || callState === 'idle') {
                  setNotice(null);
                  void startMicMeter();
                  startListening();
                } else {
                  handleToggleMute();
                }
              }}
              aria-label="Voice orb control"
              className="relative w-20 h-20 sm:w-24 sm:h-24 rounded-full flex items-center justify-center cursor-pointer transition-transform duration-300 shrink-0"
            >
              <div className={`w-full h-full rounded-full transition-all duration-500 ${orbStateClasses}`} />
              <div className="absolute inset-2.5 rounded-full glass-panel flex items-center justify-center">
                {muted ? (
                  <MicOff className="w-6 h-6 text-slate-600 dark:text-slate-300" />
                ) : (
                  <Mic className="w-6 h-6 text-slate-900 dark:text-white" />
                )}
              </div>
            </button>

            <div className="flex-1 min-w-0 glass-surface rounded-2xl px-3 py-2 flex flex-col gap-1">
              <div className="flex items-center justify-between text-[11px] font-mono text-slate-500 dark:text-slate-400">
                <span>{statusLabel}</span>
                <span className={micMeterActive && callState === 'listening' ? 'text-emerald-500' : ''}>
                  {callState === 'listening'
                    ? micMeterActive
                      ? 'LIVE MIC'
                      : 'MIC'
                    : callState === 'speaking'
                      ? `${speechRate.toFixed(2)}× TTS`
                      : callState === 'thinking'
                        ? 'ROUTING'
                        : 'IDLE'}
                </span>
              </div>
              <canvas
                ref={canvasRef}
                aria-label="Live speech visualization waveform"
                className="w-full h-14 sm:h-16 block"
              />
            </div>
          </div>

          {/* Adjustable Speech Synthesis Voice Speed */}
          <div className="mt-3 w-full max-w-lg glass-surface rounded-2xl px-3.5 py-2.5 flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[12px] font-medium text-slate-700 dark:text-slate-200">
                <Gauge className="w-3.5 h-3.5 text-sky-500" />
                <span>Voice Speed</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-[12px] font-semibold text-slate-900 dark:text-white tabular-nums">
                  {speechRate.toFixed(2)}×
                </span>
                <button
                  type="button"
                  onClick={handlePreviewVoiceSpeed}
                  disabled={!speakerOn || callState === 'speaking'}
                  title="Preview current speech speed"
                  className="px-2 py-0.5 rounded-lg text-[11px] glass-surface glass-surface-interactive text-slate-700 dark:text-slate-200 cursor-pointer disabled:opacity-40"
                >
                  Test
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[10.5px] font-mono text-slate-400">0.5×</span>
              <input
                type="range"
                min={0.5}
                max={2.0}
                step={0.05}
                value={speechRate}
                aria-label="Speech synthesis voice speed"
                onChange={(e) => setSpeechRate(Number(e.target.value))}
                className="flex-1 accent-sky-500 cursor-pointer h-1.5"
              />
              <span className="text-[10.5px] font-mono text-slate-400">2.0×</span>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-1.5">
              {SPEED_PRESETS.map((rate) => {
                const active = Math.abs(speechRate - rate) < 0.01;
                return (
                  <button
                    key={rate}
                    type="button"
                    onClick={() => setSpeechRate(rate)}
                    className={`px-2 py-0.5 rounded-lg font-mono text-[11px] transition-colors cursor-pointer ${
                      active
                        ? 'glass-active text-sky-600 dark:text-sky-400 font-semibold'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-900/5 dark:hover:bg-white/6'
                    }`}
                  >
                    {rate === 1 ? '1.0×' : `${rate}×`}
                  </button>
                );
              })}
            </div>
          </div>

          {interimText && (
            <p className="mt-2 text-[13px] text-slate-600 dark:text-slate-300 text-center max-w-md line-clamp-2">
              “{interimText}”
            </p>
          )}
          {notice && (
            <p className="mt-2 px-3 py-1.5 rounded-xl bg-amber-500/12 border border-amber-500/25 text-[12px] text-amber-700 dark:text-amber-300 text-center max-w-md">
              {notice}
            </p>
          )}
        </div>

        {/* Live Transcript */}
        <div className="flex-1 min-h-0 overflow-y-auto prism-scroll px-5 py-2 space-y-2.5">
          {transcript.length === 0 ? (
            <div className="text-center text-[13px] text-slate-500 dark:text-slate-400 py-6">
              {speechSupported
                ? 'Speak naturally — BG AI listens, answers aloud, and continues the conversation.'
                : 'Type below to chat with voice playback.'}
            </div>
          ) : (
            transcript.map((item) => (
              <div
                key={item.id}
                className={`flex ${item.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-[13.5px] leading-relaxed ${
                    item.role === 'user'
                      ? 'glass-active text-slate-900 dark:text-white'
                      : 'glass-surface text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {item.content || '…'}
                </div>
              </div>
            ))
          )}
          <div ref={transcriptEndRef} />
        </div>

        {/* Fallback text input + Call Controls */}
        <div className="p-4 border-t border-slate-900/8 dark:border-white/10 space-y-3 shrink-0">
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={typedInput}
              onChange={(e) => setTypedInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleSendTyped();
                }
              }}
              placeholder="Or type a message during the call..."
              className="flex-1 px-3.5 py-2 rounded-xl text-[13.5px] glass-surface text-slate-900 dark:text-white placeholder:text-slate-400 outline-none"
            />
            <button
              type="button"
              onClick={handleSendTyped}
              disabled={!typedInput.trim()}
              aria-label="Send spoken turn"
              className="w-9 h-9 rounded-xl glass-btn-primary flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-40"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={handleToggleMute}
              title={muted ? 'Unmute microphone' : 'Mute microphone'}
              aria-label={muted ? 'Unmute microphone' : 'Mute microphone'}
              className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-colors cursor-pointer ${
                muted
                  ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/30'
                  : 'glass-surface glass-surface-interactive text-slate-800 dark:text-slate-100'
              }`}
            >
              {muted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
            </button>

            <button
              type="button"
              onClick={handleToggleSpeaker}
              title={speakerOn ? 'Mute speaker' : 'Enable speaker'}
              aria-label={speakerOn ? 'Mute speaker' : 'Enable speaker'}
              className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-colors cursor-pointer ${
                !speakerOn
                  ? 'bg-slate-500/20 text-slate-500 dark:text-slate-400'
                  : 'glass-surface glass-surface-interactive text-slate-800 dark:text-slate-100'
              }`}
            >
              {speakerOn ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
            </button>

            {transcript.length > 0 && (
              <button
                type="button"
                onClick={handleSaveAndClose}
                title="Save call transcript to chat"
                className="h-12 px-4 rounded-2xl glass-surface glass-surface-interactive flex items-center gap-2 text-[13px] font-medium text-slate-800 dark:text-slate-100 cursor-pointer"
              >
                <MessageSquarePlus className="w-4 h-4" />
                <span>Save Chat</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleEndCall}
              title="End call"
              aria-label="End call"
              className="w-14 h-12 rounded-2xl bg-rose-500 hover:bg-rose-600 text-white flex items-center justify-center shadow-lg shadow-rose-500/25 transition-colors cursor-pointer"
            >
              <PhoneOff className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
