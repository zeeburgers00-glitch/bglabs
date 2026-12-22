export type KnowledgeDomainId =
  | 'youtube_automation'
  | 'youtube_publishing'
  | 'image_generation'
  | 'video_generation'
  | 'video_editing'
  | 'avatar_voice_audio'
  | 'skills_mcp_workflows';

export interface KnowledgeRepo {
  slug: string;
  url: string;
  domain: KnowledgeDomainId;
}

export interface KnowledgeDomain {
  id: KnowledgeDomainId;
  title: string;
  summary: string;
  keywords: string[];
  guidance: string;
  repos: KnowledgeRepo[];
  recommendedCpuFriendly: string[];
}

interface RawDomainDef {
  id: KnowledgeDomainId;
  title: string;
  summary: string;
  keywords: string[];
  guidance: string;
  recommendedCpuFriendly: string[];
  slugs: string[];
}

const RAW_DOMAINS: RawDomainDef[] = [
  {
    id: 'youtube_automation',
    title: 'YouTube Automation & Faceless Shorts Agents',
    summary: 'End-to-end automated YouTube video, Shorts, Reddit-to-video, clipping, and n8n channel pipelines.',
    keywords: [
      'youtube', 'yt', 'shorts', 'short', 'faceless', 'channel', 'moneyprinter', 'shortgpt',
      'tiktok', 'clips', 'clipping', 'reddit', 'viral', 'autopilot', 'n8n', 'automation',
      'script', 'hook', 'content', 'video maker', 'reels', 'social', 'autosocial',
    ],
    recommendedCpuFriendly: [
      'FujiwaraChoki/MoneyPrinterV2',
      'RayVentura/ShortGPT',
      'eat-pray-ai/yutu',
      'Orlinkzz/remotion-shorts-id',
      'aruntemme/n8n-faceless-youtube',
      'indishmarketer/claude-n8n-youtube-automation',
      'darkzOGx/youtube-automation-agent',
      'SamurAIGPT/ai-clipping-generator',
    ],
    guidance:
      'Design modular pipelines: Topic/Trend Intake -> Original Script & Hook -> Voiceover (cloud or lightweight TTS like Kokoro/Edge) -> Visual/B-roll assembly (FFmpeg/Remotion) -> Auto-captions (Whisper/WhisperX) -> SEO Metadata & Thumbnail brief -> Human review before upload. On a 4-core CPU without a GPU, use remote free LLM APIs for scripting and lightweight FFmpeg/Remotion or cloud APIs for rendering rather than local heavy diffusion models.',
    slugs: [
      'darkzOGx/youtube-automation-agent',
      'FujiwaraChoki/MoneyPrinter',
      'FujiwaraChoki/MoneyPrinterV2',
      'RayVentura/ShortGPT',
      'rushindrasinha/youtube-shorts-pipeline',
      'Katzca/AutoSocial',
      'artkulak/text2youtube',
      'MohamedElaassal/youtubeVideoGenerator',
      'hassancs91/Auto-GPT-YouTube-Prototype',
      'g-make-it/Youtube_Automation_TikTok_To_Youtube',
      'ChetanXpro/short-video-automation',
      'cristianzsh/youtube-video-maker',
      'SaiAkhil066/Youtube_Automation',
      'aruntemme/n8n-faceless-youtube',
      'Yashvi-Vekariya/ai-youtube-shorts-automation',
      'naqashafzal/AI-Content-Studio',
      'eddieoz/youtube-clips-automator',
      'eat-pray-ai/yutu',
      'ahmedsakri/youtube-agent-pro',
      'khaoss85/youtube-autopilot',
      'FuturewithAI-us/AI-YouTube-Channel-Automation',
      'jansencruz23/faceless-youtube-factory',
      'jastfan/MoneyPrinterTurboFast',
      'Anil-matcha/AI-Youtube-Shorts-Generator',
      'SaarD00/AI-Youtube-Shorts-Generator',
      'zackmawaldi/YouTube-shorts-generator',
      'leamsigc/ShortsGenerator',
      'Dark2C/Viral-Faceless-Shorts-Generator',
      'nikhilnair31/YouTube-Shorts-Generator',
      'Shaarav4795/ClippedAI',
      'SamurAIGPT/AI-Faceless-Video-Generator',
      'SamurAIGPT/ai-clipping-generator',
      'Alfinjohnson/Auto-YouTube',
      'itsPremkumar/Automated-Video-Generator',
      'AbdullahNaveed/ai-shorts-generator',
      'yazilimacademy/AI-Youtube-Shorts-Generator',
      'IgorShadurin/app.yumcut.com',
      'JoasASantos/ShortsCreator',
      'gavink97/reddit-shorts-generator',
      'sajid5669/AutoShorts-Studio',
      'kleZ799/clipmint',
      'mvkro1/Automated-YouTube-Shorts-Generator',
      'bilalnaseer/faceless-youtube-shorts',
      'GONAASK/Youtube-Short-Automation',
      'asaadbalum2/ViralShorts-Factory',
      'Orlinkzz/remotion-shorts-id',
      'aqibmehrban/Automatic-Reddit-text-to-Video-Generator-and-youtube-uploader',
      'theone-ctrl/ai-content-automation-n8n',
      'shubhamnevgi/Content-creation-with-N8N-AI-Agent',
      'indishmarketer/claude-n8n-youtube-automation',
    ],
  },
  {
    id: 'youtube_publishing',
    title: 'YouTube Upload, Scheduling & Publishing',
    summary: 'Uploaders, batch/scheduled publishing, MCP upload skills, transcription workflows, and yt-dlp.',
    keywords: [
      'upload', 'uploader', 'publish', 'publisher', 'schedule', 'scheduled', 'batch', 'bulk',
      'youtube api', 'oauth', 'yt-dlp', 'download', 'transcript', 'transcription', 'caption',
      'metadata', 'tags', 'title', 'description', 'thumbnail', 'youtube mcp',
    ],
    recommendedCpuFriendly: [
      'anwerj/youtube-uploader-mcp',
      'cympotekdev/youtube-uploader-skill',
      'oil-oil/video-publisher-skill',
      'yt-dlp/yt-dlp',
      'thiagoyudji/youtube-scheduled-uploader',
      'autom8wmark/n8n-automation-youtube-transcription',
    ],
    guidance:
      'Use official YouTube Data API v3 with OAuth 2.0 (never store secrets in source code), respect daily API quota units (~1,600 units per upload), default uploads to private/unlisted for verification, attach accurate metadata/disclosures, and use idempotent scheduling queues with retry/backoff.',
    slugs: [
      'anwerj/youtube-uploader-mcp',
      'cympotekdev/youtube-uploader-skill',
      'oil-oil/video-publisher-skill',
      'wanghaisheng/easy-uploader',
      'redianmarku/youtube-video-uploader',
      'pkrumins/youtube-uploader',
      'aprietof/Youtube-Uploader',
      'SteBurz/youtube-uploader',
      'noviceiii/youtube-upload',
      'antonin309/yt-shorts-uploader',
      'thiagoyudji/youtube-scheduled-uploader',
      'jeffreychuuu/youtube_batch_uploader',
      'arunrsingh/YouTubeBulkUploader',
      'udbhav-shrinet/youtube-auto-uploader',
      'autom8wmark/n8n-automation-youtube-transcription',
      'yt-dlp/yt-dlp',
      'MarshallOfSound/Google-Play-Music-Desktop-Player-UNOFFICIAL-',
    ],
  },
  {
    id: 'image_generation',
    title: 'Image Generation & Image Agents',
    summary: 'ComfyUI, Flux, Stable Diffusion, ControlNet, InstantID, IP-Adapter, upscaling, restoration, and image MCP servers.',
    keywords: [
      'image', 'img', 'photo', 'picture', 'thumbnail', 'logo', 'comfyui', 'comfy', 'flux',
      'stable diffusion', 'sdxl', 'controlnet', 'ip-adapter', 'instantid', 'inpaint', 'inpainting',
      'upscale', 'esrgan', 'codeformer', 'gfpgan', 'photomaker', 'pulid', 'fooocus', 'invokeai',
      'automatic1111', 'diffusers', 'ic-light', 'layerdiffuse', 'brushnet', 'novelai', 'image mcp',
    ],
    recommendedCpuFriendly: [
      'Ichigo3766/image-gen-mcp',
      'ShalomObongo/codex-imagegen-mcp',
      'mason276752/n8n-nodes-comfyui',
      'zhuyansen/awesome-ai-image-skills',
      'g-aggarwal/Pollinator',
    ],
    guidance:
      'Provide detailed, structured prompts (subject, composition, lighting, lens/style, negative constraints, aspect ratio 16:9 for YouTube thumbnails / 9:16 for Shorts). Clarify clearly that ComfyUI, Flux, Fooocus, ControlNet, and Real-ESRGAN require a dedicated GPU or cloud GPU endpoint (RunPod, Replicate, Modal, Hugging Face, or hosted API) — on a 4-core CPU, call hosted APIs or MCP bridges instead.',
    slugs: [
      'comfyanonymous/ComfyUI',
      'AUTOMATIC1111/stable-diffusion-webui',
      'invoke-ai/InvokeAI',
      'lllyasviel/Fooocus',
      'huggingface/diffusers',
      'Stability-AI/stablediffusion',
      'CompVis/stable-diffusion',
      'black-forest-labs/flux',
      'instantX-research/InstantID',
      'tencent-ailab/IP-Adapter',
      'lllyasviel/ControlNet',
      'xinntao/Real-ESRGAN',
      'sczhou/CodeFormer',
      'TencentARC/GFPGAN',
      'TencentARC/PhotoMaker',
      'tencent-ailab/PhotoMaker',
      'lllyasviel/IC-Light',
      'lllyasviel/LayerDiffuse',
      'XLabs-AI/x-flux',
      'ToTheBeginning/PuLID',
      'lllyasviel/BrushNet',
      'alimama-creative/FLUX-Controlnet-Inpainting',
      'Bria-AI/FIBO',
      'g-aggarwal/Pollinator',
      'SamurAIGPT/ai-logo-studio',
      'mason276752/n8n-nodes-comfyui',
      'Ichigo3766/image-gen-mcp',
      'ShalomObongo/codex-imagegen-mcp',
      'xinvxueyuan/NovelAI-Image-MCP',
      'zhuyansen/awesome-ai-image-skills',
      'backblaze-labs/awesome-image-generation',
      'umitkacar/awesome-comfyui',
    ],
  },
  {
    id: 'video_generation',
    title: 'Video Generation & AI Video Models',
    summary: 'Open-weight text-to-video and image-to-video models (Wan2.1/2.2, CogVideoX, HunyuanVideo, LTX-Video, Open-Sora, AnimateDiff) and video agents.',
    keywords: [
      'video gen', 'text to video', 'text-to-video', 't2v', 'i2v', 'image to video', 'wan2',
      'wan 2', 'cogvideo', 'cogvideox', 'hunyuan', 'ltx', 'open-sora', 'sora', 'animatediff',
      'videocrafter', 'videocomposer', 'kling', 'genmo', 'vgen', 'ai video', 'b-roll', 'scene',
      'motion', 'animation', 'video agent',
    ],
    recommendedCpuFriendly: [
      'DojoCodingLabs/remotion-superpowers',
      'SamurAIGPT/open-ai-video-agent',
      'CharlesCreativeContent/BentoText2Video',
    ],
    guidance:
      'Break video concepts into concise 3–6 second shot lists (camera move, subject action, lighting, transition, audio cue). Be explicit that open-weight video diffusion models (Wan2.1/2.2, HunyuanVideo, CogVideoX, LTX-Video, Open-Sora) require high-VRAM GPUs or hosted inference endpoints; on CPU-only machines, combine programmatic motion graphics (Remotion + FFmpeg) with stock/API clips.',
    slugs: [
      'Wan-Video/Wan2.1',
      'Wan-Video/Wan2.2',
      'zai-org/CogVideo',
      'THUDM/CogVideo',
      'hunyuanvideo/HunyuanVideo',
      'Lightricks/LTX-Video',
      'genmoai/models',
      'PKU-YuanGroup/Open-Sora',
      'PKU-YuanGroup/Open-Sora-Plan',
      'showlab/Show-1',
      'showlab/Tune-A-Video',
      'guoyww/AnimateDiff',
      'Stability-AI/generative-models',
      'MCG-NJU/VideoCrafter',
      'AILab-CVC/VideoCrafter',
      'ali-vilab/VideoComposer',
      'VideoVerses/VideoTuna',
      'FoundationVision/VAR',
      'FoundationVision/LlamaGen',
      'MCG-NJU/VideoCrafter2',
      'ali-vilab/VGen',
      'THUDM/CogVideoX',
      'augstai/awesome-ai-video-generation',
      'backblaze-labs/awesome-video-generation',
      'Scottcjn/awesome-ai-video-generation',
      'jianzhnie/awesome-text-to-video',
      'soraw-si/Awesome-Text-to-Video-Generation',
      'ishandutta2007/Video-Generation-Landscape',
      'longxiang-ai/awesome-video-diffusions',
      'M0r41/Kling-AI-Webui',
      'CharlesCreativeContent/BentoText2Video',
      'SamurAIGPT/open-ai-video-agent',
      'DojoCodingLabs/remotion-superpowers',
    ],
  },
  {
    id: 'video_editing',
    title: 'Video Editing, Clipping & Rendering',
    summary: 'Remotion, FFmpeg, MoviePy, PySceneDetect, Auto-Editor, Whisper/WhisperX captions, and automated clip renderers.',
    keywords: [
      'edit', 'editing', 'editor', 'ffmpeg', 'remotion', 'moviepy', 'render', 'rendering',
      'cut', 'trim', 'jumpcut', 'silence', 'auto-editor', 'pyscenedetect', 'scene detect',
      'whisper', 'whisperx', 'subtitle', 'subtitles', 'caption', 'captions', 'srt', 'vtt',
      'timeline', 'aspect ratio', '9:16', '16:9', 'encode', 'codec', 'clip', 'capcut',
    ],
    recommendedCpuFriendly: [
      'FFmpeg/FFmpeg',
      'remotion-dev/remotion',
      'wyattblue/auto-editor',
      'Breakthrough/PySceneDetect',
      'Zulko/moviepy',
      'yt-dlp/yt-dlp',
      'DojoCodingLabs/remotion-superpowers',
    ],
    guidance:
      'Produce copy-ready FFmpeg commands, MoviePy/Python scripts, or Remotion React compositions in fenced code blocks. Always specify resolution (1080x1920 for Shorts, 1920x1080 for long-form), fps (30/60), audio normalization (-14 LUFS target for YouTube), H.264/AAC compatibility flags (`-pix_fmt yuv420p -movflags +faststart`), and word-level subtitle styling with WhisperX.',
    slugs: [
      'remotion-dev/remotion',
      'Zulko/moviepy',
      'Breakthrough/PySceneDetect',
      'wyattblue/auto-editor',
      'm-bain/whisperX',
      'openai/whisper',
      'FFmpeg/FFmpeg',
      'yt-dlp/yt-dlp',
      'kkroening/ffmpeg-python',
      'ErikBjare/gpt-pilot',
      'SamurAIGPT/ai-clipping-generator',
      'Creative-Coders-Consortium-C3/youtube-video-to-shorts-generator',
      'romanticamaj/awesome-video-toolkit',
      'DojoCodingLabs/remotion-superpowers',
      'Orlinkzz/remotion-shorts-id',
      'adithya-s-k/Storyblocks',
      'pratikone/videoVenom',
      'Cripacx/mediagen',
      'BarneyD66/clipmivo-tools',
    ],
  },
  {
    id: 'avatar_voice_audio',
    title: 'AI Avatars, Voice & Audio',
    summary: 'Lip-sync avatars (Wav2Lip, SadTalker, LivePortrait, MuseTalk, EchoMimic), TTS (F5-TTS, Kokoro, Fish-Speech, OpenVoice, Bark, StyleTTS2), and voice conversion (RVC, Seed-VC).',
    keywords: [
      'avatar', 'avatars', 'talking head', 'lip sync', 'lipsync', 'wav2lip', 'sadtalker',
      'liveportrait', 'musetalk', 'echomimic', 'voice', 'tts', 'text to speech', 'speech',
      'audio', 'voiceover', 'voice clone', 'cloning', 'dubbing', 'rvc', 'f5-tts', 'kokoro',
      'fish-speech', 'openvoice', 'coqui', 'bark', 'silero', 'styletts', 'seed-vc', 'podcast',
      'narrator', 'narration',
    ],
    recommendedCpuFriendly: [
      'hexgrad/kokoro',
      'snakers4/silero-models',
      'openai/whisper',
      'm-bain/whisperX',
    ],
    guidance:
      'Highlight CPU-friendly TTS options (Kokoro, Silero VAD/TTS) for low-end machines versus GPU-heavy neural lip-sync & voice cloning (LivePortrait, MuseTalk, EchoMimic, F5-TTS, Fish-Speech, RVC). Always recommend obtaining explicit voice/likeness consent and clear synthetic-media disclosure where required by YouTube policy.',
    slugs: [
      'Rudrabha/Wav2Lip',
      'OpenTalker/SadTalker',
      'Kijai/ComfyUI-LivePortraitKJ',
      'KwaiVGI/LivePortrait',
      'TMElyralab/MuseTalk',
      'antgroup/echomimic',
      'F5-TTS/F5-TTS',
      'coqui-ai/TTS',
      'RVC-Project/Retrieval-based-Voice-Conversion-WebUI',
      'suno-ai/bark',
      'myshell-ai/OpenVoice',
      'fishaudio/fish-speech',
      'SWivid/F5-TTS',
      'm-bain/whisperX',
      'openai/whisper',
      'snakers4/silero-models',
      'yl4579/StyleTTS2',
      'Plachtaa/seed-vc',
      'hexgrad/kokoro',
    ],
  },
  {
    id: 'skills_mcp_workflows',
    title: 'Agent Skills, Workflows & MCP Orchestration',
    summary: 'Agent skill registries, MCP servers/registries, multi-agent orchestration (CrewAI, LangGraph, AutoGen, ADK, OpenAI Agents), and visual automators (n8n, Dify, Flowise, Activepieces, Sim).',
    keywords: [
      'mcp', 'skill', 'skills', 'workflow', 'workflows', 'orchestration', 'multi-agent',
      'agent', 'agents', 'crewai', 'langgraph', 'autogen', 'adk', 'n8n', 'dify', 'flowise',
      'activepieces', 'superpowers', 'toolkit', 'pipeline', 'webhook', 'trigger', 'sim',
      'comfyui-manager', 'youtube2skills', 'agent-skills', 'registry', 'awesome',
    ],
    recommendedCpuFriendly: [
      'n8n-io/n8n',
      'activepieces/activepieces',
      'langgenius/dify',
      'FlowiseAI/Flowise',
      'lastmile-ai/mcp-agent',
      'VoltAgent/awesome-agent-skills',
      'obra/superpowers',
      'Abdulrahman0Khaled/youtube2skills',
    ],
    guidance:
      'Architect workflows with typed inputs/outputs, explicit permission boundaries, dry-run validation, idempotent retries, and secrets stored strictly in environment variables. Favor lightweight API-driven orchestrators (n8n, Activepieces, LangGraph, MCP servers) that run comfortably on a 4-core CPU while delegating heavy LLM/media inference to remote APIs.',
    slugs: [
      'VoltAgent/awesome-agent-skills',
      'addyosmani/agent-skills',
      'obra/superpowers',
      'sickn33/agentic-awesome-skills',
      'softaworks/agent-toolkit',
      'agentskillexchange/skills',
      'skillmatic-ai/awesome-agent-skills',
      'Prat011/awesome-llm-skills',
      'coleam00/skills',
      'MicrosoftDocs/Agent-Skills',
      'github/awesome-copilot',
      'appcypher/awesome-mcp-servers',
      'mcpHQ/awesome-mcp-servers',
      'toolsdk-ai/toolsdk-mcp-registry',
      'PipedreamHQ/awesome-mcp-servers',
      'lastmile-ai/mcp-agent',
      'google/adk-python',
      'openai/openai-agents-python',
      'crewAIInc/crewAI',
      'langchain-ai/langgraph',
      'microsoft/autogen',
      'activepieces/activepieces',
      'n8n-io/n8n',
      'langgenius/dify',
      'FlowiseAI/Flowise',
      'simstudioai/sim',
      'Comfy-Org/ComfyUI-Manager',
      'JuneYaooo/awesome-ai-media-skills',
      'YsYeoh/agent-skills-hub',
      'Abdulrahman0Khaled/youtube2skills',
    ],
  },
];

