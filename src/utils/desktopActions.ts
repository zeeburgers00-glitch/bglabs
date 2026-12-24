import type { CompanionEmotion } from '../components/EmotionOrb.tsx';

export type DesktopActionIntent =
  | { type: 'open_app'; app: string; label: string }
  | { type: 'open_folder'; folder: string; label: string }
  | { type: 'open_url'; url: string; label: string }
  | { type: 'media'; action: 'playpause' | 'next' | 'prev' | 'mute' | 'volup' | 'voldown'; label: string }
  | { type: 'window_action'; action: 'minimize' | 'maximize' | 'restore' | 'close'; title?: string; label: string }
  | { type: 'power'; action: 'lock' | 'display-off' | 'sleep' | 'empty-bin'; label: string }
  | { type: 'speak'; text: string }
  | { type: 'notify'; title: string; message: string }
  | { type: 'sysinfo' }
  | { type: 'disks' }
  | { type: 'processes' }
  | { type: 'windows' }
  | { type: 'clipboard_read' }
  | { type: 'clipboard_write'; text: string }
  | { type: 'location' }
  | { type: 'whatsapp_qr' }
  | { type: 'screen_check' }
  | null;

const APP_PATTERNS: Array<{ app: string; label: string; words: string[] }> = [
  { app: 'notepad', label: 'Notepad', words: ['notepad', 'note pad'] },
  { app: 'calc', label: 'Calculator', words: ['calculator', 'calc', 'hisab'] },
  { app: 'explorer', label: 'File Explorer', words: ['explorer', 'file manager', 'my files', 'this pc', 'my computer'] },
  { app: 'mspaint', label: 'Paint', words: ['mspaint', 'ms paint', 'paint'] },
  { app: 'taskmgr', label: 'Task Manager', words: ['task manager', 'taskmgr'] },
  { app: 'settings', label: 'Windows Settings', words: ['pc settings', 'windows settings', 'settings'] },
  { app: 'camera', label: 'Camera', words: ['camera'] },
  { app: 'vscode', label: 'VS Code', words: ['vs code', 'vscode', 'visual studio code'] },
  { app: 'chrome', label: 'Chrome', words: ['chrome', 'google chrome'] },
  { app: 'edge', label: 'Edge', words: ['microsoft edge', 'edge'] },
  { app: 'whatsapp', label: 'WhatsApp', words: ['whatsapp', 'watsapp', 'whatsap'] },
  { app: 'cmd', label: 'Command Prompt', words: ['cmd', 'command prompt'] },
  { app: 'powershell', label: 'PowerShell', words: ['powershell'] },
  { app: 'terminal', label: 'Windows Terminal', words: ['terminal'] },
  { app: 'control', label: 'Control Panel', words: ['control panel'] },
  { app: 'snipping', label: 'Snipping Tool', words: ['snipping', 'snip tool'] },
  { app: 'sound', label: 'Sound Settings', words: ['sound settings', 'audio settings'] },
  { app: 'network', label: 'Network Settings', words: ['wifi settings', 'network settings', 'wifi'] },
  { app: 'store', label: 'Microsoft Store', words: ['microsoft store', 'app store', 'store'] },
  { app: 'spotify', label: 'Spotify', words: ['spotify'] },
  { app: 'discord', label: 'Discord', words: ['discord'] },
  { app: 'telegram', label: 'Telegram', words: ['telegram'] },
  { app: 'word', label: 'Microsoft Word', words: ['ms word', 'microsoft word', 'word'] },
  { app: 'excel', label: 'Microsoft Excel', words: ['ms excel', 'microsoft excel', 'excel'] },
  { app: 'powerpoint', label: 'PowerPoint', words: ['powerpoint', 'power point', 'ppt'] },
];

const FOLDER_PATTERNS: Array<{ folder: string; label: string; words: string[] }> = [
  { folder: 'downloads', label: 'Downloads', words: ['downloads folder', 'download folder', 'downloads'] },
  { folder: 'documents', label: 'Documents', words: ['documents folder', 'document folder', 'documents'] },
  { folder: 'pictures', label: 'Pictures', words: ['pictures folder', 'photos folder', 'pictures'] },
  { folder: 'videos', label: 'Videos', words: ['videos folder', 'video folder', 'videos'] },
  { folder: 'music', label: 'Music', words: ['music folder'] },
  { folder: 'desktop', label: 'Desktop Folder', words: ['desktop folder'] },
  { folder: 'temp', label: 'Temp Folder', words: ['temp folder'] },
  { folder: 'home', label: 'User Home', words: ['home folder', 'user folder'] },
];

