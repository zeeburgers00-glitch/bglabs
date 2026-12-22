import type { ModelEntry, ProviderApiStyle, ProviderCategory, ProviderInfo } from '../src/types.ts';

export interface CatalogProviderDef {
  id: string;
  name: string;
  category: ProviderCategory;
  baseUrl: string;
  apiStyle: ProviderApiStyle;
  envKey?: string;
  keyless: boolean;
  rateLimits: string;
  description: string;
  docsUrl: string;
  regionNote?: string;
  models: ModelEntry[];
}

/**
 * Curated directory based on https://github.com/mnfst/awesome-free-llm-apis
 * Covers permanent free-tier Provider APIs and OpenAI-compatible Inference Providers.
 */
export const BASE_CATALOG: CatalogProviderDef[] = [
  {
    id: 'gemini',
    name: 'Google Gemini',
    category: 'provider',
    baseUrl: 'https://generativelanguage.googleapis.com',
    apiStyle: 'gemini',
    envKey: 'GEMINI_API_KEY',
    keyless: false,
    rateLimits: 'Free tier · Server-configured',
    description:
      'Built-in multimodal models running through the server-side Gemini Interactions API with streaming and thinking traces.',
    docsUrl: 'https://ai.google.dev/gemini-api/docs',
    regionNote: 'Region availability varies for free tier',
    models: [
      {
        id: 'gemini-helium',
        name: 'Gemini Helium',
        contextWindow: '1M',
        capabilities: ['Streaming', 'Vision', 'Reasoning'],
        notes: 'Balanced speed and reasoning for chat and agentic tasks.',
      },
      {
        id: 'gemini-3.5-flash-lite',
        name: 'Gemini 3.5 Flash Lite',
        contextWindow: '1M',
        capabilities: ['Streaming', 'Vision', 'Fast'],
        notes: 'Ultra-low latency option for quick summaries and edits.',
      },
    ],
  },
  {
    id: 'llm7',
    name: 'LLM7.io',
    category: 'inference',
    baseUrl: 'https://api.llm7.io/v1',
    apiStyle: 'openai',
    keyless: true,
    rateLimits: 'Keyless anonymous tier · Dynamic RPM',
    description:
      'OpenAI-compatible unified gateway providing anonymous free access to hosted open-weight models with no account required.',
    docsUrl: 'https://llm7.io',
    models: [
      {
        id: 'default',
        name: 'LLM7 Default',
        contextWindow: '128K',
        capabilities: ['Streaming', 'Keyless'],
        notes: 'Automatic router to the active default open model.',
      },
      {
        id: 'fast',
        name: 'LLM7 Fast',
        contextWindow: '128K',
        capabilities: ['Streaming', 'Keyless', 'Fast'],
      },
      {
        id: 'codestral-2501',
        name: 'Codestral 2501',
        contextWindow: '256K',
        capabilities: ['Streaming', 'Keyless', 'Code'],
      },
      {
        id: 'gpt-4o-mini',
        name: 'LLM7 Mini Route',
        contextWindow: '128K',
        capabilities: ['Streaming', 'Keyless'],
      },
    ],
  },
  {
    id: 'ovhcloud',
    name: 'OVHcloud AI',
    category: 'inference',
    baseUrl: 'https://oai.endpoints.kepler.ai.cloud.ovh.net/v1',
    apiStyle: 'openai',
    keyless: true,
    rateLimits: 'Anonymous tier · 2 req/min per IP',
    description:
      'European cloud inference endpoints hosting open-weight Llama, Mistral, Qwen, and DeepSeek models without requiring a key.',
    docsUrl: 'https://endpoints.ai.cloud.ovh.net',
    regionNote: 'Hosted in EU',
    models: [
      {
        id: 'Llama-3.3-70B-Instruct',
        name: 'Llama 3.3 70B Instruct',
        contextWindow: '128K',
        capabilities: ['Streaming', 'Keyless', 'Reasoning'],
      },
      {
        id: 'Mistral-Small-3.1-24B-Instruct-2503',
        name: 'Mistral Small 3.1 24B',
        contextWindow: '128K',
        capabilities: ['Streaming', 'Keyless', 'Fast'],
      },
      {
        id: 'Qwen2.5-Coder-32B-Instruct',
        name: 'Qwen 2.5 Coder 32B',
        contextWindow: '32K',
        capabilities: ['Streaming', 'Keyless', 'Code'],
      },
      {
        id: 'DeepSeek-R1-Distill-Llama-70B',
        name: 'DeepSeek R1 Distill 70B',
        contextWindow: '128K',
        capabilities: ['Streaming', 'Keyless', 'Reasoning'],
      },
    ],
  },
  {
    id: 'groq',
    name: 'Groq',
    category: 'inference',
    baseUrl: 'https://api.groq.com/openai/v1',
    apiStyle: 'openai',
    envKey: 'GROQ_API_KEY',
    keyless: false,
    rateLimits: '30 RPM · Model-specific TPD',
    description:
      'Ultra-low latency LPU inference platform hosting Llama, Qwen, and Mixtral families on an OpenAI-compatible API.',
    docsUrl: 'https://console.groq.com/docs',
    models: [
      {
        id: 'openai/gpt-oss-120b',
        name: 'GPT-OSS 120B (Groq)',
        contextWindow: '128K',
        capabilities: ['Streaming', 'Fast', 'Reasoning'],
        notes: 'High-capability open-weight reasoning model accelerated on Groq LPUs.',
      },
      {
        id: 'meta-llama/llama-4-maverick-17b-128e-instruct',
        name: 'Llama 4 Maverick (Groq)',
        contextWindow: '128K',
        capabilities: ['Streaming', 'Fast', 'Reasoning'],
      },
      {
        id: 'meta-llama/llama-4-scout-17b-16e-instruct',
        name: 'Llama 4 Scout (Groq)',
        contextWindow: '128K',
        capabilities: ['Streaming', 'Fast'],
      },
      {
        id: 'openai/gpt-oss-20b',
        name: 'GPT-OSS 20B (Groq)',
        contextWindow: '128K',
        capabilities: ['Streaming', 'Fast', 'Reasoning'],
      },
      {
        id: 'llama-3.3-70b-versatile',
        name: 'Llama 3.3 70B Versatile',
        contextWindow: '128K',
        capabilities: ['Streaming', 'Fast', 'Tools'],
      },
      {
        id: 'qwen/qwen3-32b',
        name: 'Qwen 3 32B (Groq)',
        contextWindow: '128K',
        capabilities: ['Streaming', 'Fast', 'Reasoning'],
      },
      {
        id: 'deepseek-r1-distill-llama-70b',
        name: 'DeepSeek R1 Distill 70B',
        contextWindow: '128K',
        capabilities: ['Streaming', 'Fast', 'Reasoning'],
      },
      {
        id: 'llama-3.1-8b-instant',
        name: 'Llama 3.1 8B Instant',
        contextWindow: '128K',
        capabilities: ['Streaming', 'Fast'],
      },
    ],
  },
  {
    id: 'cerebras',
    name: 'Cerebras',
    category: 'inference',
    baseUrl: 'https://api.cerebras.ai/v1',
    apiStyle: 'openai',
    envKey: 'CEREBRAS_API_KEY',
    keyless: false,
    rateLimits: '30 RPM · 1M tokens/day',
    description:
      'Wafer-scale high-throughput inference delivering thousands of tokens per second for open-weight models.',
    docsUrl: 'https://inference-docs.cerebras.ai',
    models: [
      {
        id: 'llama-3.3-70b',
        name: 'Llama 3.3 70B',
        contextWindow: '128K',
        capabilities: ['Streaming', 'Fast'],
      },
      {
        id: 'llama3.1-8b',
        name: 'Llama 3.1 8B',
        contextWindow: '128K',
        capabilities: ['Streaming', 'Fast'],
      },
    ],
  },
  {
    id: 'openrouter',
    name: 'OpenRouter',
    category: 'inference',
    baseUrl: 'https://openrouter.ai/api/v1',
    apiStyle: 'openai',
    envKey: 'OPENROUTER_API_KEY',
    keyless: false,
    rateLimits: '20 RPM · 50 RPD free models',
    description:
      'Multi-model aggregator exposing a rotating catalog of zero-cost open models via the :free model suffix.',
    docsUrl: 'https://openrouter.ai/docs',
    models: [
      {
        id: 'meta-llama/llama-3.3-70b-instruct:free',
        name: 'Llama 3.3 70B (Free)',
        contextWindow: '128K',
        capabilities: ['Streaming', 'Reasoning'],
      },
      {
        id: 'deepseek/deepseek-r1:free',
        name: 'DeepSeek R1 (Free)',
        contextWindow: '128K',
        capabilities: ['Streaming', 'Reasoning'],
      },
      {
        id: 'mistralai/mistral-small-3.1-24b-instruct:free',
        name: 'Mistral Small 3.1 (Free)',
        contextWindow: '128K',
        capabilities: ['Streaming', 'Fast'],
      },
      {
        id: 'qwen/qwen-2.5-coder-32b-instruct:free',
        name: 'Qwen 2.5 Coder 32B (Free)',
        contextWindow: '32K',
        capabilities: ['Streaming', 'Code'],
      },
    ],
  },
  {
    id: 'mistral',
    name: 'Mistral AI',
    category: 'provider',
    baseUrl: 'https://api.mistral.ai/v1',
    apiStyle: 'openai',
    envKey: 'MISTRAL_API_KEY',
    keyless: false,
    rateLimits: 'Experiment tier · ~1 RPS',
    description:
      'First-party API from Mistral AI offering free developer experimentation across Mistral Small and Codestral.',
    docsUrl: 'https://docs.mistral.ai',
    models: [
      {
        id: 'mistral-small-latest',
        name: 'Mistral Small',
        contextWindow: '128K',
        capabilities: ['Streaming', 'Tools'],
      },
      {
        id: 'codestral-latest',
        name: 'Codestral',
        contextWindow: '256K',
        capabilities: ['Streaming', 'Code'],
      },
    ],
  },
  {
    id: 'cohere',
    name: 'Cohere',
    category: 'provider',
    baseUrl: 'https://api.cohere.ai/compatibility/v1',
    apiStyle: 'openai',
    envKey: 'COHERE_API_KEY',
    keyless: false,
    rateLimits: '1,000 calls/month · Non-commercial',
    description:
      'Enterprise-focused Command models served through Cohere’s OpenAI-compatible v1 layer.',
    docsUrl: 'https://docs.cohere.com',
    models: [
      {
        id: 'command-a-03-2025',
        name: 'Command A',
        contextWindow: '256K',
        capabilities: ['Streaming', 'Reasoning', 'Tools'],
      },
      {
        id: 'command-r-plus-08-2024',
        name: 'Command R+',
        contextWindow: '128K',
        capabilities: ['Streaming', 'Tools'],
      },
    ],
  },
  {
    id: 'nvidia',
    name: 'NVIDIA NIM',
    category: 'inference',
    baseUrl: 'https://integrate.api.nvidia.com/v1',
    apiStyle: 'openai',
    envKey: 'NVIDIA_API_KEY',
    keyless: false,
    rateLimits: 'Free developer credits · ~40 RPM',
    description:
      'GPU-accelerated microservices serving Nemotron, Llama, DeepSeek, and Qwen open-weight models.',
    docsUrl: 'https://build.nvidia.com',
    models: [
      {
        id: 'nvidia/llama-3.1-nemotron-70b-instruct',
        name: 'Nemotron 70B Instruct',
        contextWindow: '128K',
        capabilities: ['Streaming', 'Reasoning'],
      },
      {
        id: 'meta/llama-3.3-70b-instruct',
        name: 'Llama 3.3 70B Instruct',
        contextWindow: '128K',
        capabilities: ['Streaming'],
      },
    ],
  },
  {
    id: 'github-models',
    name: 'GitHub Models',
    category: 'inference',
    baseUrl: 'https://models.inference.ai.azure.com',
    apiStyle: 'openai',
    envKey: 'GITHUB_TOKEN',
    keyless: false,
    rateLimits: 'Personal token · Tiered RPM/RPD',
    description:
      'Unified model catalog integrated with GitHub tokens for prototyping across Llama, DeepSeek, Phi, and Mistral.',
    docsUrl: 'https://docs.github.com/github-models',
    models: [
      {
        id: 'Llama-3.3-70B-Instruct',
        name: 'Llama 3.3 70B Instruct',
        contextWindow: '128K',
        capabilities: ['Streaming'],
      },
      {
        id: 'DeepSeek-R1',
        name: 'DeepSeek R1',
        contextWindow: '128K',
        capabilities: ['Streaming', 'Reasoning'],
      },
    ],
  },
  {
    id: 'huggingface',
    name: 'Hugging Face',
    category: 'inference',
    baseUrl: 'https://router.huggingface.co/v1',
    apiStyle: 'openai',
    envKey: 'HUGGINGFACE_API_KEY',
    keyless: false,
    rateLimits: 'Monthly free inference quota',
    description:
      'Hugging Face Inference Router connecting thousands of community open-weight checkpoints over one endpoint.',
    docsUrl: 'https://huggingface.co/docs/inference-providers',
    models: [
      {
        id: 'meta-llama/Llama-3.3-70B-Instruct',
        name: 'Llama 3.3 70B Instruct',
        contextWindow: '128K',
        capabilities: ['Streaming'],
      },
      {
        id: 'Qwen/Qwen2.5-Coder-32B-Instruct',
        name: 'Qwen 2.5 Coder 32B',
        contextWindow: '32K',
        capabilities: ['Streaming', 'Code'],
      },
    ],
  },
  {
    id: 'siliconflow',
    name: 'SiliconFlow',
    category: 'inference',
    baseUrl: 'https://api.siliconflow.com/v1',
    apiStyle: 'openai',
    envKey: 'SILICONFLOW_API_KEY',
    keyless: false,
    rateLimits: 'Permanent free small models tier',
    description:
      'Fast Asian/global inference host featuring permanently free Qwen, GLM, and DeepSeek distilled models.',
    docsUrl: 'https://docs.siliconflow.com',
    models: [
      {
        id: 'Qwen/Qwen2.5-7B-Instruct',
        name: 'Qwen 2.5 7B Instruct',
        contextWindow: '32K',
        capabilities: ['Streaming', 'Fast'],
      },
      {
        id: 'deepseek-ai/DeepSeek-R1-Distill-Qwen-7B',
        name: 'DeepSeek R1 Distill 7B',
        contextWindow: '32K',
        capabilities: ['Streaming', 'Reasoning'],
      },
    ],
  },
  {
    id: 'deepseek',
    name: 'DeepSeek',
    category: 'provider',
    baseUrl: 'https://api.deepseek.com/v1',
    apiStyle: 'openai',
    envKey: 'DEEPSEEK_API_KEY',
    keyless: false,
    rateLimits: 'Rate-limited developer tier',
    description:
      'Direct first-party API for DeepSeek-V3 and DeepSeek-R1 reasoning models with OpenAI SDK compatibility.',
    docsUrl: 'https://api-docs.deepseek.com',
    models: [
      {
        id: 'deepseek-chat',
        name: 'DeepSeek V3',
        contextWindow: '64K',
        capabilities: ['Streaming', 'Code'],
      },
      {
        id: 'deepseek-reasoner',
        name: 'DeepSeek R1',
        contextWindow: '64K',
        capabilities: ['Streaming', 'Reasoning'],
      },
    ],
  },
  {
    id: 'aion',
    name: 'Aion Labs',
    category: 'provider',
    baseUrl: 'https://api.aionlabs.ai/v1',
    apiStyle: 'openai',
    envKey: 'AION_API_KEY',
    keyless: false,
    rateLimits: '15 RPM · 20K tokens/day',
    description:
      'Free tier conversational and creative writing models accessible through an OpenAI-compatible API.',
    docsUrl: 'https://www.aionlabs.ai',
    regionNote: 'Requires card verification (not charged)',
    models: [
      {
        id: 'aion-labs/aion-2.0',
        name: 'Aion 2.0',
        contextWindow: '128K',
        capabilities: ['Streaming'],
      },
      {
        id: 'aion-labs/aion-rp-llama-3.1-8b',
        name: 'Aion RP Llama 3.1 8B',
        contextWindow: '32K',
        capabilities: ['Streaming', 'Fast'],
      },
    ],
  },
  {
    id: 'nebius',
    name: 'Nebius AI Studio',
    category: 'inference',
    baseUrl: 'https://api.studio.nebius.ai/v1',
    apiStyle: 'openai',
    envKey: 'NEBIUS_API_KEY',
    keyless: false,
    rateLimits: 'Free developer tier · Model RPM',
    description:
      'High-speed OpenAI-compatible inference for Llama, Qwen, and DeepSeek open-weight models.',
    docsUrl: 'https://docs.nebius.com/studio',
    models: [
      {
        id: 'meta-llama/Llama-3.3-70B-Instruct',
        name: 'Llama 3.3 70B Instruct',
        contextWindow: '128K',
        capabilities: ['Streaming', 'Fast'],
      },
      {
        id: 'deepseek-ai/DeepSeek-R1',
        name: 'DeepSeek R1',
        contextWindow: '128K',
        capabilities: ['Streaming', 'Reasoning'],
      },
    ],
  },
  {
    id: 'nscale',
    name: 'Nscale',
    category: 'inference',
    baseUrl: 'https://inference.api.nscale.com/v1',
    apiStyle: 'openai',
    envKey: 'NSCALE_API_KEY',
    keyless: false,
    rateLimits: 'Free tier quota · OpenAI-compatible',
    description:
      'Serverless European GPU inference platform hosting open-weight Llama and Qwen models.',
    docsUrl: 'https://docs.nscale.com',
    regionNote: 'Hosted in EU',
    models: [
      {
        id: 'meta-llama/Llama-3.3-70B-Instruct',
        name: 'Llama 3.3 70B Instruct',
        contextWindow: '128K',
        capabilities: ['Streaming'],
      },
    ],
  },
  {
    id: 'ai21',
    name: 'AI21 Labs',
    category: 'provider',
    baseUrl: 'https://api.ai21.com/studio/v1',
    apiStyle: 'openai',
    envKey: 'AI21_API_KEY',
    keyless: false,
    rateLimits: 'Free trial/tier developer quota',
    description:
      'First-party OpenAI-compatible API for the Jamba long-context hybrid SSM-Transformer family.',
    docsUrl: 'https://docs.ai21.com',
    models: [
      {
        id: 'jamba-large-1.6',
        name: 'Jamba Large 1.6',
        contextWindow: '256K',
        capabilities: ['Streaming', 'Reasoning'],
      },
      {
        id: 'jamba-mini-1.6',
        name: 'Jamba Mini 1.6',
        contextWindow: '256K',
        capabilities: ['Streaming', 'Fast'],
      },
    ],
  },
  {
    id: 'qwen',
    name: 'Alibaba Model Studio',
    category: 'provider',
    baseUrl: 'https://dashscope-intl.aliyuncs.com/compatible-mode/v1',
    apiStyle: 'openai',
    envKey: 'DASHSCOPE_API_KEY',
    keyless: false,
    rateLimits: 'Free quota per model · Intl region',
    description:
      'Official OpenAI-compatible endpoint for Qwen-Plus, Qwen-Turbo, and Qwen-Coder models.',
    docsUrl: 'https://www.alibabacloud.com/help/en/model-studio',
    models: [
      {
        id: 'qwen-plus',
        name: 'Qwen Plus',
        contextWindow: '128K',
        capabilities: ['Streaming', 'Reasoning'],
      },
      {
        id: 'qwen-turbo',
        name: 'Qwen Turbo',
        contextWindow: '128K',
        capabilities: ['Streaming', 'Fast'],
      },
    ],
  },
  {
    id: 'zai',
    name: 'Z AI (GLM)',
    category: 'provider',
    baseUrl: 'https://open.bigmodel.cn/api/paas/v4',
    apiStyle: 'openai',
    envKey: 'ZAI_API_KEY',
    keyless: false,
    rateLimits: 'Free GLM-Flash tier · High concurrency',
    description:
      'Direct API access to Zhipu AI GLM-4 Flash models through an OpenAI-compatible chat endpoint.',
    docsUrl: 'https://open.bigmodel.cn/dev/api',
    models: [
      {
        id: 'glm-4-flash',
        name: 'GLM-4 Flash',
        contextWindow: '128K',
        capabilities: ['Streaming', 'Fast'],
      },
      {
        id: 'glm-4-flashx',
        name: 'GLM-4 FlashX',
        contextWindow: '128K',
        capabilities: ['Streaming', 'Fast'],
      },
    ],
  },
  {
    id: 'cloudflare',
    name: 'Cloudflare Workers AI',
    category: 'inference',
    baseUrl: 'https://api.cloudflare.com/client/v4/accounts/{ACCOUNT_ID}/ai/v1',
    apiStyle: 'openai',
    envKey: 'CLOUDFLARE_API_TOKEN',
    keyless: false,
    rateLimits: '10,000 Neurons/day free tier',
    description:
      'Edge-hosted open-weight models across Cloudflare’s global network via an OpenAI-compatible API (requires CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID).',
    docsUrl: 'https://developers.cloudflare.com/workers-ai/',
    models: [
      {
        id: '@cf/meta/llama-3.3-70b-instruct-fp8-fast',
        name: 'Llama 3.3 70B FP8 Fast',
        contextWindow: '128K',
        capabilities: ['Streaming', 'Fast'],
      },
      {
        id: '@cf/qwen/qwen2.5-coder-32b-instruct',
        name: 'Qwen 2.5 Coder 32B',
        contextWindow: '32K',
        capabilities: ['Streaming', 'Code'],
      },
      {
        id: '@cf/deepseek-ai/deepseek-r1-distill-qwen-32b',
        name: 'DeepSeek R1 Distill 32B',
        contextWindow: '80K',
        capabilities: ['Streaming', 'Reasoning'],
      },
    ],
  },
  {
    id: 'openai',
    name: 'OpenAI',
    category: 'provider',
    baseUrl: 'https://api.openai.com/v1',
    apiStyle: 'openai',
    envKey: 'OPENAI_API_KEY',
    keyless: false,
    rateLimits: 'Account quota · First-party API',
    description:
      'Direct first-party OpenAI API supporting GPT-4.1, GPT-4o, and o3-mini reasoning models. Add OPENAI_API_KEY in Settings > Secrets to activate.',
    docsUrl: 'https://platform.openai.com/docs',
    models: [
      {
        id: 'gpt-4.1',
        name: 'GPT-4.1',
        contextWindow: '1M',
        capabilities: ['Streaming', 'Tools', 'Reasoning'],
      },
      {
        id: 'gpt-4.1-mini',
        name: 'GPT-4.1 Mini',
        contextWindow: '1M',
        capabilities: ['Streaming', 'Fast', 'Tools'],
      },
      {
        id: 'o3-mini',
        name: 'o3-mini',
        contextWindow: '200K',
        capabilities: ['Streaming', 'Reasoning', 'Code'],
      },
      {
        id: 'gpt-4o',
        name: 'GPT-4o',
        contextWindow: '128K',
        capabilities: ['Streaming', 'Vision', 'Tools'],
      },
      {
        id: 'gpt-4o-mini',
        name: 'GPT-4o Mini',
        contextWindow: '128K',
        capabilities: ['Streaming', 'Fast', 'Vision'],
      },
    ],
  },
  {
    id: 'xai',
    name: 'xAI Grok',
    category: 'provider',
    baseUrl: 'https://api.x.ai/v1',
    apiStyle: 'openai',
    envKey: 'XAI_API_KEY',
    keyless: false,
    rateLimits: 'Account quota · First-party API',
    description:
      'First-party xAI Grok API for fast reasoning and coding via an OpenAI-compatible endpoint. Add XAI_API_KEY in Settings > Secrets.',
    docsUrl: 'https://docs.x.ai',
    models: [
      {
        id: 'grok-3',
        name: 'Grok 3',
        contextWindow: '131K',
        capabilities: ['Streaming', 'Reasoning'],
      },
      {
        id: 'grok-3-mini',
        name: 'Grok 3 Mini',
        contextWindow: '131K',
        capabilities: ['Streaming', 'Fast', 'Reasoning'],
      },
      {
        id: 'grok-2-latest',
        name: 'Grok 2',
        contextWindow: '131K',
        capabilities: ['Streaming'],
      },
    ],
  },
  {
    id: 'perplexity',
    name: 'Perplexity Sonar',
    category: 'provider',
    baseUrl: 'https://api.perplexity.ai',
    apiStyle: 'openai',
    envKey: 'PERPLEXITY_API_KEY',
    keyless: false,
    rateLimits: 'Account quota · Live search grounding',
    description:
      'Web-grounded Sonar research models with live citations. Add PERPLEXITY_API_KEY in Settings > Secrets.',
    docsUrl: 'https://docs.perplexity.ai',
    models: [
      {
        id: 'sonar-pro',
        name: 'Sonar Pro (Web Search)',
        contextWindow: '200K',
        capabilities: ['Streaming', 'Reasoning'],
      },
      {
        id: 'sonar',
        name: 'Sonar (Fast Search)',
        contextWindow: '128K',
        capabilities: ['Streaming', 'Fast'],
      },
      {
        id: 'sonar-reasoning-pro',
        name: 'Sonar Reasoning Pro',
        contextWindow: '128K',
        capabilities: ['Streaming', 'Reasoning'],
      },
    ],
  },
  {
    id: 'sambanova',
    name: 'SambaNova Cloud',
    category: 'inference',
    baseUrl: 'https://api.sambanova.ai/v1',
    apiStyle: 'openai',
    envKey: 'SAMBANOVA_API_KEY',
    keyless: false,
    rateLimits: 'Free developer tier · High tok/s',
    description:
      'Ultra-fast RDU inference hosting Llama 3.3 70B and DeepSeek-R1 over an OpenAI-compatible API.',
    docsUrl: 'https://docs.sambanova.ai',
    models: [
      {
        id: 'Meta-Llama-3.3-70B-Instruct',
        name: 'Llama 3.3 70B (SambaNova)',
        contextWindow: '128K',
        capabilities: ['Streaming', 'Fast'],
      },
      {
        id: 'DeepSeek-R1',
        name: 'DeepSeek R1 (SambaNova)',
        contextWindow: '64K',
        capabilities: ['Streaming', 'Reasoning'],
      },
    ],
  },
  {
    id: 'together',
    name: 'Together AI',
    category: 'inference',
    baseUrl: 'https://api.together.xyz/v1',
    apiStyle: 'openai',
    envKey: 'TOGETHER_API_KEY',
    keyless: false,
    rateLimits: 'Account quota · Serverless open models',
    description:
      'Fast serverless open-weight inference across Llama, DeepSeek, and Qwen families.',
    docsUrl: 'https://docs.together.ai',
    models: [
      {
        id: 'meta-llama/Llama-3.3-70B-Instruct-Turbo',
        name: 'Llama 3.3 70B Turbo',
        contextWindow: '128K',
        capabilities: ['Streaming', 'Fast'],
      },
      {
        id: 'deepseek-ai/DeepSeek-R1',
        name: 'DeepSeek R1 (Together)',
        contextWindow: '64K',
        capabilities: ['Streaming', 'Reasoning'],
      },
    ],
  },
  {
    id: 'apinex',
    name: 'APINEX',
    category: 'inference',
    baseUrl: 'https://api.apinex.bond/v1',
    apiStyle: 'openai',
    envKey: 'APINEX_API_KEY',
    keyless: false,
    rateLimits: 'Custom OpenAI-compatible endpoint · Account quota',
    description:
      'Custom OpenAI-compatible gateway. Add APINEX_API_KEY in Settings > Secrets, then click Load Live Models in Providers to sync its available models into Chat.',
    docsUrl: 'https://api.apinex.bond/v1',
    models: [
      {
        id: 'gpt-4o-mini',
        name: 'APINEX Default (Sync live models)',
        contextWindow: 'Auto',
        capabilities: ['Streaming'],
        notes: 'Run Load Live Models in Providers after setting APINEX_API_KEY to fetch the exact model IDs served by your account.',
      },
    ],
  },
];

