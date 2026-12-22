import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export interface HallmarkTheme {
  name: string;
  slug: string;
  genre: string;
  posture: string;
  display: string;
  paperBand: string;
  accent: string;
  material: string;
  keywords: string[];
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let cachedThemes: HallmarkTheme[] | null = null;

export function getHallmarkThemes(): HallmarkTheme[] {
  if (cachedThemes) return cachedThemes;
  try {
    const filePath = path.join(__dirname, 'hallmarkThemes.json');
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw) as unknown;
    cachedThemes = Array.isArray(parsed) ? (parsed as HallmarkTheme[]) : [];
  } catch {
    cachedThemes = [];
  }
  return cachedThemes;
}

const HALLMARK_TRIGGERS = [
  'hallmark',
  'landing page',
  'website',
  'web page',
  'homepage',
  'hero section',
  'redesign',
  'audit',
  'sloplint',
  'portfolio',
  'pricing page',
  'waitlist',
  'dashboard ui',
  'ui design',
  'frontend',
  'css',
  'tailwind',
  'design system',
  'theme',
  'layout',
  'brand page',
  'anti-slop',
  'marketing page',
];

export function dealHallmarkThemes(prompt: string, count = 3): HallmarkTheme[] {
  const themes = getHallmarkThemes();
  if (themes.length === 0) return [];
  const lower = prompt.toLowerCase();

  const scored = themes.map((theme) => {
    let score = 0;
    if (lower.includes(theme.slug) || lower.includes(theme.name.toLowerCase())) {
      score += 10;
    }
    if (lower.includes(theme.genre)) {
      score += 2;
    }
    for (const kw of theme.keywords) {
      if (lower.includes(kw.toLowerCase())) {
        score += kw.includes(' ') ? 3 : 2;
      }
    }
    if (/\b(dark|ai|music|video|voice|audio|synth|atmospheric)\b/.test(lower) && theme.paperBand === 'dark') {
      score += 1;
    }
    if (/\b(saas|api|dev|developer|infra|b2b|tool|platform)\b/.test(lower) && theme.genre === 'modern-minimal') {
      score += 1;
    }
    if (/\b(playful|game|fun|kids|community|studio|zine|print)\b/.test(lower) && theme.genre === 'playful') {
      score += 1;
    }
    return { theme, score };
  });

  scored.sort((a, b) => b.score - a.score);
  const top = scored.slice(0, count).map((s) => s.theme);

  // If no specific keywords matched, offer 3 distinct high-craft defaults across genres
  if (scored[0]?.score === 0) {
    const preferred = ['studio', 'cobalt', 'dusk'];
    const picks = preferred
      .map((slug) => themes.find((t) => t.slug === slug))
      .filter((t): t is HallmarkTheme => Boolean(t));
    if (picks.length === count) return picks;
  }

  return top;
}

export function retrieveHallmarkContext(query: string): {
  active: boolean;
  dealtThemes: HallmarkTheme[];
  contextBlock: string;
} {
  const lower = query.toLowerCase();
  const isTriggered = HALLMARK_TRIGGERS.some((term) => lower.includes(term));

  if (!isTriggered) {
    return { active: false, dealtThemes: [], contextBlock: '' };
  }

  const dealtThemes = dealHallmarkThemes(query, 3);
  const themeLines = dealtThemes.map(
    (t) =>
      `- **${t.name}** (\`${t.slug}\` · ${t.genre} · ${t.posture} · ${t.paperBand} paper · Display: ${t.display} · Accent: ${t.accent}): ${t.material}`,
  );

  const contextBlock = [
    `[Hallmark Design Skill Active — MIT, Nutlope/hallmark (${getHallmarkThemes().length} material themes indexed)]`,
    'Apply Hallmark craft discipline:',
    '1. **Floor gates (never ship violations):** Strong contrast, visible focus states, prefers-reduced-motion, real/honest content (never invent fake metrics, testimonials, logos, or prices), mobile-responsive layout, no purple-to-blue/pink AI-slop gradients or cyan-on-dark defaults, avoid pure #000/#fff outside token blocks (tint toward anchor hue), no eyebrow above every heading, no excessive tracked-caps labels, no fake non-sending forms.',
    '2. **Reflex gates (justify on the record if overridden):** Avoid gradient headline text, avoid one-colored-word headline gimmick, avoid generic card-soup layouts or stock hero templates.',
    '3. **Build from the job:** Design around the visitor action (book, buy, subscribe, try, sign up, hire, listen). Open with the strongest real visual/product moment.',
    '4. **Verbs supported:** Build a new page, `redesign <target>` (preserve all links/handlers/wiring while upgrading design system & layout), or `audit <target>` (report Floor/Reflex/Finish issues clearly).',
    '5. **Pre-emit critique stamp:** Start CSS output with a Hallmark stamp comment plus 6-axis pre-emit critique (P/H/E/S/R/V scored 1–5, naming the weakest axis and fix).',
    dealtThemes.length > 0 ? 'Dealt Hallmark Themes for this request:\n' + themeLines.join('\n') : '',
  ]
    .filter(Boolean)
    .join('\n\n');

  return {
    active: true,
    dealtThemes,
    contextBlock: contextBlock.slice(0, 2600),
  };
}