const SITE_PATTERNS: Array<{ url: string; label: string; words: string[] }> = [
  { url: 'https://www.youtube.com', label: 'YouTube', words: ['youtube', 'yt'] },
  { url: 'https://mail.google.com', label: 'Gmail', words: ['gmail'] },
  { url: 'https://github.com', label: 'GitHub', words: ['github'] },
  { url: 'https://www.google.com', label: 'Google', words: ['google'] },
  { url: 'https://web.whatsapp.com', label: 'WhatsApp Web', words: ['whatsapp web'] },
  { url: 'https://chat.openai.com', label: 'ChatGPT', words: ['chatgpt'] },
  { url: 'https://www.instagram.com', label: 'Instagram', words: ['instagram', 'insta'] },
  { url: 'https://www.facebook.com', label: 'Facebook', words: ['facebook', 'fb'] },
];

export function detectCompanionEmotion(text: string): CompanionEmotion {
  const lower = text.toLowerCase();
  if (/(awesome|amazing|zabardast|kamaal|wow|bohat acha|excited|superb|party|yay|behtreen)/.test(lower)) {
    return 'excited';
  }
  if (/(happy|khush|thanks|shukriya|shukria|great|nice|love|good job|maza|hello|salam|assalam|hi\b|hey\b)/.test(lower)) {
    return 'happy';
  }
  if (/(sad|upset|dukh|tension|worried|pareshan|problem|tired|thak|akela|sorry|nahi chal|error|masla)/.test(lower)) {
    return 'empathetic';
  }
  if (/(what is on my screen|oh|really|kya baat|surpris|wait|whoa|alert|crash)/.test(lower)) {
    return 'surprised';
  }
  if (/(open|launch|kholo|start|run|volume|mute|pause|play|next|location|sysinfo|status|clipboard|notify|lock|sleep|process|disk|minimize|maximize|search|chalao)/.test(lower)) {
    return 'focused';
  }
  if (/(relax|calm|sukoon|breathe|peace|slow)/.test(lower)) {
    return 'calm';
  }
  if (/(how|why|explain|code|build|plan|debug|analyz|think|kaise|kyun|btao|batao)/.test(lower)) {
    return 'thinking';
  }
  return 'neutral';
}