let liveCatalog: CatalogProviderDef[] = BASE_CATALOG.map((p) => ({
  ...p,
  models: [...p.models],
}));

let lastSyncedAt: number | null = null;
let lastSyncSource = 'curated';

export function getCatalogWithAvailability(): {
  providers: ProviderInfo[];
  lastSyncedAt: number | null;
  source: string;
  repoUrl: string;
} {
  const providers: ProviderInfo[] = liveCatalog.map((def) => {
    const hasEnv =
      def.id === 'cloudflare'
        ? Boolean(process.env.CLOUDFLARE_API_TOKEN?.trim() && process.env.CLOUDFLARE_ACCOUNT_ID?.trim())
        : def.envKey
          ? Boolean(process.env[def.envKey]?.trim())
          : false;
    let source: ProviderInfo['source'] = 'unconfigured';
    let available = false;

    if (def.id === 'gemini') {
      available = hasEnv;
      source = hasEnv ? 'built-in' : 'unconfigured';
    } else if (def.keyless) {
      available = true;
      source = 'keyless';
    } else if (hasEnv) {
      available = true;
      source = 'env';
    }

    return {
      ...def,
      available,
      source,
    };
  });

  // Sort ready providers first while preserving natural curated order inside groups
  providers.sort((a, b) => {
    const rank = (p: ProviderInfo) => {
      if (p.id === 'gemini' && p.available) return 0;
      if (p.source === 'keyless') return 1;
      if (p.source === 'env') return 2;
      return 3;
    };
    return rank(a) - rank(b);
  });

  return {
    providers,
    lastSyncedAt,
    source: lastSyncSource,
    repoUrl: 'https://github.com/mnfst/awesome-free-llm-apis',
  };
}