export const GITHUB_DISCOVERY_SEARCHES = [
  'https://github.com/search?q=youtube+automation+AI&type=repositories',
  'https://github.com/search?q=youtube+shorts+generator&type=repositories',
  'https://github.com/search?q=youtube+uploader+automation&type=repositories',
  'https://github.com/search?q=faceless+youtube+AI&type=repositories',
  'https://github.com/search?q=AI+video+generation&type=repositories',
  'https://github.com/search?q=text+to+video&type=repositories',
  'https://github.com/search?q=AI+image+generation&type=repositories',
  'https://github.com/search?q=ComfyUI+workflows&type=repositories',
  'https://github.com/search?q=video+editing+AI+agent&type=repositories',
  'https://github.com/search?q=content+creation+automation+n8n&type=repositories',
  'https://github.com/search?q=YouTube+MCP+server&type=repositories',
  'https://github.com/search?q=AI+media+generation+skills&type=repositories',
];

const SLUG_RE = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;

export const KNOWLEDGE_DOMAINS: KnowledgeDomain[] = RAW_DOMAINS.map((raw) => {
  const seen = new Set<string>();
  const repos: KnowledgeRepo[] = [];
  for (const slug of raw.slugs) {
    if (!SLUG_RE.test(slug)) continue;
    const key = slug.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    repos.push({
      slug,
      url: `https://github.com/${slug}`,
      domain: raw.id,
    });
  }
  return {
    id: raw.id,
    title: raw.title,
    summary: raw.summary,
    keywords: raw.keywords,
    guidance: raw.guidance,
    recommendedCpuFriendly: raw.recommendedCpuFriendly,
    repos,
  };
});

