import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Camera,
  Check,
  ClipboardPaste,
  Copy,
  Download,
  ExternalLink,
  Globe,
  Laptop,
  Loader2,
  Monitor,
  MonitorStop,
  Send,
  ShieldCheck,
  Terminal,
} from 'lucide-react';
import type { ImageAttachment } from '../types.ts';

interface BrowserFetchResponse {
  ok: boolean;
  url: string;
  finalUrl?: string;
  status?: number;
  title?: string;
  description?: string;
  text?: string;
  links?: Array<{ text: string; url: string }>;
  fetchedAt: number;
  error?: string;
}

interface BackgroundResearchResponse {
  ok: boolean;
  query: string;
  steps: Array<{ action: string; detail: string; ok: boolean }>;
  searchResults: Array<{ title: string; url: string; snippet: string; source: string }>;
  pages: BrowserFetchResponse[];
  searchedAt: number;
  error?: string;
}

interface ControlViewProps {
  onSendToChat: (prompt: string) => void;
  onAnalyzeScreen: (attachment: ImageAttachment, prompt: string) => void;
}

const POWERSHELL_BRIDGE_SCRIPT = String.raw`# Prism Local Windows Companion Bridge
# Runs strictly on loopback (127.0.0.1:4789) with a random per-session Bearer token.
# Automatically copies the token to your Windows clipboard on startup.
# Only safe allowlisted actions are exposed (/status, /sysinfo, /open-url). No arbitrary shell execution.

param(
  [int]$Port = 4789
)

$ErrorActionPreference = "Stop"

# Generate cryptographically random Bearer token for this session
$bytes = New-Object byte[] 24
$rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
$rng.GetBytes($bytes)
$Token = -join ($bytes | ForEach-Object { $_.ToString("x2") })
$rng.Dispose()

try { Set-Clipboard -Value $Token } catch {}

$Prefix = "http://127.0.0.1:$Port/"
$Listener = New-Object System.Net.HttpListener
$Listener.Prefixes.Add($Prefix)
$Listener.Start()

Write-Host ""
Write-Host "=====================================================" -ForegroundColor Cyan
Write-Host " Prism PC Companion Bridge is LIVE at $Prefix" -ForegroundColor Cyan
Write-Host "=====================================================" -ForegroundColor Cyan
Write-Host "Session Token (already copied to your clipboard!):" -ForegroundColor Yellow
Write-Host "  $Token" -ForegroundColor Green
Write-Host ""
Write-Host "In Prism -> Browser & PC -> PC PowerShell -> click 'Paste & Connect'." -ForegroundColor White
Write-Host "Keep this window open while connected. Press Ctrl+C to stop." -ForegroundColor DarkGray
Write-Host ""

function Send-JsonResponse($Response, [int]$StatusCode, $Payload) {
  $Response.StatusCode = $StatusCode
  $Response.ContentType = "application/json; charset=utf-8"
  $Response.Headers.Add("Access-Control-Allow-Origin", "*")
  $Response.Headers.Add("Access-Control-Allow-Headers", "Authorization, Content-Type")
  $Response.Headers.Add("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
  $Response.Headers.Add("Access-Control-Allow-Private-Network", "true")
  $Json = $Payload | ConvertTo-Json -Depth 4 -Compress
  $Buffer = [System.Text.Encoding]::UTF8.GetBytes($Json)
  $Response.ContentLength64 = $Buffer.Length
  $Response.OutputStream.Write($Buffer, 0, $Buffer.Length)
  $Response.OutputStream.Close()
}

try {
  while ($Listener.IsListening) {
    $Context = $Listener.GetContext()
    $Req = $Context.Request
    $Res = $Context.Response

    if ($Req.HttpMethod -eq "OPTIONS") {
      Send-JsonResponse $Res 200 @{ ok = $true }
      continue
    }

    $AuthHeader = $Req.Headers["Authorization"]
    if ($AuthHeader -ne "Bearer $Token") {
      Send-JsonResponse $Res 401 @{ ok = $false; error = "Invalid or missing Bearer token." }
      continue
    }

    $Path = $Req.Url.AbsolutePath.TrimEnd("/").ToLowerInvariant()
    if ([string]::IsNullOrEmpty($Path)) { $Path = "/" }

    try {
      if ($Req.HttpMethod -eq "GET" -and $Path -eq "/status") {
        Send-JsonResponse $Res 200 @{
          ok = $true
          hostname = $env:COMPUTERNAME
          user = $env:USERNAME
          psVersion = $PSVersionTable.PSVersion.ToString()
          timestamp = (Get-Date).ToUniversalTime().ToString("o")
        }
      }
      elseif ($Req.HttpMethod -eq "GET" -and $Path -eq "/sysinfo") {
        $os = Get-CimInstance Win32_OperatingSystem
        $cs = Get-CimInstance Win32_ComputerSystem
        $uptime = (Get-Date) - $os.LastBootUpTime
        Send-JsonResponse $Res 200 @{
          ok = $true
          hostname = $env:COMPUTERNAME
          os = $os.Caption
          osVersion = $os.Version
          cores = $cs.NumberOfLogicalProcessors
          memoryGB = [Math]::Round($cs.TotalPhysicalMemory / 1GB, 1)
          freeMemoryGB = [Math]::Round($os.FreePhysicalMemory / 1MB, 1)
          uptimeHours = [Math]::Round($uptime.TotalHours, 1)
          psVersion = $PSVersionTable.PSVersion.ToString()
        }
      }
      elseif ($Req.HttpMethod -eq "POST" -and $Path -eq "/open-url") {
        $Reader = New-Object System.IO.StreamReader($Req.InputStream, $Req.ContentEncoding)
        $Body = $Reader.ReadToEnd()
        $Reader.Close()
        $Parsed = $Body | ConvertFrom-Json
        $Target = [string]$Parsed.url
        $Uri = $null
        if (-not [System.Uri]::TryCreate($Target, [System.UriKind]::Absolute, [ref]$Uri)) {
          Send-JsonResponse $Res 400 @{ ok = $false; error = "Invalid URL format." }
          continue
        }
        if ($Uri.Scheme -ne "https" -and $Uri.Scheme -ne "http") {
          Send-JsonResponse $Res 400 @{ ok = $false; error = "Only http:// and https:// URLs are allowed." }
          continue
        }
        Start-Process $Uri.AbsoluteUri | Out-Null
        Send-JsonResponse $Res 200 @{ ok = $true; opened = $Uri.AbsoluteUri }
      }
      else {
        Send-JsonResponse $Res 404 @{ ok = $false; error = "Unknown endpoint. Allowed: /status, /sysinfo, /open-url" }
      }
    }
    catch {
      Send-JsonResponse $Res 500 @{ ok = $false; error = $_.Exception.Message }
    }
  }
}
finally {
  $Listener.Stop()
  $Listener.Close()
}
`;