export function findProviderDef(providerId: string): CatalogProviderDef | undefined {
  return liveCatalog.find((p) => p.id === providerId);
}

export function registerLiveModels(providerId: string, models: ModelEntry[]) {
  if (!models.length) return;
  liveCatalog = liveCatalog.map((def) =>
    def.id === providerId ? { ...def, models: models.slice(0, 40) } : def,
  );
}

const UPSTREAM_DATA_URL =
  'https://raw.githubusercontent.com/mnfst/awesome-free-llm-apis/main/data.json';

interface UpstreamProvider {
  name?: string;
  url?: string;
  base_url?: string;
  docs_url?: string;
  rate_limit?: string;
  models?: Array<string | { id?: string; name?: string; context?: string }>;
}

/**
 * Pulls live catalog metadata from the hardcoded official GitHub raw URL.
 * Merges newly discovered model IDs into matching allowlisted providers without
 * accepting arbitrary redirect base URLs from untrusted sources.
 */
export async function syncCatalogFromRepo(): Promise<{
  ok: boolean;
  providerCount: number;
  addedModels: number;
  syncedAt: number | null;
  message: string;
}> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7000);

  try {
    const res = await fetch(UPSTREAM_DATA_URL, {
      signal: controller.signal,
      headers: { Accept: 'application/json', 'User-Agent': 'prism-free-llm-workspace' },
    });

    if (!res.ok) {
      return {
        ok: false,
        providerCount: liveCatalog.length,
        addedModels: 0,
        syncedAt: lastSyncedAt,
        message: `GitHub returned HTTP ${res.status}. Using curated catalog snapshot.`,
      };
    }

    const data = (await res.json()) as unknown;
    const rawList: UpstreamProvider[] = Array.isArray(data)
      ? data
      : data && typeof data === 'object'
        ? ([
            ...((data as { providers?: UpstreamProvider[] }).providers ?? []),
            ...((data as { inference_providers?: UpstreamProvider[] }).inference_providers ?? []),
          ])
        : [];

    let addedModels = 0;

    if (rawList.length > 0) {
      const updated = liveCatalog.map((def) => {
        const match = rawList.find((item) => {
          const itemName = (item.name ?? '').toLowerCase();
          return itemName && (itemName.includes(def.id) || def.name.toLowerCase().includes(itemName));
        });
        if (!match || !Array.isArray(match.models)) return def;

        const existingIds = new Set(def.models.map((m) => m.id.toLowerCase()));
        const nextModels = [...def.models];

        for (const m of match.models.slice(0, 8)) {
          const modelId = typeof m === 'string' ? m.trim() : (m.id ?? '').trim();
          if (!modelId || existingIds.has(modelId.toLowerCase())) continue;
          existingIds.add(modelId.toLowerCase());
          nextModels.push({
            id: modelId,
            name: typeof m === 'string' ? modelId : m.name || modelId,
            contextWindow: typeof m === 'string' ? 'Unknown' : m.context || 'Unknown',
            capabilities: def.keyless ? ['Streaming', 'Keyless'] : ['Streaming'],
          });
          addedModels++;
        }

        return {
          ...def,
          rateLimits: match.rate_limit ? String(match.rate_limit).slice(0, 80) : def.rateLimits,
          models: nextModels,
        };
      });

      liveCatalog = updated;
    }

    lastSyncedAt = Date.now();
    lastSyncSource = 'github-synced';

    return {
      ok: true,
      providerCount: liveCatalog.length,
      addedModels,
      syncedAt: lastSyncedAt,
      message:
        addedModels > 0
          ? `Synced with mnfst/awesome-free-llm-apis (+${addedModels} models).`
          : 'Catalog is up to date with mnfst/awesome-free-llm-apis.',
    };
  } catch {
    return {
      ok: false,
      providerCount: liveCatalog.length,
      addedModels: 0,
      syncedAt: lastSyncedAt,
      message: 'Could not reach GitHub right now. Using built-in curated catalog.',
    };
  } finally {
    clearTimeout(timeout);
  }
}
