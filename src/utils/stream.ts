import type { ActiveConnectorPayload, ChatMediaItem, ChatMode, RouterTask, TraceStep } from '../types.ts';

interface StreamCallbacks {
  onTrace: (step: TraceStep) => void;
  onThought: (text: string) => void;
  onDelta: (text: string) => void;
  onMedia?: (items: ChatMediaItem[]) => void;
  onDone: (meta: { durationMs: number; estimatedTokens: number; providerId: string; modelId: string }) => void;
  onError: (err: { message: string; retryWithGemini: boolean }) => void;
}

export async function streamChatRequest(
  params: {
    providerId: string;
    modelId: string;
    mode: ChatMode;
    task?: RouterTask;
    systemPrompt?: string;
    activeConnectors?: ActiveConnectorPayload[];
    messages: Array<{ role: 'user' | 'assistant'; content: string }>;
    attachment?: { mimeType: string; data: string } | null;
    signal?: AbortSignal;
  },
  callbacks: StreamCallbacks,
) {
  const response = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      providerId: params.providerId,
      modelId: params.modelId,
      mode: params.mode,
      task: params.task ?? 'assistant',
      systemPrompt: params.systemPrompt,
      activeConnectors: params.activeConnectors ?? [],
      messages: params.messages,
      attachment: params.attachment ?? null,
    }),
    signal: params.signal,
  });

  if (!response.ok || !response.body) {
    let message = `Server returned HTTP ${response.status}`;
    try {
      const data = (await response.json()) as { error?: string };
      if (data.error) message = data.error;
    } catch {
      // ignore
    }
    callbacks.onError({ message, retryWithGemini: params.providerId !== 'gemini' });
    return;
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const blocks = buffer.split(/\n\n/);
    buffer = blocks.pop() ?? '';

    for (const block of blocks) {
      let eventName = 'message';
      let dataLine = '';

      for (const line of block.split(/\r?\n/)) {
        if (line.startsWith('event:')) {
          eventName = line.slice(6).trim();
        } else if (line.startsWith('data:')) {
          dataLine += line.slice(5).trim();
        }
      }

      if (!dataLine) continue;

      try {
        const payload = JSON.parse(dataLine) as Record<string, unknown>;
        if (eventName === 'trace') {
          callbacks.onTrace(payload as unknown as TraceStep);
        } else if (eventName === 'thought') {
          if (typeof payload.text === 'string') callbacks.onThought(payload.text);
        } else if (eventName === 'delta') {
          if (typeof payload.text === 'string') callbacks.onDelta(payload.text);
        } else if (eventName === 'media') {
          if (Array.isArray(payload.items)) {
            callbacks.onMedia?.(payload.items as ChatMediaItem[]);
          }
        } else if (eventName === 'done') {
          callbacks.onDone({
            durationMs: Number(payload.durationMs ?? 0),
            estimatedTokens: Number(payload.estimatedTokens ?? 0),
            providerId: String(payload.providerId ?? params.providerId),
            modelId: String(payload.modelId ?? params.modelId),
          });
        } else if (eventName === 'error') {
          callbacks.onError({
            message: String(payload.message ?? 'Streaming error occurred.'),
            retryWithGemini: Boolean(payload.retryWithGemini),
          });
        }
      } catch {
        // Ignore malformed SSE chunks
      }
    }
  }
}
