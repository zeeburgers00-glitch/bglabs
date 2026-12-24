export type CompanionEmotion =
  | 'neutral'
  | 'happy'
  | 'excited'
  | 'thinking'
  | 'focused'
  | 'empathetic'
  | 'surprised'
  | 'calm';

interface EmotionMeta {
  label: string;
  accent: string;
  glow: string;
  bg: string;
  leftEye: string;
  rightEye: string;
  mouth: string;
}

export const EMOTION_LIST: Array<{ id: CompanionEmotion; label: string; tagline: string }> = [
  { id: 'neutral', label: 'Ready', tagline: 'Calm & attentive' },
  { id: 'happy', label: 'Happy', tagline: 'Warm & upbeat' },
  { id: 'excited', label: 'Excited', tagline: 'High energy & ready' },
  { id: 'thinking', label: 'Thinking', tagline: 'Reasoning & planning' },
  { id: 'focused', label: 'Focused', tagline: 'Executing desktop task' },
  { id: 'empathetic', label: 'Caring', tagline: 'Supportive & gentle' },
  { id: 'surprised', label: 'Alert', tagline: 'Spotted something new' },
  { id: 'calm', label: 'Calm', tagline: 'Relaxed & steady' },
];

const EMOTION_META: Record<CompanionEmotion, EmotionMeta> = {
  neutral: {
    label: 'Ready',
    accent: '#38bdf8',
    glow: 'rgba(56, 189, 248, 0.42)',
    bg: 'radial-gradient(circle at 32% 28%, rgba(56,189,248,0.45), rgba(14,24,44,0.92) 68%)',
    leftEye: 'M32 45 C32 39, 41 39, 41 45 C41 51, 32 51, 32 45 Z',
    rightEye: 'M59 45 C59 39, 68 39, 68 45 C68 51, 59 51, 59 45 Z',
    mouth: 'M40 62 Q50 67 60 62',
  },
  happy: {
    label: 'Happy',
    accent: '#34d399',
    glow: 'rgba(52, 211, 153, 0.48)',
    bg: 'radial-gradient(circle at 30% 26%, rgba(52,211,153,0.48), rgba(8,28,32,0.92) 70%)',
    leftEye: 'M30 46 Q36.5 37 43 46',
    rightEye: 'M57 46 Q63.5 37 70 46',
    mouth: 'M36 59 Q50 74 64 59',
  },
  excited: {
    label: 'Excited',
    accent: '#fbbf24',
    glow: 'rgba(251, 191, 36, 0.5)',
    bg: 'radial-gradient(circle at 30% 25%, rgba(251,191,36,0.46), rgba(32,20,10,0.92) 72%)',
    leftEye: 'M31 44 L36.5 36 L42 44 L36.5 52 Z',
    rightEye: 'M58 44 L63.5 36 L69 44 L63.5 52 Z',
    mouth: 'M35 58 Q50 77 65 58',
  },
  thinking: {
    label: 'Thinking',
    accent: '#818cf8',
    glow: 'rgba(129, 140, 248, 0.48)',
    bg: 'radial-gradient(circle at 34% 28%, rgba(129,140,248,0.48), rgba(16,16,42,0.94) 70%)',
    leftEye: 'M31 44 H42',
    rightEye: 'M58 42 C58 37, 67 37, 67 42 C67 47, 58 47, 58 42 Z',
    mouth: 'M42 64 Q49 60 57 64',
  },
  focused: {
    label: 'Focused',
    accent: '#06b6d4',
    glow: 'rgba(6, 182, 212, 0.52)',
    bg: 'radial-gradient(circle at 32% 28%, rgba(6,182,212,0.48), rgba(6,22,36,0.94) 70%)',
    leftEye: 'M30 43 L43 45 L43 48 L30 46 Z',
    rightEye: 'M70 43 L57 45 L57 48 L70 46 Z',
    mouth: 'M41 63 L59 63',
  },
  empathetic: {
    label: 'Caring',
    accent: '#f472b6',
    glow: 'rgba(244, 114, 182, 0.44)',
    bg: 'radial-gradient(circle at 32% 26%, rgba(244,114,182,0.42), rgba(32,12,28,0.94) 70%)',
    leftEye: 'M31 45 Q36.5 40 42 45',
    rightEye: 'M58 45 Q63.5 40 69 45',
    mouth: 'M41 62 Q50 68 59 62',
  },
  surprised: {
    label: 'Alert',
    accent: '#fb7185',
    glow: 'rgba(251, 113, 133, 0.46)',
    bg: 'radial-gradient(circle at 32% 28%, rgba(251,113,133,0.42), rgba(30,12,20,0.94) 70%)',
    leftEye: 'M31 44 C31 36, 42 36, 42 44 C42 52, 31 52, 31 44 Z',
    rightEye: 'M58 44 C58 36, 69 36, 69 44 C69 52, 58 52, 58 44 Z',
    mouth: 'M44 63 C44 58, 56 58, 56 63 C56 68, 44 68, 44 63 Z',
  },
  calm: {
    label: 'Calm',
    accent: '#60a5fa',
    glow: 'rgba(96, 165, 250, 0.4)',
    bg: 'radial-gradient(circle at 32% 28%, rgba(96,165,250,0.38), rgba(10,20,38,0.94) 70%)',
    leftEye: 'M31 46 Q36.5 49 42 46',
    rightEye: 'M58 46 Q63.5 49 69 46',
    mouth: 'M41 62 Q50 66 59 62',
  },
};