const BAT_LAUNCHER_SCRIPT = `@echo off
title Prism PC Companion Bridge
echo Starting Prism PC Companion Bridge...
cd /d "%~dp0"
if not exist "prism-pc-bridge.ps1" (
  echo ERROR: Put prism-pc-bridge.ps1 in the same folder as start-prism-pc.bat!
  pause
  exit /b 1
)
powershell.exe -NoLogo -ExecutionPolicy Bypass -File "%~dp0prism-pc-bridge.ps1"
pause
`;

export function ControlView({ onSendToChat, onAnalyzeScreen }: ControlViewProps) {
  const [tab, setTab] = useState<'screen' | 'browser' | 'pc'>('screen');

  // Live Browser / PC Screen Capture state (uses standard browser getDisplayMedia permission dialog)
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [sharing, setSharing] = useState(false);
  const [shareLabel, setShareLabel] = useState('');
  const [screenError, setScreenError] = useState<string | null>(null);
  const [screenPrompt, setScreenPrompt] = useState(
    'Analyze what is currently visible on my screen in detail and tell me the best next actions.',
  );

  // Background Browser state
  const [browserMode, setBrowserMode] = useState<'research' | 'url'>('research');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchingWeb, setSearchingWeb] = useState(false);
  const [researchResult, setResearchResult] = useState<BackgroundResearchResponse | null>(null);
  const [pageUrl, setPageUrl] = useState('');
  const [loadingPage, setLoadingPage] = useState(false);
  const [pageResult, setPageResult] = useState<BrowserFetchResponse | null>(null);
  const [pageError, setPageError] = useState<string | null>(null);

  // PC Companion Bridge state (ephemeral in-memory only — never saved to storage or cloud)
  const [bridgeUrl, setBridgeUrl] = useState('http://127.0.0.1:4789');
  const [bridgeToken, setBridgeToken] = useState('');
  const [openUrlInput, setOpenUrlInput] = useState('https://example.com');
  const [bridgeBusy, setBridgeBusy] = useState(false);
  const [bridgeStatus, setBridgeStatus] = useState<'idle' | 'connected' | 'error'>('idle');
  const [bridgeOutput, setBridgeOutput] = useState<Record<string, unknown> | null>(null);
  const [bridgeError, setBridgeError] = useState<string | null>(null);
  const [copiedScript, setCopiedScript] = useState(false);

  const normalizedBridgeUrl = useMemo(() => {
    const trimmed = bridgeUrl.trim().replace(/\/+$/, '');
    return trimmed || 'http://127.0.0.1:4789';
  }, [bridgeUrl]);

  const stopScreenShare = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setSharing(false);
    setShareLabel('');
  };

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const startScreenShare = async () => {
    setScreenError(null);
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getDisplayMedia !== 'function') {
      setScreenError(
        'Live screen sharing is not supported in this browser. Open Prism in desktop Chrome, Edge, or Firefox.',
      );
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: { ideal: 24, max: 30 } },
        audio: false,
      });
      streamRef.current = stream;
      const track = stream.getVideoTracks()[0];
      if (track) {
        setShareLabel(track.label || 'Live shared display');
        track.onended = () => {
          stopScreenShare();
        };
      }
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
      setSharing(true);
    } catch (err) {
      const msg =
        err instanceof Error && err.name === 'NotAllowedError'
          ? 'Screen share permission was cancelled or blocked.'
          : 'Could not start live screen sharing in this browser environment.';
      setScreenError(msg);
    }
  };

  const captureAndAnalyze = () => {
    const video = videoRef.current;
    if (!video || !sharing || video.videoWidth === 0 || video.videoHeight === 0) {
      setScreenError('Start live screen sharing first before capturing a frame.');
      return;
    }
    const maxW = 1280;
    const scale = video.videoWidth > maxW ? maxW / video.videoWidth : 1;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
    const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : '';
    if (!base64) return;
    const attachment: ImageAttachment = {
      name: `live-screen-${Date.now()}.jpg`,
      mimeType: 'image/jpeg',
      data: base64,
      previewUrl: dataUrl,
    };
    onAnalyzeScreen(
      attachment,
      screenPrompt.trim() || 'Analyze what is visible on my screen right now.',
    );
  };

  const validateLoopbackUrl = (raw: string): boolean => {
    try {
      const parsed = new URL(raw);
      return (
        (parsed.protocol === 'http:' || parsed.protocol === 'https:') &&
        (parsed.hostname === '127.0.0.1' || parsed.hostname === 'localhost')
      );
    } catch {
      return false;
    }
  };

  const handleReadPage = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = pageUrl.trim();
    if (!trimmed) return;
    setLoadingPage(true);
    setPageError(null);
    setPageResult(null);
    try {
      const res = await fetch('/api/browser/fetch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: trimmed }),
      });
      const data = (await res.json()) as BrowserFetchResponse;
      if (!data.ok) {
        setPageError(data.error || 'Could not read that web page.');
        setPageResult(data);
      } else {
        setPageResult(data);
      }
    } catch {
      setPageError('Could not reach the web reader endpoint.');
    } finally {
      setLoadingPage(false);
    }
  };

  const handleResearchWeb = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    if (!trimmed) return;
    setSearchingWeb(true);
    setPageError(null);
    setResearchResult(null);
    try {
      const res = await fetch('/api/browser/research', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: trimmed, maxPages: 3 }),
      });
      const data = (await res.json()) as BackgroundResearchResponse;
      if (!data.ok) {
        setPageError(data.error || 'Background browser found no results.');
      } else {
        setResearchResult(data);
      }
    } catch {
      setPageError('Could not reach the background browser endpoint.');
    } finally {
      setSearchingWeb(false);
    }
  };

  const downloadFile = (content: string, filename: string) => {
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleCopyScript = async () => {
    try {
      await navigator.clipboard.writeText(POWERSHELL_BRIDGE_SCRIPT);
      setCopiedScript(true);
      setTimeout(() => setCopiedScript(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const callBridge = async (
    endpoint: '/status' | '/sysinfo' | '/open-url',
    method: 'GET' | 'POST',
    body?: Record<string, unknown>,
    tokenOverride?: string,
  ) => {
    const activeToken = (tokenOverride ?? bridgeToken).trim();
    setBridgeError(null);
    if (!validateLoopbackUrl(normalizedBridgeUrl)) {
      setBridgeStatus('error');
      setBridgeError(
        'Bridge URL must be a local loopback address (http://127.0.0.1:4789 or http://localhost:4789).',
      );
      return;
    }
    if (!activeToken) {
      setBridgeStatus('error');
      setBridgeError('Paste the session token shown when you run start-prism-pc.bat.');
      return;
    }
    if (endpoint === '/open-url') {
      const target = String(body?.url ?? '').trim();
      try {
        const u = new URL(target);
        if (u.protocol !== 'http:' && u.protocol !== 'https:') throw new Error('bad scheme');
      } catch {
        setBridgeError('Enter a valid http:// or https:// URL to open on your PC.');
        return;
      }
    }

    setBridgeBusy(true);
    try {
      const res = await fetch(`${normalizedBridgeUrl}${endpoint}`, {
        method,
        headers: {
          Authorization: `Bearer ${activeToken}`,
          ...(body ? { 'Content-Type': 'application/json' } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
      });
      const json = (await res.json()) as Record<string, unknown>;
      if (!res.ok || json.ok === false) {
        setBridgeStatus('error');
        setBridgeError(String(json.error || `Bridge returned HTTP ${res.status}.`));
        return;
      }
      setBridgeStatus('connected');
      setBridgeOutput(json);
    } catch {
      setBridgeStatus('error');
      setBridgeError(
        'Not connected. Confirm start-prism-pc.bat is running locally on your Windows PC. Note: some browsers block http://127.0.0.1 calls from an https:// origin.',
      );
    } finally {
      setBridgeBusy(false);
    }
  };

  const handlePasteAndConnect = async () => {
    try {
      const pasted = (await navigator.clipboard.readText()).trim();
      if (!pasted) {
        setBridgeError('Clipboard is empty. Run start-prism-pc.bat first so it copies the token.');
        return;
      }
      setBridgeToken(pasted);
      await callBridge('/status', 'GET', undefined, pasted);
    } catch {
      setBridgeError('Clipboard permission blocked — paste the token manually into the box below.');
    }
  };

  return (
    <div className="h-full overflow-y-auto prism-scroll px-4 sm:px-6 py-6 animate-view-fade">
      <div className="max-w-4xl mx-auto space-y-6 pb-8">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
          <div>
            <h1 className="text-[24px] font-semibold tracking-tight text-slate-900 dark:text-white">
              Browser &amp; PC Control
            </h1>
            <p className="text-[13.5px] text-slate-600 dark:text-slate-400 mt-1">
              Share your live browser tab or PC screen with AI, read public web pages safely, or connect Windows PowerShell in one click.
            </p>
          </div>

          <div className="inline-flex items-center gap-1 p-1 rounded-xl glass-surface shrink-0 self-start md:self-auto overflow-x-auto max-w-full">
            {([
              { id: 'screen', label: 'Live Screen', icon: Monitor },
              { id: 'browser', label: 'Background Browser', icon: Globe },
              { id: 'pc', label: 'PowerShell (.bat)', icon: Terminal },
            ] as const).map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12.5px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
                    tab === item.id
                      ? 'glass-active text-slate-900 dark:text-white'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* LIVE SCREEN TAB */}
        {tab === 'screen' && (
          <div className="space-y-4">
            <div className="glass-surface rounded-2xl p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <h2 className="text-[15.5px] font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                    <Monitor className="w-4 h-4" />
                    <span>Live Browser Tab &amp; PC Screen</span>
                  </h2>
                  <p className="text-[12.5px] text-slate-500 dark:text-slate-400">
                    Choose any browser tab, app window, or entire PC monitor via your browser&apos;s built-in secure share prompt.
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {sharing ? (
                    <button
                      type="button"
                      onClick={stopScreenShare}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-[12.5px] font-medium glass-surface text-rose-600 dark:text-rose-400 hover:bg-rose-500/12 cursor-pointer"
                    >
                      <MonitorStop className="w-4 h-4" />
                      <span>Stop Sharing</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void startScreenShare()}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-[12.5px] font-medium glass-btn-primary cursor-pointer"
                    >
                      <Monitor className="w-4 h-4" />
                      <span>Share Browser / PC Screen</span>
                    </button>
                  )}
                </div>
              </div>

              {screenError && (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/25 text-[12.5px] text-rose-600 dark:text-rose-400 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{screenError}</span>
                </div>
              )}

              <div className="relative rounded-2xl overflow-hidden bg-slate-950/60 border border-white/10 aspect-video flex items-center justify-center">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className={`w-full h-full object-contain ${sharing ? 'block' : 'hidden'}`}
                />
                {!sharing && (
                  <div className="text-center px-6 space-y-2">
                    <div className="w-12 h-12 rounded-2xl glass-active flex items-center justify-center mx-auto text-slate-300">
                      <Monitor className="w-5 h-5" />
                    </div>
                    <div className="text-[14px] font-medium text-slate-200">
                      No screen shared yet
                    </div>
                    <p className="text-[12.5px] text-slate-400 max-w-sm mx-auto">
                      Click <strong>Share Browser / PC Screen</strong> above to preview your live browser tab, PowerShell, eBay, YouTube Studio, or full PC desktop — then capture a frame for instant AI analysis.
                    </p>
                  </div>
                )}
                {sharing && (
                  <div className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-black/65 backdrop-blur-md text-[11.5px] font-medium text-emerald-300 flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                    <span className="truncate max-w-[240px]">{shareLabel || 'Live'}</span>
                  </div>
                )}
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="text"
                  value={screenPrompt}
                  onChange={(e) => setScreenPrompt(e.target.value)}
                  placeholder="Ask AI what to check on your screen..."
                  className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl text-[13px] glass-surface text-slate-900 dark:text-white placeholder:text-slate-400 outline-none"
                />
                <button
                  type="button"
                  disabled={!sharing}
                  onClick={captureAndAnalyze}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-[13px] font-medium glass-btn-primary cursor-pointer disabled:opacity-40 shrink-0"
                >
                  <Camera className="w-4 h-4" />
                  <span>Capture &amp; Analyze</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* BACKGROUND BROWSER TAB */}
        {tab === 'browser' && (
          <div className="space-y-4">
            <div className="flex items-center gap-1.5 p-1 rounded-xl glass-surface w-fit">
              <button
                type="button"
                onClick={() => setBrowserMode('research')}
                className={`px-3 py-1.5 rounded-lg text-[12.5px] font-medium cursor-pointer transition-colors ${
                  browserMode === 'research'
                    ? 'glass-active text-slate-900 dark:text-white'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                Autonomous Search &amp; Research
              </button>
              <button
                type="button"
                onClick={() => setBrowserMode('url')}
                className={`px-3 py-1.5 rounded-lg text-[12.5px] font-medium cursor-pointer transition-colors ${
                  browserMode === 'url'
                    ? 'glass-active text-slate-900 dark:text-white'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                Open Specific URL
              </button>
            </div>

            {browserMode === 'research' ? (
              <form onSubmit={(e) => void handleResearchWeb(e)} className="glass-surface rounded-2xl p-4 space-y-3">
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <div className="relative flex-1 min-w-0">
                    <Globe className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Ask background browser to search & read top pages..."
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl text-[13.5px] glass-surface text-slate-900 dark:text-white placeholder:text-slate-400 outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={searchingWeb || !searchQuery.trim()}
                    className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-[13px] font-medium glass-btn-primary cursor-pointer disabled:opacity-50 shrink-0"
                  >
                    {searchingWeb ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Globe className="w-4 h-4" />
                    )}
                    <span>{searchingWeb ? 'Browsing…' : 'Browse & Research'}</span>
                  </button>
                </div>
                <p className="text-[12px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  <span>
                    Searches the live web, opens top public pages in parallel in the background, strips scripts safely, and feeds clean text directly to Prism Agent chat.
                  </span>
                </p>
              </form>
            ) : (
              <form onSubmit={(e) => void handleReadPage(e)} className="glass-surface rounded-2xl p-4 space-y-3">
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <div className="relative flex-1 min-w-0">
                    <Globe className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                    <input
                      type="text"
                      value={pageUrl}
                      onChange={(e) => setPageUrl(e.target.value)}
                      placeholder="https://example.com"
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl text-[13.5px] glass-surface text-slate-900 dark:text-white placeholder:text-slate-400 outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={loadingPage || !pageUrl.trim()}
                    className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-[13px] font-medium glass-btn-primary cursor-pointer disabled:opacity-50 shrink-0"
                  >
                    {loadingPage ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Globe className="w-4 h-4" />
                    )}
                    <span>Read Page</span>
                  </button>
                </div>
                <p className="text-[12px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  <span>
                    Blocks private/loopback IPs, limits response size, and strips scripts. Agent mode can also browse automatically during chat.
                  </span>
                </p>
              </form>
            )}

            {browserMode === 'research' && researchResult && (
              <div className="glass-surface rounded-2xl p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-[15.5px] font-semibold text-slate-900 dark:text-white">
                    Background Browser Trace · “{researchResult.query}”
                  </h2>
                  <button
                    type="button"
                    onClick={() => {
                      const digest = researchResult.pages
                        .filter((p) => p.ok)
                        .map(
                          (p, i) =>
                            `Source ${i + 1}: ${p.title || p.url} (${p.finalUrl || p.url})\n${(p.text || '').slice(0, 1400)}`,
                        )
                        .join('\n\n---\n\n');
                      onSendToChat(
                        `Synthesize the latest accurate answer for "${researchResult.query}" using these live background browser sources:\n\n${digest}`,
                      );
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-[12.5px] font-medium glass-btn-primary cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Send Research to Chat</span>
                  </button>
                </div>

                <div className="space-y-1.5">
                  {researchResult.steps.map((st, idx) => (
                    <div
                      key={idx}
                      className="flex items-center gap-2 text-[12px] font-mono px-3 py-1.5 rounded-lg bg-slate-950/5 dark:bg-black/25"
                    >
                      <span className={st.ok ? 'text-emerald-500' : 'text-amber-500'}>
                        {st.ok ? '✓' : '!'}
                      </span>
                      <span className="font-semibold text-slate-800 dark:text-slate-100 shrink-0">
                        {st.action}:
                      </span>
                      <span className="text-slate-600 dark:text-slate-300 truncate">{st.detail}</span>
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {researchResult.searchResults.slice(0, 6).map((item) => (
                    <a
                      key={item.url}
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-3 rounded-xl glass-surface glass-surface-interactive space-y-1 block min-w-0"
                    >
                      <div className="text-[13px] font-semibold text-sky-600 dark:text-sky-400 truncate">
                        {item.title}
                      </div>
                      <div className="text-[11.5px] text-slate-600 dark:text-slate-400 line-clamp-2">
                        {item.snippet}
                      </div>
                    </a>
                  ))}
                </div>
              </div>
            )}

            {pageError && (
              <div className="glass-surface rounded-2xl p-4 border border-rose-500/25 flex items-start gap-2.5 text-[13px] text-rose-600 dark:text-rose-400">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{pageError}</span>
              </div>
            )}

            {pageResult && pageResult.ok && (
              <div className="glass-surface rounded-2xl p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="text-[17px] font-semibold text-slate-900 dark:text-white">
                      {pageResult.title || pageResult.finalUrl || pageResult.url}
                    </h2>
                    {pageResult.description && (
                      <p className="text-[13px] text-slate-600 dark:text-slate-400 mt-1">
                        {pageResult.description}
                      </p>
                    )}
                    <a
                      href={pageResult.finalUrl || pageResult.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[12px] text-sky-600 dark:text-sky-400 hover:underline mt-1.5 break-all"
                    >
                      <span>{pageResult.finalUrl || pageResult.url}</span>
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      const excerpt = (pageResult.text || '').slice(0, 2600);
                      onSendToChat(
                        `Analyze and summarize this web page (${pageResult.finalUrl || pageResult.url}):\n\nTitle: ${pageResult.title || ''}\n\n${excerpt}`,
                      );
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-[12.5px] font-medium glass-btn-primary cursor-pointer shrink-0"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Send to Agent Chat</span>
                  </button>
                </div>

                <div className="rounded-xl bg-slate-950/5 dark:bg-black/30 border border-slate-900/6 dark:border-white/8 p-4 max-h-80 overflow-y-auto prism-scroll">
                  <pre className="whitespace-pre-wrap break-words text-[12.5px] leading-relaxed font-sans text-slate-800 dark:text-slate-200">
                    {pageResult.text || 'No readable text extracted.'}
                  </pre>
                </div>

                {Array.isArray(pageResult.links) && pageResult.links.length > 0 && (
                  <div className="space-y-2">
                    <div className="text-[12px] font-medium text-slate-500 dark:text-slate-400">
                      Discovered links ({pageResult.links.length})
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      {pageResult.links.map((link) => (
                        <a
                          key={link.url}
                          href={link.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl glass-surface glass-surface-interactive text-[12.5px] text-slate-700 dark:text-slate-200 min-w-0"
                        >
                          <span className="truncate">{link.text}</span>
                          <ExternalLink className="w-3 h-3 shrink-0 text-slate-400" />
                        </a>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* POWERSHELL (.BAT) TAB */}
        {tab === 'pc' && (
          <div className="space-y-4">
            {/* Easy 3-Step One-Click Launcher */}
            <div className="glass-surface rounded-2xl p-5 space-y-4">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl glass-active flex items-center justify-center shrink-0">
                  <Laptop className="w-4 h-4 text-slate-800 dark:text-slate-100" />
                </div>
                <div className="space-y-1 text-[13px] leading-relaxed text-slate-600 dark:text-slate-300">
                  <div className="font-semibold text-slate-900 dark:text-white">
                    Super-Easy Windows .bat + PowerShell Connection
                  </div>
                  <p>
                    1. Download <strong>both files</strong> into the same folder. &nbsp;2. Double-click <strong>start-prism-pc.bat</strong> (it copies the session token automatically). &nbsp;3. Click <strong>Paste &amp; Connect</strong> below.
                  </p>
                  <p className="text-[12px] text-slate-500 dark:text-slate-400">
                    Runs strictly locally on <span className="font-mono">127.0.0.1:4789</span> with safe allowlisted actions only (<span className="font-mono">/status</span>, <span className="font-mono">/sysinfo</span>, <span className="font-mono">/open-url</span>) — no arbitrary shell commands can be run from the cloud.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => downloadFile(BAT_LAUNCHER_SCRIPT, 'start-prism-pc.bat')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-[12.5px] font-medium glass-btn-primary cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>1. Download start-prism-pc.bat</span>
                </button>
                <button
                  type="button"
                  onClick={() => downloadFile(POWERSHELL_BRIDGE_SCRIPT, 'prism-pc-bridge.ps1')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-[12.5px] font-medium glass-surface glass-surface-interactive text-slate-900 dark:text-white cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>2. Download prism-pc-bridge.ps1</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleCopyScript()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-[12px] font-medium glass-surface glass-surface-interactive text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  {copiedScript ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedScript ? 'Copied' : 'Copy .ps1'}</span>
                </button>
              </div>
            </div>

            {/* Test Local Connection */}
            <div className="glass-surface rounded-2xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-[15px] font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                  <Terminal className="w-4 h-4" />
                  <span>Connect Local PC Bridge</span>
                </h2>
                <span
                  className={`text-[12px] font-medium ${
                    bridgeStatus === 'connected'
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {bridgeStatus === 'connected' ? 'Connected' : 'Not connected'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[12px] font-medium text-slate-600 dark:text-slate-400">
                    Local Bridge URL
                  </label>
                  <input
                    type="text"
                    value={bridgeUrl}
                    onChange={(e) => setBridgeUrl(e.target.value)}
                    placeholder="http://127.0.0.1:4789"
                    className="w-full px-3 py-2 rounded-xl text-[13px] font-mono glass-surface text-slate-900 dark:text-white outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[12px] font-medium text-slate-600 dark:text-slate-400">
                    Session Token (memory only)
                  </label>
                  <input
                    type="password"
                    value={bridgeToken}
                    onChange={(e) => setBridgeToken(e.target.value)}
                    autoComplete="off"
                    placeholder="Click Paste & Connect after launching .bat"
                    className="w-full px-3 py-2 rounded-xl text-[13px] font-mono glass-surface text-slate-900 dark:text-white outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={bridgeBusy}
                  onClick={() => void handlePasteAndConnect()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-[12.5px] font-medium glass-btn-primary cursor-pointer disabled:opacity-50"
                >
                  {bridgeBusy ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <ClipboardPaste className="w-3.5 h-3.5" />
                  )}
                  <span>Paste &amp; Connect</span>
                </button>
                <button
                  type="button"
                  disabled={bridgeBusy}
                  onClick={() => void callBridge('/status', 'GET')}
                  className="px-3.5 py-2 rounded-xl text-[12.5px] font-medium glass-surface glass-surface-interactive text-slate-800 dark:text-slate-100 cursor-pointer disabled:opacity-50"
                >
                  Test /status
                </button>
                <button
                  type="button"
                  disabled={bridgeBusy}
                  onClick={() => void callBridge('/sysinfo', 'GET')}
                  className="px-3.5 py-2 rounded-xl text-[12.5px] font-medium glass-surface glass-surface-interactive text-slate-800 dark:text-slate-100 cursor-pointer disabled:opacity-50"
                >
                  Read /sysinfo
                </button>
              </div>

              <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-slate-900/6 dark:border-white/7">
                <input
                  type="text"
                  value={openUrlInput}
                  onChange={(e) => setOpenUrlInput(e.target.value)}
                  placeholder="https://example.com"
                  className="flex-1 min-w-0 px-3 py-2 rounded-xl text-[13px] glass-surface text-slate-900 dark:text-white outline-none"
                />
                <button
                  type="button"
                  disabled={bridgeBusy}
                  onClick={() => void callBridge('/open-url', 'POST', { url: openUrlInput.trim() })}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-[12.5px] font-medium glass-surface glass-surface-interactive text-slate-800 dark:text-slate-100 cursor-pointer shrink-0 disabled:opacity-50"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Open URL on PC</span>
                </button>
              </div>

              {bridgeError && (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/25 text-[12.5px] text-rose-600 dark:text-rose-400">
                  {bridgeError}
                </div>
              )}

              {bridgeOutput && (
                <pre className="p-3.5 rounded-xl bg-slate-950/5 dark:bg-black/35 border border-slate-900/6 dark:border-white/8 text-[12px] font-mono text-slate-800 dark:text-slate-200 overflow-x-auto">
                  {JSON.stringify(bridgeOutput, null, 2)}
                </pre>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
