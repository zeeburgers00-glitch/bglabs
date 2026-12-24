/**
 * Generates real downloadable BG AI Desktop v3.5 Full Installer & Companion Suite.
 *
 * Honesty & Security Model:
 * - Web containers cannot host fake 500 MB padded dummy binaries. Instead, our real
 *   automated installer script downloads & builds the genuine ~220–500 MB+ standalone
 *   Electron/Chromium desktop runtime (plus optional Ollama offline AI, FFmpeg & yt-dlp)
 *   directly on the user's PC from official sources.
 * - The local PC bridge binds strictly to loopback (127.0.0.1:4789), uses a random
 *   per-session Bearer token auto-copied to clipboard AND written to the user-local
 *   %LOCALAPPDATA%\BG-AI-Desktop\bridge-token.txt file for zero-click Electron preload
 *   auto-pairing, and exposes ONLY safe allowlisted OS actions.
 */

export const DESKTOP_BUNDLE_FILES = new Map<
  string,
  { contentType: string; build: (appUrl: string) => string }
>([
  [
    'Install-BG-AI-Desktop.bat',
    {
      contentType: 'text/plain; charset=utf-8',
      build: (appUrl) => buildFullInstallerBat(appUrl),
    },
  ],
  [
    'BG-AI-Desktop-Full-Installer.ps1',
    {
      contentType: 'text/plain; charset=utf-8',
      build: (appUrl) => buildFullInstallerPs1(appUrl),
    },
  ],
  [
    'bg-ai-desktop-bridge.ps1',
    {
      contentType: 'text/plain; charset=utf-8',
      build: () => POWER_SHELL_BRIDGE_V35,
    },
  ],
  [
    'Start-BG-AI-Desktop.bat',
    {
      contentType: 'text/plain; charset=utf-8',
      build: (appUrl) => buildBatLauncher(appUrl),
    },
  ],
  [
    'electron-main.cjs',
    {
      contentType: 'application/javascript; charset=utf-8',
      build: (appUrl) => buildElectronMainV35(appUrl),
    },
  ],
  [
    'electron-preload.cjs',
    {
      contentType: 'application/javascript; charset=utf-8',
      build: () => ELECTRON_PRELOAD_V35,
    },
  ],
  [
    'electron-package.json',
    {
      contentType: 'application/json; charset=utf-8',
      build: () => ELECTRON_PACKAGE_JSON_V35,
    },
  ],
  [
    'install-bg-ai.sh',
    {
      contentType: 'text/x-shellscript; charset=utf-8',
      build: (appUrl) => buildUnixInstaller(appUrl),
    },
  ],
  [
    'README-BG-AI-Desktop.txt',
    {
      contentType: 'text/plain; charset=utf-8',
      build: (appUrl) => buildReadmeV35(appUrl),
    },
  ],
]);

export function sanitizeAppUrl(raw: string | undefined): string {
  const fallback = 'https://ais-pre-wv2wlh3fdmyubsae2ehol6-811893567769.asia-southeast1.run.app';
  if (!raw) return fallback;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return fallback;
    return parsed.origin;
  } catch {
    return fallback;
  }
}