interface EmotionOrbProps {
  emotion: CompanionEmotion;
  speaking?: boolean;
  listening?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

export function EmotionOrb({
  emotion,
  speaking = false,
  listening = false,
  size = 'lg',
}: EmotionOrbProps) {
  const meta = EMOTION_META[emotion] ?? EMOTION_META.neutral;
  const dim =
    size === 'sm' ? 'w-14 h-14' : size === 'md' ? 'w-20 h-20' : 'w-28 h-28 sm:w-32 sm:h-32';
  const isStrokedEyes = emotion === 'happy' || emotion === 'thinking' || emotion === 'empathetic' || emotion === 'calm';
  const isFilledBoth = !isStrokedEyes;

  return (
    <div
      className={`relative ${dim} rounded-full flex items-center justify-center shrink-0 select-none transition-transform duration-300 ${
        listening ? 'scale-105' : speaking ? 'scale-[1.03]' : ''
      }`}
      aria-label={`BG AI emotion: ${meta.label}`}
      style={{
        boxShadow: `0 0 ${speaking || listening ? 46 : 30}px -6px ${meta.glow}, inset 0 1px 0 rgba(255,255,255,0.32)`,
        background: meta.bg,
        border: `1.5px solid ${meta.accent}66`,
      }}
    >
      {/* Subtle outer ring when listening or speaking */}
      {(listening || speaking) && (
        <span
          aria-hidden="true"
          className="absolute -inset-1.5 rounded-full opacity-55"
          style={{
            border: `1.5px solid ${meta.accent}`,
            animation: 'streamShimmer 1.1s ease-in-out infinite',
          }}
        />
      )}

      <svg viewBox="0 0 100 100" className="w-[82%] h-[82%] overflow-visible">
        {/* Specular top glass arc */}
        <path
          d="M24 28 Q50 10 76 28"
          fill="none"
          stroke="rgba(255,255,255,0.28)"
          strokeWidth="3"
          strokeLinecap="round"
        />

        {/* Eyes */}
        {emotion === 'thinking' ? (
          <>
            <path
              d={meta.leftEye}
              stroke="#ffffff"
              strokeWidth="4.2"
              strokeLinecap="round"
              fill="none"
            />
            <path d={meta.rightEye} fill="#ffffff" />
          </>
        ) : isFilledBoth ? (
          <>
            <path d={meta.leftEye} fill="#ffffff" />
            <path d={meta.rightEye} fill="#ffffff" />
          </>
        ) : (
          <>
            <path
              d={meta.leftEye}
              stroke="#ffffff"
              strokeWidth="4.2"
              strokeLinecap="round"
              fill="none"
            />
            <path
              d={meta.rightEye}
              stroke="#ffffff"
              strokeWidth="4.2"
              strokeLinecap="round"
              fill="none"
            />
          </>
        )}

        {/* Mouth / Speaking wave */}
        {speaking ? (
          <g fill="#ffffff">
            <rect x="34" y="59" width="5" height="9" rx="2.5">
              <animate attributeName="height" values="5;14;6;12;5" dur="0.6s" repeatCount="indefinite" />
              <animate attributeName="y" values="61;56;60;57;61" dur="0.6s" repeatCount="indefinite" />
            </rect>
            <rect x="43" y="56" width="5" height="14" rx="2.5">
              <animate attributeName="height" values="14;6;18;8;14" dur="0.52s" repeatCount="indefinite" />
              <animate attributeName="y" values="56;60;54;59;56" dur="0.52s" repeatCount="indefinite" />
            </rect>
            <rect x="52" y="58" width="5" height="11" rx="2.5">
              <animate attributeName="height" values="8;16;5;13;8" dur="0.58s" repeatCount="indefinite" />
              <animate attributeName="y" values="59;55;61;56;59" dur="0.58s" repeatCount="indefinite" />
            </rect>
            <rect x="61" y="60" width="5" height="7" rx="2.5">
              <animate attributeName="height" values="5;11;6;10;5" dur="0.65s" repeatCount="indefinite" />
              <animate attributeName="y" values="61;58;60;58;61" dur="0.65s" repeatCount="indefinite" />
            </rect>
          </g>
        ) : (
          <path
            d={meta.mouth}
            fill={emotion === 'surprised' ? '#ffffff' : 'none'}
            stroke="#ffffff"
            strokeWidth={emotion === 'surprised' ? '1.5' : '4.2'}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
      </svg>
    </div>
  );
}
