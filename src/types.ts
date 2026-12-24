export type ProviderCategory = 'provider' | 'inference';

export type ProviderAvailability = 'built-in' | 'keyless' | 'env' | 'unconfigured';

export type ProviderApiStyle = 'gemini' | 'openai';

export interface ModelEntry {
  id: string;
  name: string;
  contextWindow: string;
  capabilities: string[];
  notes?: string;
}

export interface ProviderInfo {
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
  available: boolean;
  source: ProviderAvailability;
  models: ModelEntry[];
}

export interface ProviderProbeResult {
  providerId: string;
  reachable: boolean;
  status: 'online' | 'error' | 'unconfigured';
  latencyMs: number | null;
  httpStatus?: number;
  message: string;
  checkedAt: number;
}

export interface TraceStep {
  id: string;
  label: string;
  detail?: string;
  status: 'running' | 'done' | 'error';
  durationMs?: number;
  kind?: 'route' | 'thought' | 'request' | 'stream' | 'error';
}

export interface ImageAttachment {
  name: string;
  mimeType: string;
  data: string; // base64 without data URL prefix
  previewUrl: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: number;
  providerId?: string;
  providerName?: string;
  modelId?: string;
  modelName?: string;
  durationMs?: number;
  estimatedTokens?: number;
  traces?: TraceStep[];
  thoughtText?: string;
  mediaItems?: ChatMediaItem[];
  suggestedConnectorIds?: string[];
  suggestedCustomConnector?: string;
  error?: string;
  retryWithGemini?: boolean;
  attachment?: {
    name: string;
    mimeType: string;
    previewUrl: string;
  };
}

export interface Conversation {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  mode: ChatMode;
  providerId: string;
  modelId: string;
  messages: ChatMessage[];
}

export interface WorkspaceArtifact {
  id: string;
  name: string;
  folder: 'snippets' | 'notes';
  language: string;
  content: string;
  createdAt: number;
  conversationId?: string;
}

export type ChatMode = 'agent' | 'chat';

export type RouterTask = 'assistant' | 'fusion' | 'coding' | 'research' | 'quick';

export type AppView = 'chat' | 'desktop' | 'github' | 'memory' | 'gmail' | 'toolkit' | 'control' | 'compare' | 'router' | 'providers' | 'admin';

export interface ProviderUsageMetrics {
  providerId: string;
  providerName: string;
  available: boolean;
  source: ProviderAvailability;
  requests: number;
  successes: number;
  failures: number;
  rateLimits429: number;
  estimatedTokens: number;
  avgLatencyMs: number | null;
  lastUsedAt: number | null;
  lastError: string | null;
  cooldownUntil: number | null;
}

export interface RouterTaskPlan {
  task: RouterTask;
  label: string;
  description: string;
  chain: Array<{
    providerId: string;
    providerName: string;
    modelId: string;
    modelName: string;
    available: boolean;
    inCooldown: boolean;
  }>;
}

export interface RouterStatusResponse {
  plans: RouterTaskPlan[];
  metrics: ProviderUsageMetrics[];
  totals: {
    requests: number;
    failovers: number;
    rateLimits429: number;
    estimatedTokens: number;
  };
}

export interface ComparePaneState {
  providerId: string;
  modelId: string;
  content: string;
  thoughtText: string;
  traces: TraceStep[];
  streaming: boolean;
  durationMs?: number;
  estimatedTokens?: number;
  error?: string;
}

export interface CompareRecord {
  id: string;
  prompt: string;
  createdAt: number;
  winner?: 'left' | 'right' | 'tie';
  left: ComparePaneState;
  right: ComparePaneState;
}

export interface AgentTemplateInfo {
  id: string;
  name: string;
  category: string;
  description: string;
  routerTask: RouterTask;
  systemPrompt: string;
}

export interface CustomSkill {
  id: string;
  name: string;
  category: string;
  description: string;
  instructions: string;
  sourceUrl?: string;
  sourceLicense?: string;
  enabled: boolean;
  createdAt: number;
}

export interface ToolSpecInfo {
  toolId: string;
  functionName: string;
  description: string;
}

export interface ActivePersona {
  id: string;
  name: string;
  systemPrompt: string;
  routerTask?: RouterTask;
}

export interface PaperPosition {
  symbol: string;
  quantity: number;
  avgCost: number;
}

export interface PaperOrder {
  id: string;
  symbol: string;
  side: 'buy' | 'sell';
  quantity: number;
  price: number;
  status: 'filled' | 'rejected';
  reason: string;
  createdAt: number;
}

export interface PaperAccount {
  cash: number;
  realizedPnl: number;
  emergencyStop: boolean;
  positions: PaperPosition[];
  orders: PaperOrder[];
}

export type ConnectorCategory =
  | 'Social & Video'
  | 'Cloud & Dev'
  | 'Automation & Storage'
  | 'AI Media APIs'
  | 'Custom';

export interface ConnectorInfo {
  id: string;
  name: string;
  category: Exclude<ConnectorCategory, 'Custom'>;
  description: string;
  docsUrl: string;
  envKeys: string[];
  capabilities: string[];
  mcpRef?: string;
  configured: boolean;
  missingEnvKeys: string[];
}

export interface CustomConnector {
  id: string;
  name: string;
  category: ConnectorCategory;
  description: string;
  docsUrl?: string;
  envKeys: string[];
  capabilities: string[];
  enabled: boolean;
  createdAt: number;
}

export interface ActiveConnectorPayload {
  id: string;
  name: string;
  category: string;
  description: string;
  capabilities: string[];
  envKeys: string[];
  configured: boolean;
  docsUrl?: string;
}

export interface ChatMediaItem {
  id: string;
  kind: 'video' | 'image';
  title: string;
  url: string;
  previewUrl: string;
  downloadUrl: string;
  durationSec?: number;
  width?: number;
  height?: number;
  author?: string;
}

export interface ConnectorVerifyResult {
  id: string;
  reachable: boolean;
  status: 'verified' | 'error' | 'unconfigured' | 'configured';
  httpStatus?: number;
  latencyMs: number | null;
  message: string;
  checkedAt: number;
}