const POWER_SHELL_BRIDGE_V35 = String.raw`# BG AI Desktop Live Companion Bridge v3.5 (Ultra-Stable Power Edition)
# Binds strictly to loopback http://127.0.0.1:4789 with a random Bearer session token.
# Copies token to clipboard AND saves to %LOCALAPPDATA%\BG-AI-Desktop\bridge-token.txt
# for zero-click auto-pairing inside BG AI Electron Desktop.
# Safe allowlisted OS actions only — NO arbitrary remote shell execution.

param(
  [int]$Port = 4789
)

$ErrorActionPreference = "Continue"
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
try { Add-Type -AssemblyName System.Speech } catch {}

# Win32 helpers for windows, media keys, lock, and screen power
$Win32Code = @"
using System;
using System.Runtime.InteropServices;
public static class BGAIDesktopNativeV35 {
  [DllImport("user32.dll")]
  public static extern bool SetForegroundWindow(IntPtr hWnd);
  [DllImport("user32.dll")]
  public static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);
  [DllImport("user32.dll")]
  public static extern bool PostMessage(IntPtr hWnd, uint Msg, IntPtr wParam, IntPtr lParam);
  [DllImport("user32.dll")]
  public static extern void keybd_event(byte bVk, byte bScan, uint dwFlags, UIntPtr dwExtraInfo);
  [DllImport("user32.dll")]
  public static extern bool LockWorkStation();
  [DllImport("user32.dll")]
  public static extern IntPtr SendMessage(IntPtr hWnd, uint Msg, IntPtr wParam, IntPtr lParam);
  public const int SW_MINIMIZE = 6;
  public const int SW_MAXIMIZE = 3;
  public const int SW_RESTORE = 9;
  public const uint WM_CLOSE = 0x0010;
  public const uint WM_SYSCOMMAND = 0x0112;
  public static readonly IntPtr SC_MONITORPOWER = new IntPtr(0xF170);
  public static readonly IntPtr HWND_BROADCAST = new IntPtr(0xFFFF);
  public const uint KEYEVENTF_KEYUP = 0x0002;
}
"@
try { Add-Type -TypeDefinition $Win32Code -Language CSharp } catch {}

# Generate strong per-session Bearer token
$bytes = New-Object byte[] 24
$rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
$rng.GetBytes($bytes)
$Token = -join ($bytes | ForEach-Object { $_.ToString("x2") })
$rng.Dispose()

# Persist token locally for Electron zero-click auto-pair
try {
  $TokenDir = Join-Path $env:LOCALAPPDATA "BG-AI-Desktop"
  New-Item -ItemType Directory -Force -Path $TokenDir | Out-Null
  Set-Content -Path (Join-Path $TokenDir "bridge-token.txt") -Value $Token -NoNewline -Encoding ASCII
} catch {}
try { Set-Clipboard -Value $Token } catch {}

$Prefix = "http://127.0.0.1:$Port/"
$Listener = New-Object System.Net.HttpListener
$Listener.Prefixes.Add($Prefix)
try {
  $Listener.Start()
} catch {
  Write-Host "[!] Port $Port may already be in use by another BG AI Bridge instance." -ForegroundColor Yellow
  Write-Host "    Close the old bridge window or run with -Port 4790." -ForegroundColor Yellow
  exit 1
}

Write-Host ""
Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "   BG AI Desktop Companion Bridge v3.5 LIVE" -ForegroundColor Cyan
Write-Host "   Listening at $Prefix" -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "Session Token (copied to clipboard & auto-paired for Electron):" -ForegroundColor Yellow
Write-Host "  $Token" -ForegroundColor Green
Write-Host ""
Write-Host "20+ Apps | Windows | Screenshot | Processes | Disks | TTS | Folders | Power" -ForegroundColor DarkGray
Write-Host "Press Ctrl+C to stop the bridge." -ForegroundColor DarkGray
Write-Host ""

$AllowedApps = @{
  "notepad"    = "notepad.exe"
  "calc"       = "calc.exe"
  "explorer"   = "explorer.exe"
  "mspaint"    = "mspaint.exe"
  "taskmgr"    = "taskmgr.exe"
  "settings"   = "ms-settings:"
  "camera"     = "microsoft.windows.camera:"
  "vscode"     = "code"
  "chrome"     = "chrome.exe"
  "edge"       = "msedge.exe"
  "whatsapp"   = "https://web.whatsapp.com"
  "cmd"        = "cmd.exe"
  "powershell" = "powershell.exe"
  "terminal"   = "wt.exe"
  "control"    = "control.exe"
  "snipping"   = "ms-screenclip:"
  "sound"      = "ms-settings:sound"
  "network"    = "ms-settings:network"
  "store"      = "ms-windows-store:"
  "spotify"    = "spotify:"
  "discord"    = "discord:"
  "telegram"   = "tg:"
  "word"       = "winword.exe"
  "excel"      = "excel.exe"
  "powerpoint" = "powerpnt.exe"
}

$AllowedFolders = @{
  "home"      = $env:USERPROFILE
  "desktop"   = [Environment]::GetFolderPath("Desktop")
  "downloads" = (Join-Path $env:USERPROFILE "Downloads")
  "documents" = [Environment]::GetFolderPath("MyDocuments")
  "pictures"  = [Environment]::GetFolderPath("MyPictures")
  "videos"    = [Environment]::GetFolderPath("MyVideos")
  "music"     = [Environment]::GetFolderPath("MyMusic")
  "temp"      = $env:TEMP
}

$MediaKeys = @{
  "playpause" = 0xB3
  "next"      = 0xB0
  "prev"      = 0xB1
  "mute"      = 0xAD
  "voldown"   = 0xAE
  "volup"     = 0xAF
}

$ProtectedProcesses = @(
  "system", "idle", "smss", "csrss", "wininit", "services", "lsass",
  "svchost", "winlogon", "fontdrvhost", "dwm", "explorer", "powershell", "pwsh"
)

function Add-CorsHeaders($Request, $Response) {
  $Origin = $Request.Headers["Origin"]
  if ([string]::IsNullOrWhiteSpace($Origin)) { $Origin = "*" }
  try { $Response.Headers.Set("Access-Control-Allow-Origin", $Origin) } catch {}
  try { $Response.Headers.Set("Vary", "Origin") } catch {}
  try { $Response.Headers.Set("Access-Control-Allow-Headers", "Authorization, Content-Type") } catch {}
  try { $Response.Headers.Set("Access-Control-Allow-Methods", "GET, POST, OPTIONS") } catch {}
  try { $Response.Headers.Set("Access-Control-Allow-Private-Network", "true") } catch {}
  try { $Response.Headers.Set("Cache-Control", "no-store") } catch {}
}

function Send-Json($Request, $Response, [int]$StatusCode, $Payload) {
  try {
    $Response.StatusCode = $StatusCode
    $Response.ContentType = "application/json; charset=utf-8"
    Add-CorsHeaders $Request $Response
    $Json = $Payload | ConvertTo-Json -Depth 5 -Compress
    $Buffer = [System.Text.Encoding]::UTF8.GetBytes($Json)
    $Response.ContentLength64 = $Buffer.Length
    $Response.OutputStream.Write($Buffer, 0, $Buffer.Length)
  } catch {
    # Client aborted or closed socket — ignore cleanly so listener never crashes
  } finally {
    try { $Response.OutputStream.Close() } catch {}
  }
}

function Read-JsonBody($Request) {
  try {
    $Reader = New-Object System.IO.StreamReader($Request.InputStream, [System.Text.Encoding]::UTF8)
    $Raw = $Reader.ReadToEnd()
    $Reader.Close()
    if ([string]::IsNullOrWhiteSpace($Raw)) { return @{} }
    return ($Raw.TrimStart([char]0xFEFF) | ConvertFrom-Json)
  } catch {
    return @{}
  }
}

function Show-Toast([string]$Title, [string]$Body) {
  $Notify = New-Object System.Windows.Forms.NotifyIcon
  $Notify.Icon = [System.Drawing.SystemIcons]::Information
  $Notify.Visible = $true
  $Notify.BalloonTipTitle = $Title
  $Notify.BalloonTipText = $Body
  $Notify.ShowBalloonTip(4500)
  Start-Sleep -Milliseconds 300
  $Notify.Dispose()
}

try {
  while ($Listener.IsListening) {
    $Context = $null
    try {
      $Context = $Listener.GetContext()
    } catch {
      continue
    }

    $Req = $Context.Request
    $Res = $Context.Response

    if ($Req.HttpMethod -eq "OPTIONS") {
      try {
        $Res.StatusCode = 204
        Add-CorsHeaders $Req $Res
        $Res.OutputStream.Close()
      } catch {}
      continue
    }

    $AuthHeader = $Req.Headers["Authorization"]
    if ($AuthHeader -ne "Bearer $Token") {
      Send-Json $Req $Res 401 @{ ok = $false; error = "Invalid or missing Bearer token." }
      continue
    }

    $Path = $Req.Url.AbsolutePath.TrimEnd("/").ToLowerInvariant()
    if ([string]::IsNullOrEmpty($Path)) { $Path = "/" }

    try {
      if ($Req.HttpMethod -eq "GET" -and $Path -eq "/status") {
        $bat = Get-CimInstance Win32_Battery -ErrorAction SilentlyContinue | Select-Object -First 1
        Send-Json $Req $Res 200 @{
          ok = $true
          version = "3.5"
          hostname = $env:COMPUTERNAME
          user = $env:USERNAME
          psVersion = $PSVersionTable.PSVersion.ToString()
          batteryPct = if ($bat) { $bat.EstimatedChargeRemaining } else { $null }
          timestamp = (Get-Date).ToUniversalTime().ToString("o")
        }
      }
      elseif ($Req.HttpMethod -eq "GET" -and $Path -eq "/sysinfo") {
        $os = Get-CimInstance Win32_OperatingSystem
        $cs = Get-CimInstance Win32_ComputerSystem
        $disk = Get-CimInstance Win32_LogicalDisk -Filter "DeviceID='C:'" -ErrorAction SilentlyContinue
        $bat = Get-CimInstance Win32_Battery -ErrorAction SilentlyContinue | Select-Object -First 1
        $uptime = (Get-Date) - $os.LastBootUpTime
        $cpuPct = $null
        try {
          $cpuSample = Get-CimInstance Win32_Processor -ErrorAction SilentlyContinue | Measure-Object -Property LoadPercentage -Average
          if ($cpuSample -and $null -ne $cpuSample.Average) { $cpuPct = [Math]::Round($cpuSample.Average, 0) }
        } catch {}
        Send-Json $Req $Res 200 @{
          ok = $true
          version = "3.5"
          hostname = $env:COMPUTERNAME
          os = $os.Caption
          osVersion = $os.Version
          cores = $cs.NumberOfLogicalProcessors
          cpuPct = $cpuPct
          memoryGB = [Math]::Round($cs.TotalPhysicalMemory / 1GB, 1)
          freeMemoryGB = [Math]::Round($os.FreePhysicalMemory / 1MB, 1)
          diskFreeGB = if ($disk) { [Math]::Round($disk.FreeSpace / 1GB, 1) } else { $null }
          batteryPct = if ($bat) { $bat.EstimatedChargeRemaining } else { $null }
          uptimeHours = [Math]::Round($uptime.TotalHours, 1)
          psVersion = $PSVersionTable.PSVersion.ToString()
        }
      }
      elseif ($Req.HttpMethod -eq "GET" -and $Path -eq "/screenshot") {
        $Bounds = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds
        $Bitmap = New-Object System.Drawing.Bitmap($Bounds.Width, $Bounds.Height)
        $Graphics = [System.Drawing.Graphics]::FromImage($Bitmap)
        $Graphics.CopyFromScreen($Bounds.Location, [System.Drawing.Point]::Empty, $Bounds.Size)
        # Scale down smoothly for fast vision transfer
        $MaxW = 1280
        if ($Bitmap.Width -gt $MaxW) {
          $Scale = $MaxW / $Bitmap.Width
          $NewH = [int][Math]::Round($Bitmap.Height * $Scale)
          $Resized = New-Object System.Drawing.Bitmap($MaxW, $NewH)
          $Rg = [System.Drawing.Graphics]::FromImage($Resized)
          $Rg.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
          $Rg.DrawImage($Bitmap, 0, 0, $MaxW, $NewH)
          $Rg.Dispose()
          $Graphics.Dispose()
          $Bitmap.Dispose()
          $Bitmap = $Resized
        } else {
          $Graphics.Dispose()
        }
        $Ms = New-Object System.IO.MemoryStream
        $Encoder = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq "image/jpeg" } | Select-Object -First 1
        $EncParams = New-Object System.Drawing.Imaging.EncoderParameters(1)
        $EncParams.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter([System.Drawing.Imaging.Encoder]::Quality, 72L)
        $Bitmap.Save($Ms, $Encoder, $EncParams)
        $Base64 = [Convert]::ToBase64String($Ms.ToArray())
        $W = $Bitmap.Width
        $H = $Bitmap.Height
        $Ms.Dispose()
        $Bitmap.Dispose()
        Send-Json $Req $Res 200 @{
          ok = $true
          mimeType = "image/jpeg"
          width = $W
          height = $H
          data = $Base64
        }
      }
      elseif ($Req.HttpMethod -eq "GET" -and $Path -eq "/disks") {
        $disks = Get-CimInstance Win32_LogicalDisk -Filter "DriveType=3" | ForEach-Object {
          @{
            drive = $_.DeviceID
            label = $_.VolumeName
            totalGB = [Math]::Round($_.Size / 1GB, 1)
            freeGB = [Math]::Round($_.FreeSpace / 1GB, 1)
          }
        }
        Send-Json $Req $Res 200 @{ ok = $true; disks = @($disks) }
      }
      elseif ($Req.HttpMethod -eq "GET" -and $Path -eq "/processes") {
        $procs = Get-Process | Sort-Object WorkingSet64 -Descending | Select-Object -First 18 | ForEach-Object {
          @{
            id = $_.Id
            name = $_.ProcessName
            memMB = [Math]::Round($_.WorkingSet64 / 1MB, 1)
            cpuSec = if ($_.CPU) { [Math]::Round($_.CPU, 1) } else { 0 }
          }
        }
        Send-Json $Req $Res 200 @{ ok = $true; processes = @($procs) }
      }
      elseif ($Req.HttpMethod -eq "POST" -and $Path -eq "/kill-process") {
        $Body = Read-JsonBody $Req
        $ProcId = 0
        if (-not [int]::TryParse([string]$Body.id, [ref]$ProcId) -or $ProcId -le 4) {
          Send-Json $Req $Res 400 @{ ok = $false; error = "Valid process ID required." }
          continue
        }
        $Target = Get-Process -Id $ProcId -ErrorAction SilentlyContinue
        if (-not $Target) {
          Send-Json $Req $Res 404 @{ ok = $false; error = "Process not found." }
          continue
        }
        if ($ProtectedProcesses -contains $Target.ProcessName.ToLowerInvariant()) {
          Send-Json $Req $Res 403 @{ ok = $false; error = "Protected system process cannot be closed." }
          continue
        }
        Stop-Process -Id $ProcId -Force -ErrorAction Stop
        Send-Json $Req $Res 200 @{ ok = $true; killed = $Target.ProcessName; id = $ProcId }
      }
      elseif ($Req.HttpMethod -eq "GET" -and $Path -eq "/windows") {
        $wins = Get-Process | Where-Object { $_.MainWindowHandle -ne 0 -and -not [string]::IsNullOrWhiteSpace($_.MainWindowTitle) } |
          Select-Object -First 30 Id, ProcessName, MainWindowTitle |
          ForEach-Object { @{ id = $_.Id; process = $_.ProcessName; title = $_.MainWindowTitle } }
        Send-Json $Req $Res 200 @{ ok = $true; windows = @($wins) }
      }
      elseif ($Req.HttpMethod -eq "POST" -and $Path -eq "/focus-window") {
        $Body = Read-JsonBody $Req
        $Query = ([string]$Body.title).Trim().ToLowerInvariant()
        $Match = Get-Process | Where-Object { $_.MainWindowHandle -ne 0 -and $_.MainWindowTitle.ToLowerInvariant().Contains($Query) } | Select-Object -First 1
        if (-not $Match) {
          Send-Json $Req $Res 404 @{ ok = $false; error = "No open window matching '$Query'." }
          continue
        }
        [BGAIDesktopNativeV35]::ShowWindow($Match.MainWindowHandle, [BGAIDesktopNativeV35]::SW_RESTORE) | Out-Null
        [BGAIDesktopNativeV35]::SetForegroundWindow($Match.MainWindowHandle) | Out-Null
        Send-Json $Req $Res 200 @{ ok = $true; focused = $Match.MainWindowTitle }
      }
      elseif ($Req.HttpMethod -eq "POST" -and $Path -eq "/window-action") {
        $Body = Read-JsonBody $Req
        $Action = ([string]$Body.action).Trim().ToLowerInvariant()
        $Query = ([string]$Body.title).Trim().ToLowerInvariant()
        $Match = $null
        if ([string]::IsNullOrWhiteSpace($Query)) {
          $Match = Get-Process | Where-Object { $_.MainWindowHandle -ne 0 -and -not [string]::IsNullOrWhiteSpace($_.MainWindowTitle) } | Select-Object -First 1
        } else {
          $Match = Get-Process | Where-Object { $_.MainWindowHandle -ne 0 -and $_.MainWindowTitle.ToLowerInvariant().Contains($Query) } | Select-Object -First 1
        }
        if (-not $Match) {
          Send-Json $Req $Res 404 @{ ok = $false; error = "Matching window not found." }
          continue
        }
        switch ($Action) {
          "minimize" { [BGAIDesktopNativeV35]::ShowWindow($Match.MainWindowHandle, [BGAIDesktopNativeV35]::SW_MINIMIZE) | Out-Null }
          "maximize" { [BGAIDesktopNativeV35]::ShowWindow($Match.MainWindowHandle, [BGAIDesktopNativeV35]::SW_MAXIMIZE) | Out-Null }
          "restore"  { [BGAIDesktopNativeV35]::ShowWindow($Match.MainWindowHandle, [BGAIDesktopNativeV35]::SW_RESTORE) | Out-Null }
          "focus"    {
            [BGAIDesktopNativeV35]::ShowWindow($Match.MainWindowHandle, [BGAIDesktopNativeV35]::SW_RESTORE) | Out-Null
            [BGAIDesktopNativeV35]::SetForegroundWindow($Match.MainWindowHandle) | Out-Null
          }
          "close" {
            if ($ProtectedProcesses -contains $Match.ProcessName.ToLowerInvariant()) {
              Send-Json $Req $Res 403 @{ ok = $false; error = "Protected window cannot be closed." }
              continue
            }
            [BGAIDesktopNativeV35]::PostMessage($Match.MainWindowHandle, [BGAIDesktopNativeV35]::WM_CLOSE, [IntPtr]::Zero, [IntPtr]::Zero) | Out-Null
          }
          default {
            Send-Json $Req $Res 400 @{ ok = $false; error = "Invalid window action." }
            continue
          }
        }
        Send-Json $Req $Res 200 @{ ok = $true; action = $Action; title = $Match.MainWindowTitle }
      }
      elseif ($Req.HttpMethod -eq "POST" -and $Path -eq "/open-folder") {
        $Body = Read-JsonBody $Req
        $Key = ([string]$Body.folder).Trim().ToLowerInvariant()
        if (-not $AllowedFolders.ContainsKey($Key)) {
          Send-Json $Req $Res 400 @{ ok = $false; error = "Folder not in allowlist." }
          continue
        }
        $FolderPath = $AllowedFolders[$Key]
        if (Test-Path $FolderPath) {
          Start-Process explorer.exe -ArgumentList ('"' + $FolderPath + '"') | Out-Null
          Send-Json $Req $Res 200 @{ ok = $true; folder = $Key; path = $FolderPath }
        } else {
          Send-Json $Req $Res 404 @{ ok = $false; error = "Folder does not exist." }
        }
      }
      elseif ($Req.HttpMethod -eq "POST" -and $Path -eq "/speak") {
        $Body = Read-JsonBody $Req
        $Text = [string]$Body.text
        if ([string]::IsNullOrWhiteSpace($Text)) {
          Send-Json $Req $Res 400 @{ ok = $false; error = "Text required." }
          continue
        }
        $Synth = New-Object System.Speech.Synthesis.SpeechSynthesizer
        $Synth.SpeakAsync($Text.Substring(0, [Math]::Min($Text.Length, 400))) | Out-Null
        Send-Json $Req $Res 200 @{ ok = $true; speaking = $true }
      }
      elseif ($Req.HttpMethod -eq "POST" -and $Path -eq "/lock") {
        [BGAIDesktopNativeV35]::LockWorkStation() | Out-Null
        Send-Json $Req $Res 200 @{ ok = $true; locked = $true }
      }
      elseif ($Req.HttpMethod -eq "POST" -and $Path -eq "/power") {
        $Body = Read-JsonBody $Req
        $Action = ([string]$Body.action).Trim().ToLowerInvariant()
        switch ($Action) {
          "lock" {
            [BGAIDesktopNativeV35]::LockWorkStation() | Out-Null
            Send-Json $Req $Res 200 @{ ok = $true; action = "lock" }
          }
          "display-off" {
            [BGAIDesktopNativeV35]::SendMessage([BGAIDesktopNativeV35]::HWND_BROADCAST, [BGAIDesktopNativeV35]::WM_SYSCOMMAND, [BGAIDesktopNativeV35]::SC_MONITORPOWER, (New-Object IntPtr 2)) | Out-Null
            Send-Json $Req $Res 200 @{ ok = $true; action = "display-off" }
          }
          "sleep" {
            Send-Json $Req $Res 200 @{ ok = $true; action = "sleep" }
            Start-Sleep -Milliseconds 250
            [System.Windows.Forms.Application]::SetSuspendState([System.Windows.Forms.PowerState]::Suspend, $false, $false) | Out-Null
          }
          "empty-bin" {
            Clear-RecycleBin -Force -ErrorAction SilentlyContinue
            Send-Json $Req $Res 200 @{ ok = $true; action = "empty-bin" }
          }
          default {
            Send-Json $Req $Res 400 @{ ok = $false; error = "Invalid power action." }
          }
        }
      }
      elseif ($Req.HttpMethod -eq "GET" -and $Path -eq "/clipboard") {
        $Clip = ""
        try { $Clip = [string](Get-Clipboard -Raw -ErrorAction SilentlyContinue) } catch {}
        Send-Json $Req $Res 200 @{ ok = $true; text = $Clip.Substring(0, [Math]::Min($Clip.Length, 4000)) }
      }
      elseif ($Req.HttpMethod -eq "POST" -and $Path -eq "/clipboard") {
        $Body = Read-JsonBody $Req
        $Text = [string]$Body.text
        Set-Clipboard -Value $Text
        Send-Json $Req $Res 200 @{ ok = $true; length = $Text.Length }
      }
      elseif ($Req.HttpMethod -eq "POST" -and $Path -eq "/open-url") {
        $Body = Read-JsonBody $Req
        $Target = [string]$Body.url
        $Uri = $null
        if (-not [System.Uri]::TryCreate($Target, [System.UriKind]::Absolute, [ref]$Uri)) {
          Send-Json $Req $Res 400 @{ ok = $false; error = "Invalid URL format." }
          continue
        }
        if ($Uri.Scheme -ne "https" -and $Uri.Scheme -ne "http") {
          Send-Json $Req $Res 400 @{ ok = $false; error = "Only http:// and https:// URLs are allowed." }
          continue
        }
        Start-Process $Uri.AbsoluteUri | Out-Null
        Send-Json $Req $Res 200 @{ ok = $true; opened = $Uri.AbsoluteUri }
      }
      elseif ($Req.HttpMethod -eq "POST" -and $Path -eq "/open-app") {
        $Body = Read-JsonBody $Req
        $Key = ([string]$Body.app).Trim().ToLowerInvariant()
        if (-not $AllowedApps.ContainsKey($Key)) {
          Send-Json $Req $Res 400 @{ ok = $false; error = "App '$Key' not in allowlist." }
          continue
        }
        Start-Process $AllowedApps[$Key] | Out-Null
        Send-Json $Req $Res 200 @{ ok = $true; app = $Key }
      }
      elseif ($Req.HttpMethod -eq "POST" -and $Path -eq "/media") {
        $Body = Read-JsonBody $Req
        $Action = ([string]$Body.action).Trim().ToLowerInvariant()
        if (-not $MediaKeys.ContainsKey($Action)) {
          Send-Json $Req $Res 400 @{ ok = $false; error = "Invalid media action." }
          continue
        }
        $Vk = [byte]$MediaKeys[$Action]
        $Repeat = if ($Action -eq "volup" -or $Action -eq "voldown") { 4 } else { 1 }
        for ($i = 0; $i -lt $Repeat; $i++) {
          [BGAIDesktopNativeV35]::keybd_event($Vk, 0, 0, [UIntPtr]::Zero)
          [BGAIDesktopNativeV35]::keybd_event($Vk, 0, [BGAIDesktopNativeV35]::KEYEVENTF_KEYUP, [UIntPtr]::Zero)
          Start-Sleep -Milliseconds 35
        }
        Send-Json $Req $Res 200 @{ ok = $true; action = $Action }
      }
      elseif ($Req.HttpMethod -eq "POST" -and $Path -eq "/notify") {
        $Body = Read-JsonBody $Req
        $Title = if ($Body.title) { [string]$Body.title } else { "BG AI Desktop" }
        $Msg = if ($Body.message) { [string]$Body.message } else { "Notification from BG AI." }
        Show-Toast $Title.Substring(0, [Math]::Min($Title.Length, 80)) $Msg.Substring(0, [Math]::Min($Msg.Length, 240))
        Send-Json $Req $Res 200 @{ ok = $true; notified = $true }
      }
      elseif ($Req.HttpMethod -eq "GET" -and $Path -eq "/location") {
        try {
          Add-Type -AssemblyName System.Device
          $Watcher = New-Object System.Device.Location.GeoCoordinateWatcher
          $Watcher.Start()
          $Sw = [System.Diagnostics.Stopwatch]::StartNew()
          while (($Watcher.Status -ne "Ready") -and ($Sw.Elapsed.TotalSeconds -lt 4)) {
            Start-Sleep -Milliseconds 150
          }
          $Coord = $Watcher.Position.Location
          $Watcher.Stop()
          if ($Coord -and -not $Coord.IsUnknown) {
            Send-Json $Req $Res 200 @{
              ok = $true
              lat = [Math]::Round($Coord.Latitude, 6)
              lng = [Math]::Round($Coord.Longitude, 6)
              accuracyM = [Math]::Round($Coord.HorizontalAccuracy, 1)
            }
          } else {
            Send-Json $Req $Res 200 @{ ok = $false; error = "Windows Location is off or unavailable." }
          }
        } catch {
          Send-Json $Req $Res 200 @{ ok = $false; error = "Enable Windows Location Services in Settings." }
        }
      }
      else {
        Send-Json $Req $Res 404 @{ ok = $false; error = "Unknown endpoint." }
      }
    }
    catch {
      Send-Json $Req $Res 500 @{ ok = $false; error = $_.Exception.Message }
    }
  }
}
finally {
  try { $Listener.Stop() } catch {}
  try { $Listener.Close() } catch {}
}
`;