export function detectDesktopActionIntent(input: string): DesktopActionIntent {
  const raw = input.trim();
  const lower = raw.toLowerCase();
  const hasOpenVerb = /\b(open|launch|start|kholo|khol|chalao|chala|run)\b/.test(lower);

  // WhatsApp QR pairing
  if (/(qr|scan).*(whatsapp|watsapp)|(whatsapp|watsapp).*(qr|connect|link|scan)/.test(lower)) {
    return { type: 'whatsapp_qr' };
  }

  // Location check
  if (/(location|where am i|gps|meri jagah|kahan hoon|kahan hu|coords|address)/.test(lower)) {
    return { type: 'location' };
  }

  // Power controls (lock / screen off / sleep / empty recycle bin)
  if (/(lock pc|lock screen|pc lock|screen lock|computer lock|workstation lock|lock karo)/.test(lower)) {
    return { type: 'power', action: 'lock', label: 'Lock PC' };
  }
  if (/(display off|screen off|monitor off|screen band|monitor band)/.test(lower)) {
    return { type: 'power', action: 'display-off', label: 'Turn Display Off' };
  }
  if (/(pc sleep|sleep pc|computer sleep|sleep mode|pc sula)/.test(lower)) {
    return { type: 'power', action: 'sleep', label: 'Sleep PC' };
  }
  if (/(empty recycle|recycle bin|trash empty|recycle bin khali|bin khali)/.test(lower)) {
    return { type: 'power', action: 'empty-bin', label: 'Empty Recycle Bin' };
  }

  // Window actions (minimize / maximize / restore / close)
  if (/(minimize|minimiz|chota karo|window choti)/.test(lower)) {
    return { type: 'window_action', action: 'minimize', label: 'Minimize Window' };
  }
  if (/(maximize|maximiz|full screen|bada karo|window badi)/.test(lower)) {
    return { type: 'window_action', action: 'maximize', label: 'Maximize Window' };
  }
  if (/(restore window|window wapas)/.test(lower)) {
    return { type: 'window_action', action: 'restore', label: 'Restore Window' };
  }

  // Speak aloud directly on PC speakers
  const speakMatch = raw.match(/^(?:pc par bolo|pc pe bolo|speak on pc|say aloud|say on pc|bolo)[:\s]+(.+)$/i);
  if (speakMatch && speakMatch[1].trim()) {
    return { type: 'speak', text: speakMatch[1].trim() };
  }

  // YouTube search / play query (Roman Urdu + English)
  const ytMatch = raw.match(/(?:youtube\s+(?:par|pe|on|search|play)\s+|play\s+on\s+youtube\s+)(.+)/i);
  if (ytMatch && ytMatch[1].trim()) {
    const q = ytMatch[1].replace(/\b(chalao|chala|play|search|karo)\b/gi, '').trim() || ytMatch[1].trim();
    return {
      type: 'open_url',
      url: `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`,
      label: `YouTube: ${q}`,
    };
  }

  // Google search query (Roman Urdu + English)
  const gMatch = raw.match(/(?:google\s+(?:par|pe|search)\s+|search\s+(?:google\s+for\s+|for\s+))(.+)/i);
  if (gMatch && gMatch[1].trim()) {
    const q = gMatch[1].replace(/\b(search|karo|kholo)\b/gi, '').trim() || gMatch[1].trim();
    return {
      type: 'open_url',
      url: `https://www.google.com/search?q=${encodeURIComponent(q)}`,
      label: `Google: ${q}`,
    };
  }

  // Live screen inspection
  if (/(screen|display|dekho|what do you see|look at|mera pc|desktop dekho|samne kya|screenshot)/.test(lower)) {
    return { type: 'screen_check' };
  }

  // Open URL directly if mentioned
  const urlMatch = raw.match(/https?:\/\/[^\s]+/i);
  if (urlMatch && hasOpenVerb) {
    return { type: 'open_url', url: urlMatch[0], label: urlMatch[0] };
  }

  // Open safe folder
  if (hasOpenVerb) {
    for (const f of FOLDER_PATTERNS) {
      if (f.words.some((w) => lower.includes(w))) {
        return { type: 'open_folder', folder: f.folder, label: f.label };
      }
    }
    for (const app of APP_PATTERNS) {
      if (app.words.some((w) => lower.includes(w))) {
        return { type: 'open_app', app: app.app, label: app.label };
      }
    }
    for (const site of SITE_PATTERNS) {
      if (site.words.some((w) => lower.includes(w))) {
        return { type: 'open_url', url: site.url, label: site.label };
      }
    }
  }

  // Media / volume controls
  if (/(volume up|awaz barhao|awaz teez|awaz tez|louder|sound up)/.test(lower)) {
    return { type: 'media', action: 'volup', label: 'Volume Up' };
  }
  if (/(volume down|awaz kam|quieter|sound down)/.test(lower)) {
    return { type: 'media', action: 'voldown', label: 'Volume Down' };
  }
  if (/\bmute\b|awaz band|silent/.test(lower)) {
    return { type: 'media', action: 'mute', label: 'Mute Toggle' };
  }
  if (/(next song|next track|agla gana|skip track)/.test(lower)) {
    return { type: 'media', action: 'next', label: 'Next Track' };
  }
  if (/(previous song|prev track|pichla gana)/.test(lower)) {
    return { type: 'media', action: 'prev', label: 'Previous Track' };
  }
  if (/(pause|resume|play music|gana roko|gana chalao)/.test(lower)) {
    return { type: 'media', action: 'playpause', label: 'Play / Pause' };
  }

  // Disk space, top processes, sysinfo, open windows
  if (/(disk|storage|drive|hard disk|c drive|space kitni|kitni jagah)/.test(lower)) {
    return { type: 'disks' };
  }
  if (/(process|processes|heavy app|ram kon|konsi app zyada|task list|top apps)/.test(lower)) {
    return { type: 'processes' };
  }
  if (/(sysinfo|system info|ram|battery|cpu|pc status|pc health|system status|uptime)/.test(lower)) {
    return { type: 'sysinfo' };
  }
  if (/(open windows|list windows|active windows|kon si apps|running apps)/.test(lower)) {
    return { type: 'windows' };
  }

  // Clipboard read / write
  const clipWriteMatch = raw.match(/^(?:copy to pc|set clipboard|clipboard set|copy karo)[:\s]+(.+)$/i);
  if (clipWriteMatch && clipWriteMatch[1].trim()) {
    return { type: 'clipboard_write', text: clipWriteMatch[1].trim() };
  }
  if (/(read clipboard|clipboard dikhao|clipboard padho|what is copied)/.test(lower)) {
    return { type: 'clipboard_read' };
  }

  // Desktop notification
  if (/^(notify|remind|alert|yaad dila)\b/i.test(lower)) {
    const cleaned = raw.replace(/^(notify|remind|alert|yaad dila)\s*(me|mujhe)?\s*(to|:|-)?\s*/i, '').trim();
    if (cleaned) {
      return { type: 'notify', title: 'BG AI Reminder', message: cleaned };
    }
  }

  return null;
}