// Deduplicated global repo index across all domains
const allUniqueSlugs = new Set<string>();
export const ALL_KNOWLEDGE_REPOS: KnowledgeRepo[] = [];
for (const domain of KNOWLEDGE_DOMAINS) {
  for (const repo of domain.repos) {
    const key = repo.slug.toLowerCase();
    if (allUniqueSlugs.has(key)) continue;
    allUniqueSlugs.add(key);
    ALL_KNOWLEDGE_REPOS.push(repo);
  }
}

export interface KnowledgeRetrievalResult {
  matchedDomains: Array<{ id: KnowledgeDomainId; title: string; repoCount: number; score: number }>;
  contextBlock: string;
  totalUniqueRepos: number;
}

export function getKnowledgeSummary() {
  return {
    totalUniqueRepos: ALL_KNOWLEDGE_REPOS.length,
    domains: KNOWLEDGE_DOMAINS.map((d) => ({
      id: d.id,
      title: d.title,
      summary: d.summary,
      repoCount: d.repos.length,
      recommendedCpuFriendly: d.recommendedCpuFriendly,
    })),
    discoverySearches: GITHUB_DISCOVERY_SEARCHES,
  };
}

export function searchKnowledgeRepos(query: string, limit = 25): KnowledgeRepo[] {
  const q = query.trim().toLowerCase();
  if (!q) return ALL_KNOWLEDGE_REPOS.slice(0, limit);
  const terms = q.split(/\s+/).filter(Boolean);
  return ALL_KNOWLEDGE_REPOS.filter((r) => {
    const hay = `${r.slug} ${r.domain}`.toLowerCase();
    return terms.every((t) => hay.includes(t));
  }).slice(0, limit);
}

