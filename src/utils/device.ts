export interface DeviceMetadata {
  deviceId: string;
  label: string;
  platform: string;
  browser: string;
  userAgentSummary: string;
  screen: string;
  timezone: string;
}

function detectPlatform(ua: string): string {
  const lower = ua.toLowerCase();
  if (lower.includes('windows nt 10') || lower.includes('windows nt 11')) return 'Windows';
  if (lower.includes('windows')) return 'Windows';
  if (lower.includes('android')) return 'Android';
  if (lower.includes('iphone') || lower.includes('ipad')) return 'iOS';
  if (lower.includes('mac os x') || lower.includes('macintosh')) return 'macOS';
  if (lower.includes('cros')) return 'ChromeOS';
  if (lower.includes('linux')) return 'Linux';
  return 'Unknown OS';
}

function detectBrowser(ua: string): string {
  if (ua.includes('Edg/')) return 'Edge';
  if (ua.includes('OPR/') || ua.includes('Opera')) return 'Opera';
  if (ua.includes('Firefox/')) return 'Firefox';
  if (ua.includes('Chrome/') && !ua.includes('Edg/')) return 'Chrome';
  if (ua.includes('Safari/') && !ua.includes('Chrome/')) return 'Safari';
  return 'Browser';
}

function simpleHash(input: string): string {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

export function getCurrentDeviceMetadata(): DeviceMetadata {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
  const platform = detectPlatform(ua);
  const browser = detectBrowser(ua);
  const screenText =
    typeof window !== 'undefined' && window.screen
      ? `${window.screen.width}x${window.screen.height}`
      : 'unknown';
  let timezone = 'UTC';
  try {
    timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    timezone = 'UTC';
  }

  const label = `${browser} on ${platform}`;
  const signature = `${platform}|${browser}|${screenText}|${timezone}`;
  const deviceId = `dev_${simpleHash(signature)}`;

  return {
    deviceId: deviceId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64),
    label: label.slice(0, 160),
    platform: platform.slice(0, 80),
    browser: browser.slice(0, 80),
    userAgentSummary: ua.slice(0, 240) || label,
    screen: screenText.slice(0, 40),
    timezone: timezone.slice(0, 80),
  };
}