function buildFullInstallerBat(appUrl: string): string {
  const safe = sanitizeAppUrl(appUrl);
  return `@echo off
title BG AI Desktop v3.5 Full Installer
echo.
echo ==============================================================
echo   BG AI DESKTOP v3.5 - FULL AUTOMATED WINDOWS INSTALLER
echo   Installs native Electron app, auto-paired PC Bridge v3.5,
echo   shortcuts and optional AI tools (Ollama, FFmpeg, yt-dlp).
echo ==============================================================
echo.
powershell.exe -NoLogo -ExecutionPolicy Bypass -Command ^
  "$ErrorActionPreference='Stop'; " ^
  "$dir = Join-Path $env:TEMP 'bg-ai-installer'; New-Item -ItemType Directory -Force -Path $dir | Out-Null; " ^
  "$ps = Join-Path $dir 'BG-AI-Desktop-Full-Installer.ps1'; " ^
  "Write-Host 'Downloading latest BG AI Desktop v3.5 Installer...' -ForegroundColor Cyan; " ^
  "Invoke-WebRequest -UseBasicParsing -Uri '${safe}/api/desktop/files/BG-AI-Desktop-Full-Installer.ps1?appUrl=${safe}' -OutFile $ps; " ^
  "& $ps -AppUrl '${safe}'"
pause
`;
}

