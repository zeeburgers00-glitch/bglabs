import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Activity,
  AppWindow,
  Check,
  Clipboard,
  Copy,
  Download,
  ExternalLink,
  Gauge,
  Laptop,
  Loader2,
  MapPin,
  MessageCircle,
  Mic,
  MicOff,
  Monitor,
  MonitorOff,
  Navigation,
  Play,
  QrCode,
  RefreshCw,
  Send,
  ShieldCheck,
  SkipBack,
  SkipForward,
  Sparkles,
  Volume2,
  VolumeX,
  Volume1,
  Bell,
  Zap,
  FolderOpen,
  Lock,
  Moon,
  Trash2,
  Camera,
  Minimize2,
  Maximize2,
  X,
} from 'lucide-react';
import { EMOTION_LIST, EmotionOrb, type CompanionEmotion } from './EmotionOrb.tsx';
import { DesktopProLab } from './DesktopProLab.tsx';
import { usePWAInstall } from '../hooks/usePWAInstall.ts';
import {
  detectCompanionEmotion,
  detectDesktopActionIntent,
} from '../utils/desktopActions.ts';

interface DesktopMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  emotion: CompanionEmotion;
  actionNote?: string;
  usedLiveScreen?: boolean;
  ts: number;
}

interface ActionLogItem {
  id: string;
  label: string;
  detail: string;
  ok: boolean;
  ts: number;
}

interface LocationFix {
  lat: number;
  lng: number;
  accuracy: number;
  speed: number | null;
  heading: number | null;
  ts: number;
  address?: string;
  city?: string;
  country?: string;
  source: 'browser' | 'windows';
}

interface OpenWindowItem {
  id: number;
  process: string;
  title: string;
}

interface ElectronBridgeApi {
  isElectron?: boolean;
  version?: string;
  getBridgeInfo?: () => Promise<{ url?: string; token?: string; running?: boolean }>;
  toggleAlwaysOnTop?: () => Promise<boolean>;
  restartBridge?: () => Promise<boolean>;
}

interface DesktopViewProps {
  defaultTab?: 'companion' | 'whatsapp' | 'location' | 'pc' | 'pro';
}

const DEFAULT_BRIDGE_URL = 'http://127.0.0.1:4789';
const LS_BRIDGE_URL_KEY = 'bg_ai_bridge_url_v1';
const LS_BRIDGE_TOKEN_KEY = 'bg_ai_bridge_token_v1';

const QUICK_APPS = [
  { id: 'notepad', label: 'Notepad' },
  { id: 'calc', label: 'Calculator' },
  { id: 'explorer', label: 'Files' },
  { id: 'vscode', label: 'VS Code' },
  { id: 'chrome', label: 'Chrome' },
  { id: 'edge', label: 'Edge' },
  { id: 'whatsapp', label: 'WhatsApp' },
  { id: 'terminal', label: 'Terminal' },
  { id: 'cmd', label: 'CMD' },
  { id: 'powershell', label: 'PowerShell' },
  { id: 'taskmgr', label: 'Task Mgr' },
  { id: 'control', label: 'Control Panel' },
  { id: 'settings', label: 'Settings' },
  { id: 'snipping', label: 'Snipping' },
  { id: 'mspaint', label: 'Paint' },
  { id: 'camera', label: 'Camera' },
  { id: 'spotify', label: 'Spotify' },
  { id: 'discord', label: 'Discord' },
  { id: 'telegram', label: 'Telegram' },
  { id: 'word', label: 'Word' },
  { id: 'excel', label: 'Excel' },
  { id: 'powerpoint', label: 'PowerPoint' },
  { id: 'store', label: 'Store' },
  { id: 'network', label: 'Wi-Fi' },
  { id: 'sound', label: 'Sound' },
];

const QUICK_FOLDERS = [
  { id: 'desktop', label: 'Desktop' },
  { id: 'downloads', label: 'Downloads' },
  { id: 'documents', label: 'Documents' },
  { id: 'pictures', label: 'Pictures' },
  { id: 'videos', label: 'Videos' },
  { id: 'music', label: 'Music' },
  { id: 'home', label: 'Home' },
  { id: 'temp', label: 'Temp' },
];

const QUICK_COMMAND_CHIPS = [
  'Open Notepad',
  'PC status batao',
  'Disk space check',
  'Top processes',
  'YouTube par lo-fi chalao',
  'Meri location batao',
  'Downloads kholo',
  'WhatsApp QR',
];

function loadSavedBridge(key: string, fallback: string): string {
  try {
    return window.localStorage.getItem(key) || fallback;
  } catch {
    return fallback;
  }
}