/**
 * Retrieves the most relevant domain blueprints and repository references for a user query
 * so chat agents can design accurate, powerful YouTube, media, image, video, voice, and MCP
 * workflows without bloating the prompt context window.
 */
export function retrieveAgentKnowledge(query: string): KnowledgeRetrievalResult {
  const lower = query.toLowerCase();
  const scored: Array<{ domain: KnowledgeDomain; score: number }> = [];

  for (const domain of KNOWLEDGE_DOMAINS) {
    let score = 0;
    for (const kw of domain.keywords) {
      if (lower.includes(kw)) {
        score += kw.includes(' ') ? 3 : kw.length >= 6 ? 2 : 1;
      }
    }
    // Direct repo name mentions boost match heavily
    for (const repo of domain.repos) {
      const repoName = repo.slug.split('/')[1]?.toLowerCase() ?? '';
      if (repoName.length >= 4 && lower.includes(repoName)) {
        score += 4;
      }
    }
    if (score > 0) {
      scored.push({ domain, score });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  const top = scored.slice(0, 3);

  if (top.length === 0) {
    return {
      matchedDomains: [],
      contextBlock: '',
      totalUniqueRepos: ALL_KNOWLEDGE_REPOS.length,
    };
  }

  const sections = top.map(({ domain }) => {
    // Prioritize repos explicitly mentioned in query, then CPU-friendly picks, then top catalog entries
    const explicitlyMentioned = domain.repos
      .filter((r) => {
        const name = r.slug.split('/')[1]?.toLowerCase() ?? '';
        return name.length >= 4 && lower.includes(name);
      })
      .map((r) => r.slug);

    const curated = Array.from(
      new Set([
        ...explicitlyMentioned,
        ...domain.recommendedCpuFriendly,
        ...domain.repos.slice(0, 12).map((r) => r.slug),
      ]),
    ).slice(0, 16);

    return [
      `### ${domain.title} (${domain.repos.length} indexed repos)`,
      `Guidance: ${domain.guidance}`,
      `Key GitHub repos: ${curated.join(', ')}`,
    ].join('\n');
  });

  const contextBlock = [
    `[Prism Integrated Ecosystem Knowledge — ${ALL_KNOWLEDGE_REPOS.length} unique media, YouTube, image, video, audio & agent repos indexed server-side]`,
    'Note: These repositories are indexed as architectural blueprints and tool references (not pre-installed GPU binaries inside this web sandbox). Recommend concrete, copy-ready workflows, scripts, Remotion/FFmpeg/n8n configs, or cloud/API integrations using these tools, and be honest about CPU-only vs GPU requirements.',
    ...sections,
  ].join('\n\n');

  return {
    matchedDomains: top.map((t) => ({
      id: t.domain.id,
      title: t.domain.title,
      repoCount: t.domain.repos.length,
      score: t.score,
    })),
    contextBlock: contextBlock.slice(0, 3600),
    totalUniqueRepos: ALL_KNOWLEDGE_REPOS.length,
  };
}