function buildFullInstallerPs1(appUrl: string): string {
  const safe = sanitizeAppUrl(appUrl);
  return `# BG AI Desktop v3.5 — Full Automated Windows Installer
# Downloads & builds a genuine standalone native Electron desktop app (~220–500 MB+)
# with zero-click auto-paired PC Bridge v3.5, Desktop & Start Menu shortcuts, Tray,
# Global Hotkey (Ctrl+Shift+Space), and optional Ollama, FFmpeg & yt-dlp via winget.

param(
  [string]$AppUrl = "${safe}"
)

$ErrorActionPreference = "Stop"
$InstallDir = Join-Path $env:LOCALAPPDATA "BG-AI-Desktop"
New-Item -ItemType Directory -Force -Path $InstallDir | Out-Null

Write-Host ""
Write-Host "==============================================================" -ForegroundColor Cyan
Write-Host "   BG AI DESKTOP v3.5 — FULL POWER EDITION INSTALLER" -ForegroundColor Cyan
Write-Host "==============================================================" -ForegroundColor Cyan
Write-Host "Install folder: $InstallDir" -ForegroundColor DarkGray
Write-Host ""
Write-Host "Choose your edition:" -ForegroundColor Yellow
Write-Host "  [1] Standard Native Desktop (~220 MB) — Electron + Auto-Paired Bridge v3.5"
Write-Host "  [2] Full Power AI Edition  (~500 MB+) — Above + Ollama + FFmpeg + yt-dlp"
Write-Host "  [3] Lightweight Launcher Only (<1 MB) — Frameless Edge/Chrome App + Bridge"
Write-Host ""
$Choice = Read-Host "Enter 1, 2, or 3 (default: 2)"
if ([string]::IsNullOrWhiteSpace($Choice)) { $Choice = "2" }

function Fetch-BundleFile($FileName) {
  $Out = Join-Path $InstallDir $FileName
  $Url = "$AppUrl/api/desktop/files/$($FileName)?appUrl=$([uri]::EscapeDataString($AppUrl))"
  Write-Host "  -> Downloading $FileName..." -ForegroundColor Gray
  Invoke-WebRequest -UseBasicParsing -Uri $Url -OutFile $Out
}

Write-Host ""
Write-Host "[Step 1/4] Fetching BG AI Desktop v3.5 core files..." -ForegroundColor Cyan
Fetch-BundleFile "bg-ai-desktop-bridge.ps1"
Fetch-BundleFile "Start-BG-AI-Desktop.bat"
Fetch-BundleFile "electron-main.cjs"
Fetch-BundleFile "electron-preload.cjs"
Fetch-BundleFile "README-BG-AI-Desktop.txt"
$PkgOut = Join-Path $InstallDir "package.json"
Invoke-WebRequest -UseBasicParsing -Uri "$AppUrl/api/desktop/files/electron-package.json?appUrl=$([uri]::EscapeDataString($AppUrl))" -OutFile $PkgOut

if ($Choice -eq "1" -or $Choice -eq "2") {
  Write-Host ""
  Write-Host "[Step 2/4] Checking Node.js & installing Electron Desktop runtime (~220 MB)..." -ForegroundColor Cyan
  if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    if (Get-Command winget -ErrorAction SilentlyContinue) {
      Write-Host "  -> Node.js not found. Installing Node.js LTS via winget..." -ForegroundColor Yellow
      winget install -e --id OpenJS.NodeJS.LTS --accept-source-agreements --accept-package-agreements
      $env:Path = [System.Environment]::GetEnvironmentVariable("Path","Machine") + ";" + [System.Environment]::GetEnvironmentVariable("Path","User")
    } else {
      Write-Host "  [!] Node.js is required for Electron. Falling back to instant Edge/Chrome launcher." -ForegroundColor Yellow
      $Choice = "3"
    }
  }

  if (($Choice -eq "1" -or $Choice -eq "2") -and (Get-Command npm -ErrorAction SilentlyContinue)) {
    Push-Location $InstallDir
    try {
      npm install --no-audit --no-fund
    } finally {
      Pop-Location
    }
  }
}

if ($Choice -eq "2" -and (Get-Command winget -ErrorAction SilentlyContinue)) {
  Write-Host ""
  Write-Host "[Step 3/4] Installing optional Power AI Suite (Ollama, FFmpeg, yt-dlp)..." -ForegroundColor Cyan
  $InstallOllama = Read-Host "  Install Ollama (offline local AI server)? [Y/n]"
  if ($InstallOllama -ne "n" -and $InstallOllama -ne "N") {
    winget install -e --id Ollama.Ollama --accept-source-agreements --accept-package-agreements
  }
  $InstallMedia = Read-Host "  Install FFmpeg + yt-dlp (pro media tools)? [Y/n]"
  if ($InstallMedia -ne "n" -and $InstallMedia -ne "N") {
    winget install -e --id Gyan.FFmpeg --accept-source-agreements --accept-package-agreements
    winget install -e --id yt-dlp.yt-dlp --accept-source-agreements --accept-package-agreements
  }
} else {
  Write-Host "[Step 3/4] Skipped optional winget tools." -ForegroundColor DarkGray
}

Write-Host ""
Write-Host "[Step 4/4] Creating Desktop & Start Menu shortcuts..." -ForegroundColor Cyan
$WshShell = New-Object -ComObject WScript.Shell
$DesktopShortcutPath = Join-Path ([Environment]::GetFolderPath("Desktop")) "BG AI Desktop.lnk"
$StartMenuPath = Join-Path ([Environment]::GetFolderPath("Programs")) "BG AI Desktop.lnk"

$TargetBat = Join-Path $InstallDir "Start-BG-AI-Desktop.bat"
if (Test-Path (Join-Path $InstallDir "node_modules\\electron\\dist\\electron.exe")) {
  $LauncherPs = Join-Path $InstallDir "Launch-Electron.vbs"
  $VbsLines = @(
    'Set WshShell = CreateObject("WScript.Shell")',
    ('WshShell.CurrentDirectory = "' + $InstallDir + '"'),
    'WshShell.Run """node_modules\\electron\\dist\\electron.exe"" .", 0, False'
  )
  Set-Content -Path $LauncherPs -Value ($VbsLines -join [Environment]::NewLine) -Encoding ASCII
  foreach ($SPath in @($DesktopShortcutPath, $StartMenuPath)) {
    $Shortcut = $WshShell.CreateShortcut($SPath)
    $Shortcut.TargetPath = "wscript.exe"
    $Shortcut.Arguments = """$LauncherPs"""
    $Shortcut.WorkingDirectory = $InstallDir
    $Shortcut.Description = "BG AI Desktop v3.5"
    $Shortcut.Save()
  }
} else {
  foreach ($SPath in @($DesktopShortcutPath, $StartMenuPath)) {
    $Shortcut = $WshShell.CreateShortcut($SPath)
    $Shortcut.TargetPath = $TargetBat
    $Shortcut.WorkingDirectory = $InstallDir
    $Shortcut.Description = "BG AI Desktop v3.5"
    $Shortcut.Save()
  }
}

Write-Host ""
Write-Host "==============================================================" -ForegroundColor Green
Write-Host "   BG AI DESKTOP v3.5 INSTALLED SUCCESSFULLY!" -ForegroundColor Green
Write-Host "   Shortcut created on your Desktop & Start Menu." -ForegroundColor Green
Write-Host "   Global Hotkey: Ctrl + Shift + Space" -ForegroundColor Green
Write-Host "   Auto-Pairing: Zero copy-paste inside Electron Desktop!" -ForegroundColor Green
Write-Host "==============================================================" -ForegroundColor Green
Write-Host ""
Start-Process $DesktopShortcutPath
`;
}