export function DesktopView({ defaultTab = 'companion' }: DesktopViewProps) {
  const [tab, setTab] = useState<'companion' | 'whatsapp' | 'location' | 'pc' | 'pro'>(defaultTab);
  useEffect(() => {
    setTab(defaultTab);
  }, [defaultTab]);
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIosTip, setShowIosTip] = useState(false);

  // Expressive Companion & Conversation state
  const [emotion, setEmotion] = useState<CompanionEmotion>('neutral');
  const [autoEmotion, setAutoEmotion] = useState(true);
  const [messages, setMessages] = useState<DesktopMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'BG AI Desktop ready. Turn on Live Screen for continuous sight without screenshots, talk by voice or text, generate a WhatsApp QR, track live GPS, or connect the local PC bridge to launch apps and control media.',
      emotion: 'happy',
      ts: Date.now(),
    },
  ]);
  const [actionLog, setActionLog] = useState<ActionLogItem[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [voiceReplyOn, setVoiceReplyOn] = useState(true);
  const [speechRate, setSpeechRate] = useState(1.05);
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);
  const msgEndRef = useRef<HTMLDivElement>(null);

  // Continuous Live Screen Video Stream (no repeated screenshot saving)
  const videoRef = useRef<HTMLVideoElement>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const [screenActive, setScreenActive] = useState(false);
  const [screenLabel, setScreenLabel] = useState('');
  const [screenError, setScreenError] = useState<string | null>(null);
  const [autoWatch, setAutoWatch] = useState(false);

  // WhatsApp Real QR Generator state
  const [qrMode, setQrMode] = useState<'pairing' | 'web'>('pairing');
  const [waPhone, setWaPhone] = useState('');
  const [waMessage, setWaMessage] = useState('Assalam o Alaikum! Connected via BG AI Desktop.');
  const [qrUrl, setQrUrl] = useState('');
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [qrLoading, setQrLoading] = useState(false);
  const [qrError, setQrError] = useState<string | null>(null);
  const [qrCopied, setQrCopied] = useState(false);

  // Live Location Tracker state
  const [tracking, setTracking] = useState(false);
  const watchIdRef = useRef<number | null>(null);
  const [currentFix, setCurrentFix] = useState<LocationFix | null>(null);
  const [locationHistory, setLocationHistory] = useState<LocationFix[]>([]);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [locLoading, setLocLoading] = useState(false);
  const [locCopied, setLocCopied] = useState(false);

  // Local PC Bridge state (persisted in localStorage & auto-paired in Electron)
  const [bridgeUrl, setBridgeUrl] = useState(() => loadSavedBridge(LS_BRIDGE_URL_KEY, DEFAULT_BRIDGE_URL));
  const [bridgeToken, setBridgeToken] = useState(() => loadSavedBridge(LS_BRIDGE_TOKEN_KEY, ''));
  const [bridgeStatus, setBridgeStatus] = useState<'idle' | 'connected' | 'error'>('idle');
  const [bridgeInfo, setBridgeInfo] = useState<Record<string, unknown> | null>(null);
  const [bridgeError, setBridgeError] = useState<string | null>(null);
  const [bridgeBusy, setBridgeBusy] = useState(false);
  const [windowsList, setWindowsList] = useState<OpenWindowItem[]>([]);
  const [clipText, setClipText] = useState('');
  const [notifyMsg, setNotifyMsg] = useState('Break time! Stay hydrated.');
  const [micLang, setMicLang] = useState<'en-US' | 'ur-PK' | 'hi-IN'>('en-US');
  const [electronPaired, setElectronPaired] = useState(false);
  const [pcShotPreview, setPcShotPreview] = useState<string | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(LS_BRIDGE_URL_KEY, bridgeUrl);
    } catch {
      // ignore storage quota errors
    }
  }, [bridgeUrl]);

  useEffect(() => {
    try {
      if (bridgeToken.trim()) window.localStorage.setItem(LS_BRIDGE_TOKEN_KEY, bridgeToken.trim());
    } catch {
      // ignore storage quota errors
    }
  }, [bridgeToken]);

  const appOrigin =
    typeof window !== 'undefined'
      ? window.location.origin
      : 'https://ais-pre-wv2wlh3fdmyubsae2ehol6-811893567769.asia-southeast1.run.app';

  const downloadUrl = (filename: string) =>
    `/api/desktop/files/${encodeURIComponent(filename)}?appUrl=${encodeURIComponent(appOrigin)}`;

  const logAction = useCallback((label: string, detail: string, ok: boolean) => {
    setActionLog((prev) => [
      { id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, label, detail, ok, ts: Date.now() },
      ...prev.slice(0, 24),
    ]);
  }, []);

  // Cleanup live media & GPS & speech on unmount
  useEffect(() => {
    return () => {
      screenStreamRef.current?.getTracks().forEach((t) => t.stop());
      if (watchIdRef.current !== null && 'geolocation' in navigator) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
      recognitionRef.current?.stop();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  useEffect(() => {
    msgEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, busy]);

  // Helper: call local PC bridge with crisp timeout so unresponsive PC never freezes AI chat
  const callBridge = useCallback(
    async (
      endpoint: string,
      method: 'GET' | 'POST' = 'GET',
      body?: Record<string, unknown>,
      tokenOverride?: string,
      urlOverride?: string,
    ): Promise<{ ok: boolean; data?: Record<string, unknown>; error?: string }> => {
      const token = (tokenOverride ?? bridgeToken).trim();
      let cleanUrl = (urlOverride ?? bridgeUrl).trim().replace(/\/+$/, '');
      try {
        const parsed = new URL(cleanUrl);
        if (parsed.hostname !== '127.0.0.1' && parsed.hostname !== 'localhost') {
          return { ok: false, error: 'Bridge URL must be 127.0.0.1 or localhost.' };
        }
        cleanUrl = parsed.origin;
      } catch {
        return { ok: false, error: 'Invalid local bridge URL.' };
      }
      if (!token) {
        return { ok: false, error: 'Start BG AI Desktop launcher and paste the session token first.' };
      }
      const timeoutMs = endpoint === '/location' || endpoint === '/screenshot' ? 7500 : 3500;
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), timeoutMs);
      try {
        const res = await fetch(`${cleanUrl}${endpoint}`, {
          method,
          headers: {
            Authorization: `Bearer ${token}`,
            ...(body ? { 'Content-Type': 'application/json' } : {}),
          },
          body: body ? JSON.stringify(body) : undefined,
          signal: controller.signal,
        });
        const data = (await res.json()) as Record<string, unknown>;
        if (!res.ok || data.ok === false) {
          return { ok: false, error: String(data.error || `HTTP ${res.status}`) };
        }
        setBridgeStatus('connected');
        setBridgeError(null);
        return { ok: true, data };
      } catch (err) {
        setBridgeStatus('error');
        const isAbort = err instanceof Error && err.name === 'AbortError';
        return {
          ok: false,
          error: isAbort
            ? `PC Bridge timed out (${Math.round(timeoutMs / 1000)}s). Make sure bg-ai-desktop-bridge.ps1 is running.`
            : 'Local PC bridge unreachable. Run Install-BG-AI-Desktop.bat or Start-BG-AI-Desktop.bat on your Windows PC.',
        };
      } finally {
        window.clearTimeout(timer);
      }
    },
    [bridgeToken, bridgeUrl],
  );

  // Zero-click auto-pair inside Electron Desktop OR auto-reconnect from saved localStorage token
  useEffect(() => {
    let cancelled = false;
    const autoConnect = async () => {
      const electronApi = (window as unknown as { bgDesktop?: ElectronBridgeApi }).bgDesktop;
      if (electronApi?.getBridgeInfo) {
        try {
          const info = await electronApi.getBridgeInfo();
          if (!cancelled && info?.token) {
            const url = info.url || DEFAULT_BRIDGE_URL;
            setBridgeUrl(url);
            setBridgeToken(info.token);
            setElectronPaired(true);
            const res = await callBridge('/sysinfo', 'GET', undefined, info.token, url);
            if (!cancelled && res.ok && res.data) {
              setBridgeInfo(res.data);
              logAction('Electron Auto-Paired', String(res.data.hostname || 'Windows PC'), true);
            }
            return;
          }
        } catch {
          // fall back to saved token
        }
      }
      const savedToken = loadSavedBridge(LS_BRIDGE_TOKEN_KEY, '').trim();
      const savedUrl = loadSavedBridge(LS_BRIDGE_URL_KEY, DEFAULT_BRIDGE_URL);
      if (savedToken && !cancelled) {
        const res = await callBridge('/sysinfo', 'GET', undefined, savedToken, savedUrl);
        if (!cancelled && res.ok && res.data) {
          setBridgeInfo(res.data);
          logAction('PC Bridge Reconnected', String(res.data.hostname || 'Windows PC'), true);
        }
      }
    };
    void autoConnect();
    return () => {
      cancelled = true;
    };
  }, [callBridge, logAction]);

  // Continuous Live Screen Share
  const stopLiveScreen = useCallback(() => {
    screenStreamRef.current?.getTracks().forEach((t) => t.stop());
    screenStreamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setScreenActive(false);
    setScreenLabel('');
    setAutoWatch(false);
  }, []);

  const startLiveScreen = async () => {
    setScreenError(null);
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getDisplayMedia !== 'function') {
      setScreenError('Live screen access requires desktop Chrome, Edge, or Firefox.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: { ideal: 15, max: 30 } },
        audio: false,
      });
      screenStreamRef.current = stream;
      const track = stream.getVideoTracks()[0];
      if (track) {
        setScreenLabel(track.label || 'Live desktop feed');
        track.onended = () => stopLiveScreen();
      }
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
      setScreenActive(true);
      if (autoEmotion) setEmotion('surprised');
      logAction('Live Screen Connected', track?.label || 'Continuous display feed active', true);
    } catch {
      setScreenError('Screen share permission was cancelled or unavailable.');
    }
  };

  // Sample current live frame directly in memory (no screenshot files saved!)
  const sampleLiveFrameInMemory = useCallback((): { mimeType: string; data: string } | null => {
    const video = videoRef.current;
    if (!video || !screenActive || video.videoWidth === 0 || video.videoHeight === 0) return null;
    const maxW = 1024;
    const scale = video.videoWidth > maxW ? maxW / video.videoWidth : 1;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.72);
    const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : '';
    return base64 ? { mimeType: 'image/jpeg', data: base64 } : null;
  }, [screenActive]);

  // Speak text aloud
  const speakText = useCallback(
    (text: string) => {
      if (!voiceReplyOn || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
      window.speechSynthesis.cancel();
      const plain = text
        .replace(/```[\s\S]*?```/g, ' code omitted ')
        .replace(/[#*_`>~]/g, '')
        .slice(0, 700);
      const utter = new SpeechSynthesisUtterance(plain);
      utter.rate = speechRate;
      utter.onstart = () => setSpeaking(true);
      utter.onend = () => setSpeaking(false);
      utter.onerror = () => setSpeaking(false);
      window.speechSynthesis.speak(utter);
    },
    [speechRate, voiceReplyOn],
  );

  // Reverse geocode lat/lng using server Nominatim endpoint
  const reverseGeocode = useCallback(async (lat: number, lng: number) => {
    try {
      const res = await fetch('/api/location/reverse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lat, lng }),
      });
      if (!res.ok) return null;
      return (await res.json()) as { ok?: boolean; displayName?: string; city?: string; country?: string };
    } catch {
      return null;
    }
  }, []);

  const applyLocationFix = useCallback(
    async (fix: LocationFix) => {
      setCurrentFix(fix);
      setLocationError(null);
      setLocationHistory((prev) => [fix, ...prev.slice(0, 9)]);
      const geo = await reverseGeocode(fix.lat, fix.lng);
      if (geo?.ok) {
        const enriched: LocationFix = {
          ...fix,
          address: geo.displayName,
          city: geo.city,
          country: geo.country,
        };
        setCurrentFix(enriched);
        setLocationHistory((prev) => [enriched, ...prev.slice(1, 10)]);
        return enriched;
      }
      return fix;
    },
    [reverseGeocode],
  );

  const getSingleLocation = useCallback(async (): Promise<LocationFix | null> => {
    setLocLoading(true);
    setLocationError(null);
    return new Promise((resolve) => {
      if ('geolocation' in navigator) {
        navigator.geolocation.getCurrentPosition(
          async (pos) => {
            const fix: LocationFix = {
              lat: pos.coords.latitude,
              lng: pos.coords.longitude,
              accuracy: Math.round(pos.coords.accuracy),
              speed: pos.coords.speed,
              heading: pos.coords.heading,
              ts: Date.now(),
              source: 'browser',
            };
            const enriched = await applyLocationFix(fix);
            setLocLoading(false);
            logAction('GPS Location Updated', `${enriched.city || `${fix.lat.toFixed(4)}, ${fix.lng.toFixed(4)}`}`, true);
            resolve(enriched);
          },
          async () => {
            // Try Windows PC bridge location fallback if connected
            if (bridgeToken.trim()) {
              const winLoc = await callBridge('/location', 'GET');
              if (winLoc.ok && typeof winLoc.data?.lat === 'number' && typeof winLoc.data?.lng === 'number') {
                const enriched = await applyLocationFix({
                  lat: winLoc.data.lat,
                  lng: winLoc.data.lng,
                  accuracy: Number(winLoc.data.accuracyM ?? 0),
                  speed: null,
                  heading: null,
                  ts: Date.now(),
                  source: 'windows',
                });
                setLocLoading(false);
                resolve(enriched);
                return;
              }
            }
            setLocationError('Location permission denied or unavailable. Enable location in browser or Windows Settings.');
            setLocLoading(false);
            resolve(null);
          },
          { enableHighAccuracy: true, timeout: 10000, maximumAge: 15000 },
        );
      } else {
        setLocationError('Geolocation is not supported in this browser.');
        setLocLoading(false);
        resolve(null);
      }
    });
  }, [applyLocationFix, bridgeToken, callBridge, logAction]);

  const toggleLiveTracking = () => {
    if (tracking) {
      if (watchIdRef.current !== null && 'geolocation' in navigator) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
      setTracking(false);
      return;
    }
    if (!('geolocation' in navigator)) {
      setLocationError('Geolocation is not supported in this browser.');
      return;
    }
    setLocationError(null);
    setTracking(true);
    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        void applyLocationFix({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: Math.round(pos.coords.accuracy),
          speed: pos.coords.speed,
          heading: pos.coords.heading,
          ts: Date.now(),
          source: 'browser',
        });
      },
      () => {
        setLocationError('Live GPS tracking was interrupted or blocked.');
        setTracking(false);
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 12000 },
    );
    logAction('Live GPS Started', 'Continuously watching device position', true);
  };

  // Real scannable WhatsApp QR generation
  const generateWhatsAppQr = useCallback(
    async (modeOverride?: 'pairing' | 'web') => {
      const targetMode = modeOverride ?? qrMode;
      setQrLoading(true);
      setQrError(null);
      const digits = waPhone.replace(/[^\d]/g, '');
      const targetUrl =
        targetMode === 'web'
          ? 'https://web.whatsapp.com'
          : digits
            ? `https://wa.me/${digits}?text=${encodeURIComponent(waMessage.trim() || 'Hello from BG AI Desktop')}`
            : `https://api.whatsapp.com/send?text=${encodeURIComponent(waMessage.trim() || 'Hello from BG AI Desktop')}`;
      try {
        const res = await fetch('/api/whatsapp/qr', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ value: targetUrl }),
        });
        const data = (await res.json()) as { ok?: boolean; dataUrl?: string; value?: string; error?: string };
        if (!res.ok || !data.ok || !data.dataUrl) {
          setQrError(data.error || 'Could not generate QR code.');
          return;
        }
        setQrDataUrl(data.dataUrl);
        setQrUrl(data.value || targetUrl);
        logAction('WhatsApp QR Generated', targetMode === 'web' ? 'WhatsApp Web quick link' : digits ? `wa.me/${digits}` : 'Share message QR', true);
      } catch {
        setQrError('Unable to reach QR generator service.');
      } finally {
        setQrLoading(false);
      }
    },
    [logAction, qrMode, waMessage, waPhone],
  );

  useEffect(() => {
    if (tab === 'whatsapp' && !qrDataUrl && !qrLoading) {
      void generateWhatsAppQr();
    }
  }, [tab, qrDataUrl, qrLoading, generateWhatsAppQr]);

  // Execute OS action first, then STREAM a sharp, grounded response live with automatic Gemini fallback!
  const handleSendCommand = useCallback(
    async (rawText: string, options?: { fromAutoWatch?: boolean }) => {
      const text = rawText.trim();
      if (!text || busy) return;

      const userEmotion = detectCompanionEmotion(text);
      if (autoEmotion) setEmotion(options?.fromAutoWatch ? 'focused' : 'thinking');

      if (!options?.fromAutoWatch) {
        setMessages((prev) => [
          ...prev,
          { id: `u-${Date.now()}`, role: 'user', text, emotion: userEmotion, ts: Date.now() },
        ]);
      }

      setBusy(true);
      let actionSummary = '';
      let actionBadge = '';
      let bridgeScreenshot: { mimeType: string; data: string } | null = null;

      if (!options?.fromAutoWatch) {
        const intent = detectDesktopActionIntent(text);
        if (intent) {
          if (intent.type === 'open_app') {
            const res = await callBridge('/open-app', 'POST', { app: intent.app });
            if (res.ok) {
              actionBadge = `Opened ${intent.label}`;
              actionSummary = `ACTION EXECUTED SUCCESSFULLY: Launched ${intent.label} on the user's Windows PC via local bridge.`;
              logAction(`Open ${intent.label}`, 'Launched via local PC bridge', true);
            } else {
              actionBadge = `Bridge needed: ${intent.label}`;
              actionSummary = `ACTION NOTE: Tried to launch ${intent.label}, but local PC bridge is not connected (${res.error}). Briefly explain how to open Full Installer v3.5 or click Paste & Connect in PC Control.`;
              logAction(`Open ${intent.label}`, res.error || 'Bridge offline', false);
            }
          } else if (intent.type === 'open_folder') {
            const res = await callBridge('/open-folder', 'POST', { folder: intent.folder });
            if (res.ok) {
              actionBadge = `Opened ${intent.label}`;
              actionSummary = `ACTION EXECUTED: Opened folder "${intent.label}" (${String(res.data?.path || '')}) in Windows Explorer.`;
              logAction(`Folder ${intent.label}`, 'Opened', true);
            } else {
              actionBadge = `Bridge needed: ${intent.label}`;
              actionSummary = `ACTION NOTE: Opening folder "${intent.label}" needs PC Bridge v3.5 (${res.error}).`;
              logAction(`Folder ${intent.label}`, res.error || 'Offline', false);
            }
          } else if (intent.type === 'open_url') {
            const res = await callBridge('/open-url', 'POST', { url: intent.url });
            if (res.ok) {
              actionBadge = `Opened ${intent.label}`;
              actionSummary = `ACTION EXECUTED: Opened ${intent.url} on the user's PC desktop.`;
              logAction(`Open URL`, intent.label, true);
            } else {
              actionBadge = `Link ready: ${intent.label}`;
              actionSummary = `ACTION NOTE: Local PC bridge offline, provide a direct markdown link to ${intent.url} so the user can open it in one click.`;
              logAction(`Open URL`, `Bridge offline — link ready`, false);
            }
          } else if (intent.type === 'media') {
            const res = await callBridge('/media', 'POST', { action: intent.action });
            actionBadge = res.ok ? intent.label : `Bridge needed: ${intent.label}`;
            actionSummary = res.ok
              ? `ACTION EXECUTED: Sent media key "${intent.label}" to the user's PC.`
              : `ACTION NOTE: Media key "${intent.label}" requires the local PC bridge (${res.error}).`;
            logAction(`Media Control`, intent.label, res.ok);
          } else if (intent.type === 'window_action') {
            const res = await callBridge('/window-action', 'POST', {
              action: intent.action,
              title: intent.title || '',
            });
            actionBadge = res.ok ? intent.label : `Bridge needed: ${intent.label}`;
            actionSummary = res.ok
              ? `ACTION EXECUTED: ${intent.label} applied to "${String(res.data?.title || 'active window')}".`
              : `ACTION NOTE: Could not apply ${intent.label} (${res.error}).`;
            logAction(intent.label, res.ok ? String(res.data?.title || 'Done') : res.error || 'Offline', res.ok);
          } else if (intent.type === 'power') {
            const res = await callBridge('/power', 'POST', { action: intent.action });
            actionBadge = res.ok ? intent.label : `Bridge needed: ${intent.label}`;
            actionSummary = res.ok
              ? `ACTION EXECUTED: Triggered "${intent.label}" safely on the user's PC.`
              : `ACTION NOTE: "${intent.label}" requires PC Bridge v3.5 (${res.error}).`;
            logAction(intent.label, res.ok ? 'Executed' : res.error || 'Offline', res.ok);
          } else if (intent.type === 'speak') {
            const res = await callBridge('/speak', 'POST', { text: intent.text });
            actionBadge = res.ok ? 'Spoke on PC speakers' : 'Bridge needed: PC TTS';
            actionSummary = res.ok
              ? `ACTION EXECUTED: Spoke aloud through PC speakers: "${intent.text}".`
              : `ACTION NOTE: Native PC TTS requires PC Bridge v3.5 (${res.error}).`;
            logAction('Speak on PC', intent.text.slice(0, 40), res.ok);
          } else if (intent.type === 'notify') {
            const res = await callBridge('/notify', 'POST', { title: intent.title, message: intent.message });
            actionBadge = res.ok ? 'Toast notification sent' : 'Notification ready';
            actionSummary = res.ok
              ? `ACTION EXECUTED: Displayed native Windows notification "${intent.message}".`
              : `ACTION NOTE: Could not send Windows toast (bridge offline). Acknowledge the reminder clearly in chat.`;
            logAction('Desktop Notification', intent.message, res.ok);
          } else if (intent.type === 'sysinfo') {
            const res = await callBridge('/sysinfo', 'GET');
            if (res.ok && res.data) {
              setBridgeInfo(res.data);
              actionBadge = 'Fetched PC sysinfo';
              actionSummary = `LIVE PC SYSINFO: ${JSON.stringify(res.data)}`;
              logAction('PC SysInfo', String(res.data.hostname || 'Connected'), true);
            } else {
              actionSummary = `ACTION NOTE: Local PC bridge not connected (${res.error}).`;
              logAction('PC SysInfo', res.error || 'Offline', false);
            }
          } else if (intent.type === 'disks') {
            const res = await callBridge('/disks', 'GET');
            if (res.ok && Array.isArray(res.data?.disks)) {
              actionBadge = 'Checked disk drives';
              actionSummary = `LIVE DISK DRIVES: ${JSON.stringify(res.data.disks)}`;
              logAction('PC Disks', `${res.data.disks.length} drives`, true);
            } else {
              actionSummary = `ACTION NOTE: Could not read disk drives (${res.error}).`;
            }
          } else if (intent.type === 'processes') {
            const res = await callBridge('/processes', 'GET');
            if (res.ok && Array.isArray(res.data?.processes)) {
              actionBadge = `Top ${res.data.processes.length} processes`;
              actionSummary = `LIVE TOP PROCESSES (sorted by RAM): ${JSON.stringify(res.data.processes.slice(0, 12))}`;
              logAction('PC Processes', `${res.data.processes.length} listed`, true);
            } else {
              actionSummary = `ACTION NOTE: Could not list processes (${res.error}).`;
            }
          } else if (intent.type === 'windows') {
            const res = await callBridge('/windows', 'GET');
            if (res.ok && Array.isArray(res.data?.windows)) {
              const list = res.data.windows as OpenWindowItem[];
              setWindowsList(list);
              actionBadge = `Found ${list.length} windows`;
              actionSummary = `LIVE OPEN WINDOWS: ${list.slice(0, 15).map((w) => `${w.process}: ${w.title}`).join(' | ')}`;
              logAction('List Windows', `${list.length} active`, true);
            } else {
              actionSummary = `ACTION NOTE: Bridge offline (${res.error}).`;
            }
          } else if (intent.type === 'clipboard_read') {
            const res = await callBridge('/clipboard', 'GET');
            if (res.ok && res.data) {
              setClipText(String(res.data.text ?? ''));
              actionBadge = 'Read PC clipboard';
              actionSummary = `CURRENT CLIPBOARD TEXT: "${String(res.data.text ?? '').slice(0, 800)}"`;
              logAction('Read Clipboard', `${String(res.data.text ?? '').length} chars`, true);
            } else {
              actionSummary = `ACTION NOTE: Bridge offline (${res.error}).`;
            }
          } else if (intent.type === 'clipboard_write') {
            const res = await callBridge('/clipboard', 'POST', { text: intent.text });
            if (res.ok) {
              setClipText(intent.text);
              actionBadge = 'Copied to PC clipboard';
              actionSummary = `ACTION EXECUTED: Copied "${intent.text.slice(0, 200)}" to PC clipboard.`;
              logAction('Set Clipboard', `${intent.text.length} chars`, true);
            } else {
              actionSummary = `ACTION NOTE: Bridge offline (${res.error}).`;
            }
          } else if (intent.type === 'location') {
            const fix = await getSingleLocation();
            if (fix) {
              actionBadge = fix.city || 'GPS Fix Acquired';
              actionSummary = `LIVE LOCATION DATA: lat=${fix.lat.toFixed(5)}, lng=${fix.lng.toFixed(5)}, accuracy=${fix.accuracy}m, address="${fix.address || 'Unknown'}", maps=https://maps.google.com/?q=${fix.lat},${fix.lng}`;
            } else {
              actionSummary = 'LOCATION NOTE: Browser/Windows location permission was denied or unavailable.';
            }
          } else if (intent.type === 'whatsapp_qr') {
            setTab('whatsapp');
            await generateWhatsAppQr();
            actionBadge = 'WhatsApp QR Ready';
            actionSummary = 'ACTION EXECUTED: Switched to WhatsApp QR tab and generated a live scannable QR code.';
          } else if (intent.type === 'screen_check') {
            if (!screenActive && bridgeToken.trim()) {
              const shot = await callBridge('/screenshot', 'GET');
              if (shot.ok && typeof shot.data?.data === 'string') {
                bridgeScreenshot = {
                  mimeType: String(shot.data.mimeType || 'image/jpeg'),
                  data: shot.data.data,
                };
                setPcShotPreview(`data:${bridgeScreenshot.mimeType};base64,${bridgeScreenshot.data}`);
                actionBadge = 'Captured PC screen';
                logAction('PC Screenshot', `${shot.data.width}×${shot.data.height}`, true);
              } else {
                actionBadge = 'Live screen off';
              }
            } else {
              actionBadge = screenActive ? 'Live screen read' : 'Live screen off';
            }
          }
        }
      }

      // Sample active live screen feed OR use bridge screenshot captured in memory
      const liveFrame = sampleLiveFrameInMemory() || bridgeScreenshot;
      const usedLiveScreen = Boolean(liveFrame);
      const historySlice = messages.slice(-6).map((m) => ({
        role: m.role,
        content: m.text,
      }));

      const promptParts = [
        `You are BG AI Desktop v3.5 — an ultra-fast, expressive, action-first desktop super-assistant.`,
        `Respond naturally in the user's language (match Roman Urdu/Urdu/English seamlessly). Keep responses crisp, direct, and helpful (2-4 sentences unless detail is requested).`,
        actionSummary ? `\n${actionSummary}` : '',
        usedLiveScreen
          ? `\nA live frame from the user's desktop screen is attached directly from memory. Describe/answer directly about what is visible.`
          : '',
      ]
        .filter(Boolean)
        .join('\n');

      const assistantId = `a-${Date.now()}`;
      setMessages((prev) => [
        ...prev,
        {
          id: assistantId,
          role: 'assistant',
          text: '',
          emotion: autoEmotion ? 'thinking' : emotion,
          actionNote: actionBadge || undefined,
          usedLiveScreen,
          ts: Date.now(),
        },
      ]);

      const streamFromChat = async (providerId: string): Promise<{ text: string; error: string }> => {
        const controller = new AbortController();
        const timer = window.setTimeout(() => controller.abort(), 35000);
        let accumulated = '';
        let errMsg = '';
        try {
          const res = await fetch('/api/chat', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              providerId,
              modelId: 'gemini-helium',
              mode: 'chat',
              task: 'assistant',
              systemPrompt: promptParts,
              messages: [...historySlice, { role: 'user', content: text }],
              ...(liveFrame ? { attachment: liveFrame } : {}),
            }),
            signal: controller.signal,
          });
          if (!res.ok || !res.body) {
            return { text: '', error: `Server HTTP ${res.status}` };
          }
          const reader = res.body.getReader();
          const decoder = new TextDecoder();
          let buffer = '';
          let currentEvent = 'message';
          while (true) {
            const { value, done } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split('\n');
            buffer = lines.pop() ?? '';
            for (const rawLine of lines) {
              const line = rawLine.trimEnd();
              if (!line) {
                currentEvent = 'message';
                continue;
              }
              if (line.startsWith('event:')) {
                currentEvent = line.slice(6).trim();
              } else if (line.startsWith('data:')) {
                const payload = line.slice(5).trim();
                if (!payload || payload === '[DONE]') continue;
                try {
                  const parsed = JSON.parse(payload) as { text?: string; message?: string };
                  if (currentEvent === 'delta' && typeof parsed.text === 'string') {
                    accumulated += parsed.text;
                    const snap = accumulated;
                    setMessages((prev) =>
                      prev.map((m) => (m.id === assistantId ? { ...m, text: snap } : m)),
                    );
                  } else if (currentEvent === 'error' && parsed.message) {
                    errMsg = parsed.message;
                  }
                } catch {
                  // ignore partial JSON chunk
                }
              }
            }
          }
        } catch (err) {
          errMsg =
            err instanceof Error && err.name === 'AbortError'
              ? 'Response timed out. Please try again.'
              : err instanceof Error
                ? err.message
                : 'Connection error.';
        } finally {
          window.clearTimeout(timer);
        }
        return { text: accumulated, error: errMsg };
      };

      try {
        // Primary: Gemini live stream (fastest & multimodal), with automatic backup via Auto Router
        let outcome = await streamFromChat('gemini');
        if (!outcome.text.trim()) {
          outcome = await streamFromChat('auto');
        }

        const finalText =
          outcome.text.trim() ||
          (actionBadge ? `${actionBadge}.` : '') ||
          (outcome.error ? `Error: ${outcome.error}` : 'Action processed — ready for your next command.');
        const replyMood = autoEmotion
          ? detectCompanionEmotion(`${userEmotion === 'excited' ? 'awesome ' : ''}${finalText}`)
          : emotion;
        if (autoEmotion) setEmotion(replyMood);

        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId
              ? {
                  ...m,
                  text: finalText,
                  emotion: replyMood,
                  actionNote: actionBadge || undefined,
                  usedLiveScreen,
                }
              : m,
          ),
        );
        if (!outcome.error || outcome.text.trim()) {
          speakText(finalText);
        }
      } catch {
        const fallback = actionBadge
          ? `${actionBadge}. Ready for your next command.`
          : 'Could not reach BG AI server right now. Please try again.';
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId ? { ...m, text: fallback, emotion: 'empathetic' } : m,
          ),
        );
      } finally {
        setBusy(false);
      }
    },
    [
      autoEmotion,
      bridgeToken,
      busy,
      callBridge,
      emotion,
      generateWhatsAppQr,
      getSingleLocation,
      logAction,
      messages,
      sampleLiveFrameInMemory,
      screenActive,
      speakText,
    ],
  );

  // Optional continuous live screen watcher (15s interval while active)
  useEffect(() => {
    if (!autoWatch || !screenActive) return;
    const id = window.setInterval(() => {
      if (!busy) {
        void handleSendCommand(
          'Briefly describe in one helpful sentence what changed or what I am currently working on in this live screen view.',
          { fromAutoWatch: true },
        );
      }
    }, 15000);
    return () => window.clearInterval(id);
  }, [autoWatch, screenActive, busy, handleSendCommand]);

  // Voice Input
  const toggleMic = () => {
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: ((e: { results: ArrayLike<{ 0: { transcript: string } }> }) => void) | null;
        onerror: (() => void) | null;
        onend: (() => void) | null;
        start: () => void;
        stop: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: ((e: { results: ArrayLike<{ 0: { transcript: string } }> }) => void) | null;
        onerror: (() => void) | null;
        onend: (() => void) | null;
        start: () => void;
        stop: () => void;
      };
    };
    const Rec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Rec) return;
    const rec = new Rec();
    rec.lang = micLang;
    rec.interimResults = false;
    rec.onresult = (e) => {
      const idx = e.results.length - 1;
      const spoken = idx >= 0 ? e.results[idx][0]?.transcript?.trim() : '';
      if (spoken) {
        void handleSendCommand(spoken);
      }
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    setListening(true);
    if (autoEmotion) setEmotion('calm');
    rec.start();
  };

  // PC Bridge quick helpers
  const handlePasteAndConnect = async () => {
    setBridgeBusy(true);
    setBridgeError(null);
    try {
      const pasted = (await navigator.clipboard.readText()).trim();
      if (!pasted) {
        setBridgeError('Clipboard is empty. Double-click Start-BG-AI-Desktop.bat first.');
        setBridgeBusy(false);
        return;
      }
      setBridgeToken(pasted);
      const res = await callBridge('/sysinfo', 'GET', undefined, pasted);
      if (res.ok && res.data) {
        setBridgeInfo(res.data);
        logAction('PC Bridge Connected', String(res.data.hostname || 'Windows PC'), true);
        if (autoEmotion) setEmotion('excited');
      } else {
        setBridgeError(res.error || 'Could not connect.');
      }
    } catch {
      setBridgeError('Clipboard blocked — paste the token manually below.');
    } finally {
      setBridgeBusy(false);
    }
  };

  const refreshBridgeWindows = async () => {
    const res = await callBridge('/windows', 'GET');
    if (res.ok && Array.isArray(res.data?.windows)) {
      setWindowsList(res.data.windows as OpenWindowItem[]);
    } else if (res.error) {
      setBridgeError(res.error);
    }
  };

  const triggerDownload = (filename: string) => {
    const a = document.createElement('a');
    a.href = downloadUrl(filename);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    logAction('Download Started', filename, true);
  };

  const handleInstallDesktopClick = async () => {
    if (isInstallable) {
      await install();
    } else if (isIOS) {
      setShowIosTip((v) => !v);
    } else {
      triggerDownload('Install-BG-AI-Desktop.bat');
    }
  };

  const mapsLink = currentFix
    ? `https://maps.google.com/?q=${currentFix.lat.toFixed(6)},${currentFix.lng.toFixed(6)}`
    : '';
  const osmEmbedUrl = currentFix
    ? `https://www.openstreetmap.org/export/embed.html?bbox=${currentFix.lng - 0.015}%2C${currentFix.lat - 0.01}%2C${currentFix.lng + 0.015}%2C${currentFix.lat + 0.01}&layer=mapnik&marker=${currentFix.lat}%2C${currentFix.lng}`
    : '';

  return (
    <div className="h-full overflow-y-auto prism-scroll px-4 sm:px-8 py-5 sm:py-6 animate-view-fade">
      <div className="max-w-6xl mx-auto space-y-5 pb-10">
        {/* Advertised Desktop Companion Hero Bar */}
        <section className="glass-surface rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <EmotionOrb emotion={emotion} listening={listening} speaking={speaking} size="md" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-baseline gap-2.5">
                <h1 className="font-display text-[clamp(1.5rem,3vw,2rem)] font-bold tracking-[-0.03em] text-slate-900 dark:text-white leading-tight">
                  BG AI <span className="text-sky-600 dark:text-sky-400">Desktop</span>
                </h1>
                <span className="font-mono text-[11.5px] text-slate-500 dark:text-slate-400">
                  {EMOTION_LIST.find((e) => e.id === emotion)?.label ?? 'Ready'} mood
                </span>
              </div>
              <p className="mt-1 text-[13px] text-slate-600 dark:text-slate-400 leading-relaxed max-w-2xl">
                Live continuous desktop sight without repeated screenshots, voice companion with emotions,
                real WhatsApp QR generator, live GPS tracking, and safe Windows PC control.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setTab('pro')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl glass-btn-primary text-[13px] font-semibold cursor-pointer whitespace-nowrap shrink-0"
            >
              <Download className="w-4 h-4" />
              <span>Full Installer v3.5</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('pc')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl glass-surface glass-surface-interactive text-[13px] font-medium text-slate-800 dark:text-slate-100 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Laptop className="w-4 h-4 text-sky-500" />
              <span>{bridgeStatus === 'connected' ? 'PC Connected' : 'Setup PC Bridge'}</span>
            </button>
          </div>
        </section>

        {showIosTip && (
          <div className="glass-surface rounded-xl px-4 py-2.5 text-[12.5px] text-slate-700 dark:text-slate-200">
            On iPhone/iPad Safari, tap <strong>Share → Add to Home Screen</strong> to install BG AI as a standalone app.
          </div>
        )}

        {/* Section Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {(
            [
              { id: 'pro', label: 'Full Installer & Pro Lab', icon: Zap },
              { id: 'companion', label: 'Live Companion & Screen', icon: Monitor },
              { id: 'whatsapp', label: 'WhatsApp QR', icon: QrCode },
              { id: 'location', label: 'Live Location', icon: MapPin },
              { id: 'pc', label: 'PC Control & Download', icon: Download },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-[13px] font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'glass-active text-slate-900 dark:text-white'
                    : 'glass-surface text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* TAB 1: LIVE COMPANION & CONTINUOUS SCREEN */}
        {tab === 'companion' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Left: Continuous Live Screen Stream + Emotion Controls */}
            <div className="lg:col-span-5 space-y-4">
              <div className="glass-surface rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-[14.5px] font-semibold text-slate-900 dark:text-white">
                      Continuous Live Screen
                    </h2>
                    <p className="text-[11.5px] text-slate-500 dark:text-slate-400">
                      Streams directly in memory — no repeated screenshots saved.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={screenActive ? stopLiveScreen : () => void startLiveScreen()}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[12px] font-medium cursor-pointer whitespace-nowrap shrink-0 ${
                      screenActive
                        ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30'
                        : 'glass-btn-primary'
                    }`}
                  >
                    {screenActive ? <MonitorOff className="w-3.5 h-3.5" /> : <Monitor className="w-3.5 h-3.5" />}
                    <span>{screenActive ? 'Stop Feed' : 'Share Live'}</span>
                  </button>
                </div>

                <div className="relative aspect-video rounded-xl overflow-hidden bg-slate-950/80 border border-slate-900/10 dark:border-white/10 flex items-center justify-center">
                  <video
                    ref={videoRef}
                    muted
                    playsInline
                    autoPlay
                    className={`w-full h-full object-contain ${screenActive ? 'block' : 'hidden'}`}
                  />
                  {!screenActive && (
                    <div className="text-center px-6 space-y-2">
                      <Monitor className="w-8 h-8 mx-auto text-slate-500" />
                      <p className="text-[12.5px] text-slate-400">
                        Start Live Feed so BG AI can see your screen continuously while you talk.
                      </p>
                    </div>
                  )}
                </div>

                {screenActive && (
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
                    <span className="font-mono text-emerald-600 dark:text-emerald-400 truncate max-w-[180px]">
                      Live · {screenLabel || 'Display'}
                    </span>
                    <div className="flex items-center gap-2">
                      <label className="inline-flex items-center gap-1.5 cursor-pointer text-slate-700 dark:text-slate-300">
                        <input
                          type="checkbox"
                          checked={autoWatch}
                          onChange={(e) => setAutoWatch(e.target.checked)}
                          className="accent-sky-500"
                        />
                        <span>Auto-watch 15s</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => void handleSendCommand('What is happening on my live screen right now? Give quick helpful guidance.')}
                        className="px-2.5 py-1 rounded-lg glass-surface glass-surface-interactive text-slate-800 dark:text-slate-100 cursor-pointer whitespace-nowrap"
                      >
                        Read Now
                      </button>
                    </div>
                  </div>
                )}

                {screenError && (
                  <p className="text-[12px] text-rose-600 dark:text-rose-400">{screenError}</p>
                )}
              </div>

              {/* Emotions Engine Selector */}
              <div className="glass-surface rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-sky-500" />
                    <h2 className="text-[14px] font-semibold text-slate-900 dark:text-white">
                      Companion Emotions
                    </h2>
                  </div>
                  <label className="inline-flex items-center gap-1.5 text-[11.5px] text-slate-600 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={autoEmotion}
                      onChange={(e) => setAutoEmotion(e.target.checked)}
                      className="accent-sky-500"
                    />
                    <span>Auto-react</span>
                  </label>
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {EMOTION_LIST.map((em) => (
                    <button
                      key={em.id}
                      type="button"
                      onClick={() => setEmotion(em.id)}
                      title={em.tagline}
                      className={`px-2 py-2 rounded-xl text-[12px] font-medium cursor-pointer transition-colors whitespace-nowrap ${
                        emotion === em.id
                          ? 'glass-active text-slate-900 dark:text-white'
                          : 'glass-surface text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {em.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Recent Action Log */}
              {actionLog.length > 0 && (
                <div className="glass-surface rounded-2xl p-4 space-y-2">
                  <h2 className="text-[13.5px] font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <Activity className="w-3.5 h-3.5 text-emerald-500" />
                    <span>Live Action Log</span>
                  </h2>
                  <div className="space-y-1.5 max-h-40 overflow-y-auto prism-scroll">
                    {actionLog.slice(0, 8).map((item) => (
                      <div key={item.id} className="flex items-center justify-between gap-2 text-[12px]">
                        <span className={item.ok ? 'text-emerald-600 dark:text-emerald-400 font-medium' : 'text-amber-600 dark:text-amber-400 font-medium'}>
                          {item.label}
                        </span>
                        <span className="text-slate-500 dark:text-slate-400 truncate max-w-[180px]">
                          {item.detail}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Right: Talk & Action-First Response HUD */}
            <div className="lg:col-span-7 glass-surface rounded-2xl p-4 flex flex-col min-h-[480px] max-h-[680px]">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-900/6 dark:border-white/8">
                <div>
                  <h2 className="text-[15px] font-semibold text-slate-900 dark:text-white">
                    Talk &amp; Command BG AI
                  </h2>
                  <p className="text-[11.5px] text-slate-500 dark:text-slate-400">
                    Try: &ldquo;Open Notepad&rdquo;, &ldquo;YouTube kholo&rdquo;, &ldquo;Meri location batao&rdquo;, &ldquo;Volume up&rdquo;, &ldquo;WhatsApp QR&rdquo;
                  </p>
                </div>
                <div className="flex items-center gap-2 text-[12px]">
                  <button
                    type="button"
                    onClick={() => setVoiceReplyOn((v) => !v)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg cursor-pointer ${
                      voiceReplyOn ? 'glass-active text-emerald-600 dark:text-emerald-400' : 'glass-surface text-slate-500'
                    }`}
                  >
                    {voiceReplyOn ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                    <span>{voiceReplyOn ? 'Voice On' : 'Muted'}</span>
                  </button>
                  <label className="inline-flex items-center gap-1 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                    <Gauge className="w-3.5 h-3.5" />
                    <select
                      aria-label="Speech speed"
                      value={speechRate}
                      onChange={(e) => setSpeechRate(Number(e.target.value))}
                      className="bg-transparent outline-none cursor-pointer"
                    >
                      {[0.85, 1.0, 1.05, 1.2, 1.35, 1.5].map((r) => (
                        <option key={r} value={r} className="bg-white dark:bg-slate-900">
                          {r.toFixed(2)}×
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto prism-scroll py-3 space-y-3">
                {messages.map((m) => (
                  <div key={m.id} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                    <div
                      className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-[13.5px] leading-relaxed ${
                        m.role === 'user'
                          ? 'glass-active text-slate-900 dark:text-white'
                          : 'glass-surface text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      {(m.actionNote || m.usedLiveScreen) && (
                        <div className="mb-1 flex flex-wrap items-center gap-x-2 font-mono text-[10.5px] text-sky-600 dark:text-sky-400">
                          {m.actionNote && <span>{m.actionNote}</span>}
                          {m.usedLiveScreen && <span>· Live Screen</span>}
                        </div>
                      )}
                      <div className="whitespace-pre-wrap break-words">{m.text}</div>
                    </div>
                  </div>
                ))}
                {busy && (
                  <div className="flex items-center gap-2 text-[12.5px] text-slate-500 dark:text-slate-400 px-1">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Executing &amp; thinking…</span>
                  </div>
                )}
                <div ref={msgEndRef} />
              </div>

              <div className="pt-2 flex items-center gap-1.5 overflow-x-auto pb-1">
                {QUICK_COMMAND_CHIPS.map((cmd) => (
                  <button
                    key={cmd}
                    type="button"
                    disabled={busy}
                    onClick={() => void handleSendCommand(cmd)}
                    className="px-2.5 py-1 rounded-lg glass-surface glass-surface-interactive text-[11.5px] font-medium text-slate-700 dark:text-slate-300 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-40"
                  >
                    {cmd}
                  </button>
                ))}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const txt = chatInput;
                  setChatInput('');
                  void handleSendCommand(txt);
                }}
                className="pt-2 border-t border-slate-900/6 dark:border-white/8 flex items-center gap-2"
              >
                <button
                  type="button"
                  onClick={toggleMic}
                  title={listening ? 'Stop listening' : 'Speak command'}
                  aria-label={listening ? 'Stop listening' : 'Start voice command'}
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                    listening
                      ? 'bg-emerald-500 text-white'
                      : 'glass-surface glass-surface-interactive text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                </button>
                <select
                  aria-label="Voice recognition language"
                  value={micLang}
                  onChange={(e) => setMicLang(e.target.value as 'en-US' | 'ur-PK' | 'hi-IN')}
                  className="px-2 py-2.5 rounded-xl glass-surface font-mono text-[11.5px] text-slate-700 dark:text-slate-200 outline-none cursor-pointer shrink-0"
                >
                  <option value="en-US" className="bg-white dark:bg-slate-900">EN</option>
                  <option value="ur-PK" className="bg-white dark:bg-slate-900">UR</option>
                  <option value="hi-IN" className="bg-white dark:bg-slate-900">HI</option>
                </select>
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="Speak or type a command (English / Roman Urdu)..."
                  className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl glass-surface text-[13.5px] text-slate-900 dark:text-white placeholder:text-slate-400 outline-none"
                />
                <button
                  type="submit"
                  disabled={busy || !chatInput.trim()}
                  className="w-10 h-10 rounded-xl glass-btn-primary flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-40"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </div>
          </div>
        )}

        {/* TAB 2: WHATSAPP QR CODE GENERATOR */}
        {tab === 'whatsapp' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-6 glass-surface rounded-2xl p-5 space-y-4">
              <div className="flex items-center gap-2.5">
                <MessageCircle className="w-5 h-5 text-emerald-500" />
                <h2 className="text-[16px] font-semibold text-slate-900 dark:text-white">
                  WhatsApp QR Connection
                </h2>
              </div>

              <div className="flex gap-1.5 p-1 rounded-xl glass-surface w-fit">
                <button
                  type="button"
                  onClick={() => {
                    setQrMode('pairing');
                    void generateWhatsAppQr('pairing');
                  }}
                  className={`px-3 py-1.5 rounded-lg text-[12.5px] font-medium cursor-pointer ${
                    qrMode === 'pairing' ? 'glass-active text-slate-900 dark:text-white' : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  Direct Chat / Pairing QR
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setQrMode('web');
                    void generateWhatsAppQr('web');
                  }}
                  className={`px-3 py-1.5 rounded-lg text-[12.5px] font-medium cursor-pointer ${
                    qrMode === 'web' ? 'glass-active text-slate-900 dark:text-white' : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  WhatsApp Web QR
                </button>
              </div>

              {qrMode === 'pairing' && (
                <div className="space-y-3">
                  <div>
                    <label className="block text-[12px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                      Phone number with country code (optional)
                    </label>
                    <input
                      type="tel"
                      value={waPhone}
                      onChange={(e) => setWaPhone(e.target.value)}
                      placeholder="e.g. 923001234567"
                      className="w-full px-3.5 py-2.5 rounded-xl glass-surface text-[13.5px] text-slate-900 dark:text-white placeholder:text-slate-400 outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                      Pre-filled pairing / greeting message
                    </label>
                    <textarea
                      rows={3}
                      value={waMessage}
                      onChange={(e) => setWaMessage(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl glass-surface text-[13.5px] text-slate-900 dark:text-white outline-none resize-none"
                    />
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void generateWhatsAppQr()}
                  disabled={qrLoading}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl glass-btn-primary text-[13px] font-semibold cursor-pointer disabled:opacity-50"
                >
                  {qrLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <QrCode className="w-4 h-4" />}
                  <span>Generate Real QR</span>
                </button>
                <a
                  href="https://web.whatsapp.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl glass-surface glass-surface-interactive text-[13px] font-medium text-slate-800 dark:text-slate-100"
                >
                  <ExternalLink className="w-4 h-4 text-emerald-500" />
                  <span>Open WhatsApp Web</span>
                </a>
              </div>

              <p className="text-[12px] text-slate-500 dark:text-slate-400 leading-relaxed">
                This generates a real scannable QR code on the server for instant phone-to-WhatsApp pairing links.
                For full automated WhatsApp session login, use WhatsApp Web in your desktop browser or official Meta WhatsApp Business Cloud API credentials on your own server.
              </p>

              {qrError && <p className="text-[12.5px] text-rose-500">{qrError}</p>}
            </div>

            <div className="lg:col-span-6 glass-surface rounded-2xl p-6 flex flex-col items-center justify-center gap-4 text-center">
              {qrDataUrl ? (
                <>
                  <div className="p-4 rounded-2xl bg-white shadow-lg">
                    <img src={qrDataUrl} alt="Scannable WhatsApp QR Code" className="w-60 h-60 block" />
                  </div>
                  <div className="font-mono text-[11.5px] text-slate-500 dark:text-slate-400 max-w-sm truncate">
                    {qrUrl}
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <a
                      href={qrDataUrl}
                      download="bg-ai-whatsapp-qr.png"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl glass-btn-primary text-[12.5px] font-medium"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download QR PNG</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard.writeText(qrUrl);
                        setQrCopied(true);
                        setTimeout(() => setQrCopied(false), 1600);
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl glass-surface glass-surface-interactive text-[12.5px] font-medium text-slate-800 dark:text-slate-100 cursor-pointer"
                    >
                      {qrCopied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{qrCopied ? 'Copied Link' : 'Copy Link'}</span>
                    </button>
                  </div>
                </>
              ) : (
                <Loader2 className="w-6 h-6 animate-spin text-slate-400" />
              )}
            </div>
          </div>
        )}

        {/* TAB 3: LIVE LOCATION TRACKER */}
        {tab === 'location' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-5 space-y-4">
              <div className="glass-surface rounded-2xl p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <MapPin className="w-5 h-5 text-sky-500" />
                    <h2 className="text-[16px] font-semibold text-slate-900 dark:text-white">
                      Live GPS Tracker
                    </h2>
                  </div>
                  <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                    {tracking ? 'Watching live' : 'Idle'}
                  </span>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={toggleLiveTracking}
                    className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-[13px] font-semibold cursor-pointer ${
                      tracking ? 'bg-rose-500/15 text-rose-500 border border-rose-500/30' : 'glass-btn-primary'
                    }`}
                  >
                    <Navigation className="w-4 h-4" />
                    <span>{tracking ? 'Stop Live Track' : 'Start Live Track'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void getSingleLocation()}
                    disabled={locLoading}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl glass-surface glass-surface-interactive text-[13px] font-medium text-slate-800 dark:text-slate-100 cursor-pointer disabled:opacity-50"
                  >
                    {locLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
                    <span>Get Fix Now</span>
                  </button>
                </div>

                {currentFix ? (
                  <div className="space-y-2.5 pt-2 border-t border-slate-900/6 dark:border-white/8">
                    <div className="grid grid-cols-2 gap-2.5 font-mono text-[12px] tabular-nums">
                      <div className="glass-surface rounded-xl p-2.5">
                        <div className="text-[10.5px] text-slate-500 dark:text-slate-400">Latitude</div>
                        <div className="text-slate-900 dark:text-white font-semibold">{currentFix.lat.toFixed(6)}</div>
                      </div>
                      <div className="glass-surface rounded-xl p-2.5">
                        <div className="text-[10.5px] text-slate-500 dark:text-slate-400">Longitude</div>
                        <div className="text-slate-900 dark:text-white font-semibold">{currentFix.lng.toFixed(6)}</div>
                      </div>
                      <div className="glass-surface rounded-xl p-2.5">
                        <div className="text-[10.5px] text-slate-500 dark:text-slate-400">Accuracy</div>
                        <div className="text-slate-900 dark:text-white font-semibold">±{currentFix.accuracy} m</div>
                      </div>
                      <div className="glass-surface rounded-xl p-2.5">
                        <div className="text-[10.5px] text-slate-500 dark:text-slate-400">Source</div>
                        <div className="text-slate-900 dark:text-white font-semibold capitalize">{currentFix.source}</div>
                      </div>
                    </div>

                    {currentFix.address && (
                      <p className="text-[12.5px] text-slate-700 dark:text-slate-300 leading-relaxed">
                        {currentFix.address}
                      </p>
                    )}

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard.writeText(mapsLink);
                          setLocCopied(true);
                          setTimeout(() => setLocCopied(false), 1600);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg glass-surface glass-surface-interactive text-[12px] text-slate-800 dark:text-slate-100 cursor-pointer"
                      >
                        {locCopied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{locCopied ? 'Copied Maps Link' : 'Copy Maps Link'}</span>
                      </button>
                      <a
                        href={`https://wa.me/?text=${encodeURIComponent(`My live location: ${mapsLink}`)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg glass-surface glass-surface-interactive text-[12px] text-emerald-600 dark:text-emerald-400"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>Share on WhatsApp</span>
                      </a>
                    </div>
                  </div>
                ) : (
                  <p className="text-[12.5px] text-slate-500 dark:text-slate-400">
                    Click <strong>Start Live Track</strong> or <strong>Get Fix Now</strong> to read real GPS coordinates from your device (or Windows Location via the PC bridge).
                  </p>
                )}

                {locationError && <p className="text-[12.5px] text-rose-500">{locationError}</p>}
              </div>

              {locationHistory.length > 1 && (
                <div className="glass-surface rounded-2xl p-4 space-y-2">
                  <h3 className="text-[13px] font-semibold text-slate-900 dark:text-white">
                    Recent Track History
                  </h3>
                  <div className="space-y-1.5 max-h-44 overflow-y-auto prism-scroll text-[12px] font-mono tabular-nums">
                    {locationHistory.map((h, i) => (
                      <div key={`${h.ts}-${i}`} className="flex items-center justify-between gap-2 text-slate-600 dark:text-slate-300">
                        <span className="truncate">{h.city || `${h.lat.toFixed(4)}, ${h.lng.toFixed(4)}`}</span>
                        <span className="text-slate-400 shrink-0">{new Date(h.ts).toLocaleTimeString()}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="lg:col-span-7 glass-surface rounded-2xl overflow-hidden min-h-[380px] flex items-center justify-center">
              {currentFix ? (
                <iframe
                  title="Live OpenStreetMap location preview"
                  src={osmEmbedUrl}
                  className="w-full h-full min-h-[420px] border-0"
                />
              ) : (
                <div className="text-center p-8 space-y-2">
                  <MapPin className="w-8 h-8 mx-auto text-slate-400" />
                  <p className="text-[13px] text-slate-500 dark:text-slate-400">
                    Your live OpenStreetMap preview will appear here once location access is granted.
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 4: PC CONTROL & ADVERTISED DOWNLOAD SUITE */}
        {tab === 'pc' && (
          <div className="space-y-4">
            {/* Download Cards */}
            <section className="glass-surface rounded-2xl p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-[19px] font-bold text-slate-900 dark:text-white">
                    Download BG AI Desktop v3.5
                  </h2>
                  <p className="text-[13px] text-slate-600 dark:text-slate-400">
                    Run <strong>Install-BG-AI-Desktop.bat</strong> for the auto-paired Electron desktop app (~220 MB Standard or ~500 MB+ Full AI Edition with Ollama, FFmpeg &amp; yt-dlp). Inside Electron, the PC Bridge connects automatically with zero copy-paste!
                  </p>
                </div>
                {!isInstalled && (
                  <button
                    type="button"
                    onClick={() => void handleInstallDesktopClick()}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl glass-btn-primary text-[13px] font-semibold cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Download className="w-4 h-4" />
                    <span>{isInstallable ? 'Install Native App' : 'Full Installer (.bat)'}</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {[
                  { file: 'Install-BG-AI-Desktop.bat', title: 'Full Installer (.bat)', desc: 'Windows ~220–500 MB+ auto-setup' },
                  { file: 'BG-AI-Desktop-Full-Installer.ps1', title: 'Installer Engine (.ps1)', desc: 'Electron, Ollama, FFmpeg, shortcuts' },
                  { file: 'bg-ai-desktop-bridge.ps1', title: 'PC Bridge v3.5 (.ps1)', desc: '25+ apps, folders, windows, shot, power' },
                  { file: 'electron-main.cjs', title: 'Electron Main v3.5', desc: 'Tray icon, hotkey, auto-paired IPC' },
                  { file: 'electron-preload.cjs', title: 'Electron Preload', desc: 'Zero-click local bridge pairing' },
                  { file: 'Start-BG-AI-Desktop.bat', title: 'Quick Launcher (.bat)', desc: 'Frameless desktop window + bridge v3.5' },
                  { file: 'install-bg-ai.sh', title: 'macOS / Linux (.sh)', desc: 'Automated Electron desktop installer' },
                  { file: 'README-BG-AI-Desktop.txt', title: 'Setup Guide v3.5', desc: 'Edition sizes & security notes' },
                ].map((d) => (
                  <button
                    key={d.file}
                    type="button"
                    onClick={() => triggerDownload(d.file)}
                    className="glass-surface glass-surface-interactive rounded-xl p-3.5 text-left space-y-1 cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2 text-[13px] font-semibold text-slate-900 dark:text-white">
                      <span className="truncate">{d.title}</span>
                      <Download className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                    </div>
                    <p className="text-[11.5px] text-slate-500 dark:text-slate-400">{d.desc}</p>
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2 text-[12px] text-slate-500 dark:text-slate-400">
                <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
                <span>Strictly loopback (<span className="font-mono">127.0.0.1:4789</span>) with random Bearer token &amp; allowlisted actions only — zero arbitrary shell access.</span>
              </div>
            </section>

            {/* Live Connection & Controls */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-5 glass-surface rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-[15px] font-semibold text-slate-900 dark:text-white">Connect Local Bridge</h3>
                  <span className={`font-mono text-[11px] ${bridgeStatus === 'connected' ? 'text-emerald-500' : 'text-slate-400'}`}>
                    {bridgeStatus === 'connected' ? (electronPaired ? 'AUTO-PAIRED' : 'LIVE') : 'Offline'}
                  </span>
                </div>
                <input
                  type="text"
                  value={bridgeUrl}
                  onChange={(e) => setBridgeUrl(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl glass-surface font-mono text-[12px] text-slate-900 dark:text-white outline-none"
                />
                <input
                  type="password"
                  value={bridgeToken}
                  onChange={(e) => setBridgeToken(e.target.value)}
                  placeholder="Paste session token from launcher"
                  className="w-full px-3 py-2 rounded-xl glass-surface font-mono text-[12px] text-slate-900 dark:text-white outline-none"
                />
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void handlePasteAndConnect()}
                    disabled={bridgeBusy}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl glass-btn-primary text-[12.5px] font-semibold cursor-pointer disabled:opacity-50"
                  >
                    {bridgeBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Clipboard className="w-3.5 h-3.5" />}
                    <span>Paste &amp; Connect</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void callBridge('/sysinfo', 'GET').then((r) => r.ok && r.data && setBridgeInfo(r.data))}
                    className="px-3 py-2 rounded-xl glass-surface glass-surface-interactive text-[12.5px] cursor-pointer text-slate-800 dark:text-slate-100"
                  >
                    Refresh SysInfo
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void callBridge('/screenshot', 'GET').then((r) => {
                        if (r.ok && typeof r.data?.data === 'string') {
                          setPcShotPreview(`data:${String(r.data.mimeType || 'image/jpeg')};base64,${r.data.data}`);
                          logAction('PC Screenshot', `${r.data.width}×${r.data.height}`, true);
                        } else if (r.error) {
                          setBridgeError(r.error);
                        }
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl glass-surface glass-surface-interactive text-[12.5px] cursor-pointer text-slate-800 dark:text-slate-100"
                  >
                    <Camera className="w-3.5 h-3.5 text-sky-500" />
                    <span>Capture Screen</span>
                  </button>
                </div>
                {bridgeError && <p className="text-[12px] text-rose-500">{bridgeError}</p>}
                {pcShotPreview && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] font-mono text-slate-500">
                      <span>Latest PC frame</span>
                      <button type="button" onClick={() => setPcShotPreview(null)} className="text-sky-500 cursor-pointer">
                        Clear
                      </button>
                    </div>
                    <img src={pcShotPreview} alt="PC desktop frame" className="w-full rounded-xl border border-slate-900/10 dark:border-white/10" />
                  </div>
                )}
                {bridgeInfo && (
                  <pre className="p-3 rounded-xl bg-slate-950/5 dark:bg-black/30 font-mono text-[11px] overflow-x-auto text-slate-700 dark:text-slate-300">
                    {JSON.stringify(bridgeInfo, null, 2)}
                  </pre>
                )}
              </div>

              <div className="lg:col-span-7 space-y-4">
                <div className="glass-surface rounded-2xl p-5 space-y-3">
                  <h3 className="text-[14.5px] font-semibold text-slate-900 dark:text-white">Quick Launch 25+ Desktop Apps</h3>
                  <div className="flex flex-wrap gap-1.5">
                    {QUICK_APPS.map((a) => (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() =>
                          void callBridge('/open-app', 'POST', { app: a.id }).then((r) => {
                            logAction(`Launch ${a.label}`, r.ok ? 'Opened' : r.error || 'Offline', r.ok);
                            if (!r.ok && r.error) setBridgeError(r.error);
                          })
                        }
                        className="px-2.5 py-1.5 rounded-xl glass-surface glass-surface-interactive text-[12px] font-medium text-slate-800 dark:text-slate-100 cursor-pointer"
                      >
                        {a.label}
                      </button>
                    ))}
                  </div>

                  <div className="pt-2 border-t border-slate-900/6 dark:border-white/8">
                    <div className="text-[12px] font-medium text-slate-500 dark:text-slate-400 mb-2 flex items-center gap-1.5">
                      <FolderOpen className="w-3.5 h-3.5" />
                      <span>Open Folders</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {QUICK_FOLDERS.map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() =>
                            void callBridge('/open-folder', 'POST', { folder: f.id }).then((r) => {
                              logAction(`Folder ${f.label}`, r.ok ? 'Opened' : r.error || 'Offline', r.ok);
                              if (!r.ok && r.error) setBridgeError(r.error);
                            })
                          }
                          className="px-2.5 py-1 rounded-xl glass-surface glass-surface-interactive text-[12px] text-slate-700 dark:text-slate-200 cursor-pointer"
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-900/6 dark:border-white/8 grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <div className="text-[12px] font-medium text-slate-500 dark:text-slate-400 mb-2">Media &amp; Volume</div>
                      <div className="flex flex-wrap gap-1.5">
                        {[
                          { action: 'prev', label: 'Prev', icon: SkipBack },
                          { action: 'playpause', label: 'Play', icon: Play },
                          { action: 'next', label: 'Next', icon: SkipForward },
                          { action: 'voldown', label: 'Vol -', icon: Volume1 },
                          { action: 'mute', label: 'Mute', icon: VolumeX },
                          { action: 'volup', label: 'Vol +', icon: Volume2 },
                        ].map((m) => {
                          const Icon = m.icon;
                          return (
                            <button
                              key={m.action}
                              type="button"
                              onClick={() => void callBridge('/media', 'POST', { action: m.action })}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl glass-surface glass-surface-interactive text-[11.5px] text-slate-800 dark:text-slate-100 cursor-pointer"
                            >
                              <Icon className="w-3.5 h-3.5" />
                              <span>{m.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <div className="text-[12px] font-medium text-slate-500 dark:text-slate-400 mb-2">PC Power Actions</div>
                      <div className="flex flex-wrap gap-1.5">
                        {[
                          { action: 'lock', label: 'Lock', icon: Lock },
                          { action: 'display-off', label: 'Screen Off', icon: Moon },
                          { action: 'sleep', label: 'Sleep', icon: MonitorOff },
                          { action: 'empty-bin', label: 'Empty Bin', icon: Trash2 },
                        ].map((p) => {
                          const Icon = p.icon;
                          return (
                            <button
                              key={p.action}
                              type="button"
                              onClick={() =>
                                void callBridge('/power', 'POST', { action: p.action }).then((r) => {
                                  logAction(p.label, r.ok ? 'Executed' : r.error || 'Offline', r.ok);
                                  if (!r.ok && r.error) setBridgeError(r.error);
                                })
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl glass-surface glass-surface-interactive text-[11.5px] text-slate-800 dark:text-slate-100 cursor-pointer"
                            >
                              <Icon className="w-3.5 h-3.5 text-amber-500" />
                              <span>{p.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="glass-surface rounded-2xl p-4 space-y-2.5">
                    <h3 className="text-[13.5px] font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <Bell className="w-3.5 h-3.5 text-amber-500" />
                      <span>Windows Toast Alert</span>
                    </h3>
                    <input
                      type="text"
                      value={notifyMsg}
                      onChange={(e) => setNotifyMsg(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl glass-surface text-[12.5px] text-slate-900 dark:text-white outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => void callBridge('/notify', 'POST', { title: 'BG AI Desktop', message: notifyMsg })}
                      className="px-3.5 py-1.5 rounded-xl glass-btn-primary text-[12px] font-medium cursor-pointer"
                    >
                      Send Notification
                    </button>
                  </div>

                  <div className="glass-surface rounded-2xl p-4 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <h3 className="text-[13.5px] font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                        <AppWindow className="w-3.5 h-3.5 text-sky-500" />
                        <span>Active Windows</span>
                      </h3>
                      <button
                        type="button"
                        onClick={() => void refreshBridgeWindows()}
                        className="text-[11.5px] text-sky-600 dark:text-sky-400 cursor-pointer"
                      >
                        Refresh
                      </button>
                    </div>
                    <div className="max-h-36 overflow-y-auto prism-scroll space-y-1">
                      {windowsList.length === 0 ? (
                        <p className="text-[12px] text-slate-500 dark:text-slate-400">Connect bridge to list &amp; control windows.</p>
                      ) : (
                        windowsList.map((w) => (
                          <div key={w.id} className="flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-slate-900/5 dark:hover:bg-white/8 text-[12px]">
                            <button
                              type="button"
                              onClick={() => void callBridge('/focus-window', 'POST', { title: w.title })}
                              className="flex-1 min-w-0 text-left text-slate-700 dark:text-slate-300 truncate cursor-pointer"
                            >
                              {w.process} — {w.title}
                            </button>
                            <button
                              type="button"
                              title="Minimize"
                              onClick={() => void callBridge('/window-action', 'POST', { action: 'minimize', title: w.title })}
                              className="p-1 text-slate-400 hover:text-sky-500 cursor-pointer shrink-0"
                            >
                              <Minimize2 className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              title="Maximize"
                              onClick={() => void callBridge('/window-action', 'POST', { action: 'maximize', title: w.title })}
                              className="p-1 text-slate-400 hover:text-emerald-500 cursor-pointer shrink-0"
                            >
                              <Maximize2 className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              title="Close window"
                              onClick={() =>
                                void callBridge('/window-action', 'POST', { action: 'close', title: w.title }).then(() =>
                                  setTimeout(() => void refreshBridgeWindows(), 300),
                                )
                              }
                              className="p-1 text-slate-400 hover:text-rose-500 cursor-pointer shrink-0"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>

                {/* Clipboard Read/Write */}
                <div className="glass-surface rounded-2xl p-4 flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={clipText}
                    onChange={(e) => setClipText(e.target.value)}
                    placeholder="PC clipboard text..."
                    className="flex-1 min-w-0 px-3 py-2 rounded-xl glass-surface text-[12.5px] text-slate-900 dark:text-white outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => void callBridge('/clipboard', 'GET').then((r) => r.ok && setClipText(String(r.data?.text ?? '')))}
                    className="px-3 py-2 rounded-xl glass-surface glass-surface-interactive text-[12px] cursor-pointer text-slate-800 dark:text-slate-100 whitespace-nowrap"
                  >
                    Read PC Clip
                  </button>
                  <button
                    type="button"
                    onClick={() => void callBridge('/clipboard', 'POST', { text: clipText })}
                    className="px-3 py-2 rounded-xl glass-btn-primary text-[12px] font-medium cursor-pointer whitespace-nowrap"
                  >
                    Set PC Clip
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 5: FULL INSTALLER v3.5 & ADVANCED PRO LAB */}
        {tab === 'pro' && (
          <DesktopProLab
            callBridge={callBridge}
            logAction={logAction}
            triggerDownload={triggerDownload}
            onInstallPwa={() => void handleInstallDesktopClick()}
            isInstallable={isInstallable}
            isInstalled={isInstalled}
          />
        )}
      </div>
    </div>
  );
}
