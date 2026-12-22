/**
 * Deterministic, text-only emotion estimation ported from zeeburgers00-glitch/JARVIS.
 * Estimates likely mood from English and Roman Urdu keywords with negation handling
 * and returns a gentle tone hint for the AI router.
 */

export type EmotionLabel =
  | 'neutral'
  | 'happy'
  | 'excited'
  | 'calm'
  | 'focused'
  | 'grateful'
  | 'concerned'
  | 'sad'
  | 'angry'
  | 'tired';

export interface EmotionState {
  label: EmotionLabel;
  valence: number;
  arousal: number;
  confidence: number;
}

const KEYWORDS: Record<string, [EmotionLabel, number, number, number]> = {
  // happy / excited
  happy: ['happy', 0.6, 0.2, 1.0],
  khush: ['happy', 0.6, 0.2, 1.0],
  great: ['happy', 0.5, 0.2, 0.8],
  awesome: ['excited', 0.7, 0.5, 1.0],
  zabardast: ['excited', 0.7, 0.5, 1.0],
  kamaal: ['excited', 0.6, 0.4, 0.9],
  excited: ['excited', 0.6, 0.6, 1.0],
  yay: ['excited', 0.6, 0.6, 0.9],
  maza: ['happy', 0.5, 0.3, 0.8],
  mazay: ['happy', 0.5, 0.3, 0.8],
  love: ['happy', 0.5, 0.3, 0.7],
  // grateful
  thank: ['grateful', 0.5, 0.0, 0.9],
  thanks: ['grateful', 0.5, 0.0, 0.9],
  shukriya: ['grateful', 0.5, 0.0, 1.0],
  shukria: ['grateful', 0.5, 0.0, 1.0],
  mehrbani: ['grateful', 0.5, 0.0, 0.9],
  // calm
  calm: ['calm', 0.3, -0.3, 0.9],
  relax: ['calm', 0.3, -0.3, 0.8],
  sukoon: ['calm', 0.4, -0.3, 1.0],
  theek: ['calm', 0.2, -0.1, 0.4],
  // focused / urgent
  focus: ['focused', 0.0, 0.3, 0.8],
  jaldi: ['focused', -0.1, 0.5, 0.8],
  urgent: ['focused', -0.1, 0.5, 0.9],
  serious: ['focused', 0.0, 0.2, 0.7],
  // concerned / worried
  worried: ['concerned', -0.5, 0.4, 1.0],
  pareshan: ['concerned', -0.5, 0.4, 1.0],
  tension: ['concerned', -0.5, 0.5, 1.0],
  mushkil: ['concerned', -0.4, 0.3, 0.9],
  problem: ['concerned', -0.4, 0.3, 0.8],
  afraid: ['concerned', -0.5, 0.5, 0.9],
  dar: ['concerned', -0.4, 0.4, 0.7],
  // sad
  sad: ['sad', -0.6, -0.3, 1.0],
  upset: ['sad', -0.5, -0.1, 0.9],
  dukh: ['sad', -0.6, -0.2, 1.0],
  akela: ['sad', -0.5, -0.3, 0.9],
  lonely: ['sad', -0.5, -0.3, 0.9],
  // angry / frustrated
  angry: ['angry', -0.6, 0.6, 1.0],
  gussa: ['angry', -0.6, 0.6, 1.0],
  frustrated: ['angry', -0.5, 0.5, 1.0],
  tang: ['angry', -0.4, 0.4, 0.7],
  hate: ['angry', -0.5, 0.4, 0.8],
  // tired
  tired: ['tired', -0.3, -0.5, 1.0],
  thaka: ['tired', -0.3, -0.5, 1.0],
  thak: ['tired', -0.3, -0.5, 0.9],
  neend: ['tired', -0.2, -0.5, 0.9],
  sleepy: ['tired', -0.3, -0.5, 0.9],
};

const NEGATIONS = new Set(['not', 'no', 'never', 'nahi', 'na', 'mat']);

const TONE_BY_LABEL: Record<EmotionLabel, string> = {
  neutral: "Reply naturally and helpfully, matching the user's language.",
  happy: 'User sounds happy; reply warmly and match their positive energy.',
  excited: 'User sounds excited; reply energetically while staying accurate.',
  calm: 'User sounds calm; reply gently and concisely.',
  focused: 'User sounds focused or in a hurry; reply briefly and directly.',
  grateful: 'User is thankful; acknowledge politely and offer next help.',
  concerned: 'User sounds worried; reply reassuringly, simply, step by step.',
  sad: 'User sounds sad; reply empathetically, do not rush or joke.',
  angry: 'User sounds frustrated; stay calm, acknowledge briefly, and solve the issue.',
  tired: 'User sounds tired; keep the reply short and easy to scan.',
};

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function detectEmotion(text: string): EmotionState {
  const words = text
    .toLowerCase()
    .split(/\s+/)
    .map((w) => w.replace(/^[.,!?;:"'()[\]]+|[.,!?;:"'()[\]]+$/g, ''))
    .filter(Boolean);

  let valence = 0;
  let arousal = 0.3;
  let totalWeight = 0;
  const scores: Partial<Record<EmotionLabel, number>> = {};

  for (let i = 0; i < words.length; i++) {
    const entry = KEYWORDS[words[i]];
    if (!entry) continue;
    let [label, vDelta, aDelta, weight] = entry;

    const negated = words.slice(Math.max(0, i - 2), i).some((w) => NEGATIONS.has(w));
    if (negated) {
      vDelta = -vDelta;
      if (label === 'happy' || label === 'excited' || label === 'grateful' || label === 'calm') {
        label = vDelta < 0 ? 'concerned' : label;
      }
    }

    valence += vDelta * weight;
    arousal += aDelta * weight;
    totalWeight += weight;
    scores[label] = (scores[label] ?? 0) + weight;
  }

  if (totalWeight === 0) {
    return { label: 'neutral', valence: 0, arousal: 0.3, confidence: 0 };
  }

  const label = (Object.entries(scores).sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0))[0]?.[0] ??
    'neutral') as EmotionLabel;

  return {
    label,
    valence: Number(clamp(valence / Math.max(1, totalWeight), -1, 1).toFixed(2)),
    arousal: Number(clamp(0.3 + (arousal - 0.3) / Math.max(1, totalWeight), 0, 1).toFixed(2)),
    confidence: Number(clamp(totalWeight / 2, 0, 1).toFixed(2)),
  };
}

export function getToneInstruction(state: EmotionState): string {
  return TONE_BY_LABEL[state.label] ?? TONE_BY_LABEL.neutral;
}