function buildBatLauncher(appUrl: string): string {
  const safe = sanitizeAppUrl(appUrl);
  return `@echo off
title BG AI Desktop v3.5 Launcher
echo.
echo ==========================================================
echo   Starting BG AI Desktop v3.5 + Local PC Bridge
echo ==========================================================
echo.
cd /d "%~dp0"

if exist "bg-ai-desktop-bridge.ps1" (
  start "BG AI Companion Bridge v3.5" powershell.exe -NoLogo -ExecutionPolicy Bypass -File "%~dp0bg-ai-desktop-bridge.ps1"
)

timeout /t 2 /nobreak >nul

where msedge >nul 2>&1
if %errorlevel%==0 (
  start "" msedge --app=${safe} --window-size=1360,880
  exit /b 0
)

where chrome >nul 2>&1
if %errorlevel%==0 (
  start "" chrome --app=${safe} --window-size=1360,880
  exit /b 0
)

start "" "${safe}"
exit /b 0
`;
}

const ELECTRON_PRELOAD_V35 = `// BG AI Desktop v3.5 — Secure Preload Bridge (Zero-Click Auto-Pairing)
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('bgDesktop', {
  isElectron: true,
  version: '3.5.0',
  getBridgeInfo: () => ipcRenderer.invoke('bg:get-bridge-info'),
  toggleAlwaysOnTop: () => ipcRenderer.invoke('bg:toggle-always-on-top'),
  setOpacity: (opacity) => ipcRenderer.invoke('bg:set-opacity', opacity),
  restartBridge: () => ipcRenderer.invoke('bg:restart-bridge'),
});
`;

function buildElectronMainV35(appUrl: string): string {
  const safe = sanitizeAppUrl(appUrl);
  return `// BG AI Desktop v3.5 — Full Native Electron Shell (Auto-Paired + Zero Deadlock)
// Features: Tray icon, global hotkey Ctrl+Shift+Space, Always-on-Top, Opacity,
// seamless live display capture, and auto-paired Windows PC Bridge v3.5.
const { app, BrowserWindow, Menu, Tray, globalShortcut, desktopCapturer, session, ipcMain, nativeImage } = require('electron');
const { spawn } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');

const APP_URL = ${JSON.stringify(safe)};
const BRIDGE_PORT = 4789;
let mainWindow = null;
let tray = null;
let bridgeProc = null;

function readBridgeToken() {
  if (process.platform !== 'win32') return '';
  try {
    const tokenFile = path.join(process.env.LOCALAPPDATA || '', 'BG-AI-Desktop', 'bridge-token.txt');
    if (fs.existsSync(tokenFile)) {
      return fs.readFileSync(tokenFile, 'utf8').trim();
    }
  } catch {}
  return '';
}

function startBridgeIfWindows() {
  if (process.platform !== 'win32') return;
  const bridgePath = path.join(__dirname, 'bg-ai-desktop-bridge.ps1');
  if (!fs.existsSync(bridgePath)) return;
  try {
    if (bridgeProc) {
      try { bridgeProc.kill(); } catch {}
      bridgeProc = null;
    }
    bridgeProc = spawn(
      'powershell.exe',
      ['-NoLogo', '-ExecutionPolicy', 'Bypass', '-File', bridgePath, '-Port', String(BRIDGE_PORT)],
      {
        detached: false,
        windowsHide: true,
        stdio: 'ignore',
      },
    );
    bridgeProc.on('exit', () => { bridgeProc = null; });
  } catch {}
}

function buildTrayIcon() {
  // Simple 16x16 sky-blue BG AI dot PNG data URL so tray icon is always visible
  const pngBase64 = 'iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAWElEQVR4nGNgGAWjYBQMJND/nwGJjY0NJo8ujI2NiYGBgQEXzYQLZ2BggLkG5hp0NQwMDCA16GpAahgYGECa0dWgC4P0oKshqAEbjI0NJo8ujI2NiYGBgQEA2a8OE8pS6v4AAAAASUVORK5CYII=';
  try {
    return nativeImage.createFromDataURL('data:image/png;base64,' + pngBase64);
  } catch {
    return nativeImage.createEmpty();
  }
}

function registerIpc() {
  ipcMain.handle('bg:get-bridge-info', () => ({
    url: 'http://127.0.0.1:' + BRIDGE_PORT,
    token: readBridgeToken(),
    running: Boolean(bridgeProc),
  }));
  ipcMain.handle('bg:toggle-always-on-top', () => {
    if (!mainWindow) return false;
    const next = !mainWindow.isAlwaysOnTop();
    mainWindow.setAlwaysOnTop(next);
    return next;
  });
  ipcMain.handle('bg:set-opacity', (_e, opacity) => {
    if (!mainWindow) return 1;
    const clamped = Math.max(0.45, Math.min(1, Number(opacity) || 1));
    mainWindow.setOpacity(clamped);
    return clamped;
  });
  ipcMain.handle('bg:restart-bridge', () => {
    startBridgeIfWindows();
    return true;
  });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1360,
    height: 880,
    minWidth: 960,
    minHeight: 640,
    backgroundColor: '#04070e',
    title: 'BG AI Desktop v3.5',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'electron-preload.cjs'),
      nodeIntegration: false,
      contextIsolation: true,
    },
  });

  session.defaultSession.setDisplayMediaRequestHandler(async (_request, callback) => {
    try {
      const sources = await desktopCapturer.getSources({ types: ['screen'] });
      callback({ video: sources[0] });
    } catch {
      callback({});
    }
  });

  mainWindow.loadURL(APP_URL);
}

function createTray() {
  try {
    tray = new Tray(buildTrayIcon());
    tray.setToolTip('BG AI Desktop v3.5');
    const menu = Menu.buildFromTemplate([
      { label: 'Show BG AI Desktop', click: () => { mainWindow?.show(); mainWindow?.focus(); } },
      { label: 'Toggle Always on Top', click: () => { mainWindow?.setAlwaysOnTop(!mainWindow.isAlwaysOnTop()); } },
      { label: 'Restart PC Bridge', click: () => startBridgeIfWindows() },
      { type: 'separator' },
      { label: 'Quit', click: () => app.quit() },
    ]);
    tray.setContextMenu(menu);
    tray.on('double-click', () => {
      mainWindow?.show();
      mainWindow?.focus();
    });
  } catch {}
}

app.whenReady().then(() => {
  startBridgeIfWindows();
  registerIpc();
  createWindow();
  createTray();
  globalShortcut.register('CommandOrControl+Shift+Space', () => {
    if (!mainWindow) return createWindow();
    if (mainWindow.isVisible()) mainWindow.hide();
    else {
      mainWindow.show();
      mainWindow.focus();
    }
  });
});

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
  if (bridgeProc) {
    try { bridgeProc.kill(); } catch {}
  }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
`;
}

const ELECTRON_PACKAGE_JSON_V35 = JSON.stringify(
  {
    name: 'bg-ai-desktop',
    version: '3.5.0',
    description: 'BG AI Desktop v3.5 Full Native Auto-Paired Companion Shell',
    main: 'electron-main.cjs',
    scripts: {
      start: 'electron .',
    },
    devDependencies: {
      electron: '^33.0.0',
    },
  },
  null,
  2,
);

function buildUnixInstaller(appUrl: string): string {
  const safe = sanitizeAppUrl(appUrl);
  return `#!/usr/bin/env bash
set -euo pipefail
# BG AI Desktop v3.5 — macOS & Linux Automated Installer
APP_URL="${safe}"
INSTALL_DIR="$HOME/.bg-ai-desktop"
mkdir -p "$INSTALL_DIR"

echo "============================================================"
echo "  BG AI Desktop v3.5 — macOS / Linux Installer"
echo "============================================================"
curl -fsSL "$APP_URL/api/desktop/files/electron-main.cjs?appUrl=$APP_URL" -o "$INSTALL_DIR/electron-main.cjs"
curl -fsSL "$APP_URL/api/desktop/files/electron-preload.cjs?appUrl=$APP_URL" -o "$INSTALL_DIR/electron-preload.cjs"
curl -fsSL "$APP_URL/api/desktop/files/electron-package.json?appUrl=$APP_URL" -o "$INSTALL_DIR/package.json"

cd "$INSTALL_DIR"
npm install --no-audit --no-fund
echo "Installed! Run: cd $INSTALL_DIR && npm start"
echo "Press Cmd/Ctrl + Shift + Space anytime to toggle BG AI Desktop."
`;
}

function buildReadmeV35(appUrl: string): string {
  const safe = sanitizeAppUrl(appUrl);
  return `BG AI DESKTOP v3.5 — ULTRA-STABLE POWER EDITION GUIDE
=====================================================

App URL: ${safe}

1. FULL WINDOWS INSTALLER (~220–500 MB+ after official runtime & AI tools install)
   - Download and double-click "Install-BG-AI-Desktop.bat".
   - Pick Edition [2] Full Power AI Edition to install:
     • Native Electron + Chromium desktop shell with Tray & Always-on-Top
     • Zero-click auto-paired Local PC Bridge v3.5 (no token copy-paste inside Electron!)
     • 25+ apps, safe folders, window minimize/maximize/close, instant screen vision,
       top processes & safe kill, disks, battery/CPU, native TTS, lock/sleep/empty-bin
     • Desktop & Start Menu shortcuts + Global Hotkey (Ctrl+Shift+Space)
     • Optional Ollama (offline local AI), FFmpeg, and yt-dlp via winget.

2. MAC / LINUX INSTALLER
   - Run: bash install-bg-ai.sh

3. WHY IS THE DOWNLOAD SCRIPT SMALL?
   - We NEVER pad downloads with fake dummy bytes to pretend a file is 500 MB.
   - Instead, the installer fetches the real official Electron/Chromium binary and
     optional AI tools straight to your PC — keeping it 100% genuine, safe, and updated.

SECURITY GUARANTEE
- Local PC Bridge listens ONLY on 127.0.0.1:4789 with a random Bearer token.
- Allowlisted safe OS actions only — zero arbitrary remote shell execution.
`;
}
