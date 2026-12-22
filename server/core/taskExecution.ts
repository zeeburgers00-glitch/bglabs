import { randomUUID } from 'node:crypto';

export type ExecutionStatus = 'queued' | 'running' | 'succeeded' | 'failed' | 'cancelled' | 'timed_out';

export interface ExecutionRecord<T = unknown> {
  id: string;
  status: ExecutionStatus;
  createdAt: string;
  startedAt?: string;
  finishedAt?: string;
  result?: T;
  error?: string;
}

export interface ExecutionContext {
  signal: AbortSignal;
  executionId: string;
}

export type ExecutionHandler<T> = (context: ExecutionContext) => Promise<T>;

export class TaskExecutionEngine {
  private readonly records = new Map<string, ExecutionRecord>();
  private readonly controllers = new Map<string, AbortController>();

  constructor(private readonly maxRecords = 200) {
    if (!Number.isInteger(maxRecords) || maxRecords < 1 || maxRecords > 10_000) {
      throw new Error('maxRecords must be an integer between 1 and 10,000.');
    }
  }

  get(id: string): ExecutionRecord | undefined {
    const record = this.records.get(id);
    return record ? { ...record } : undefined;
  }

  list(): ExecutionRecord[] {
    return [...this.records.values()].map((record) => ({ ...record }));
  }

  async execute<T>(handler: ExecutionHandler<T>, timeoutMs = 30_000): Promise<ExecutionRecord<T>> {
    if (typeof handler !== 'function') throw new Error('A trusted execution handler is required.');
    if (!Number.isInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 300_000) {
      throw new Error('timeoutMs must be between 1 and 300,000.');
    }

    this.pruneFinishedRecords();
    if (this.records.size >= this.maxRecords) throw new Error('Execution capacity reached.');

    const id = `exec-${randomUUID()}`;
    const controller = new AbortController();
    const record: ExecutionRecord<T> = {
      id,
      status: 'running',
      createdAt: new Date().toISOString(),
      startedAt: new Date().toISOString(),
    };
    this.records.set(id, record);
    this.controllers.set(id, controller);

    let timeout: ReturnType<typeof setTimeout> | undefined;
    try {
      const timeoutPromise = new Promise<never>((_, reject) => {
        timeout = setTimeout(() => {
          controller.abort(new Error('Execution timed out.'));
          reject(new Error('Execution timed out.'));
        }, timeoutMs);
      });
      const result = await Promise.race([
        handler({ signal: controller.signal, executionId: id }),
        timeoutPromise,
      ]);
      if (controller.signal.aborted) {
        record.status = 'cancelled';
      } else {
        record.status = 'succeeded';
        record.result = result;
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Execution failed.';
      record.error = message.slice(0, 1_000);
      record.status = controller.signal.aborted
        ? (message === 'Execution timed out.' ? 'timed_out' : 'cancelled')
        : 'failed';
    } finally {
      if (timeout) clearTimeout(timeout);
      record.finishedAt = new Date().toISOString();
      this.controllers.delete(id);
    }
    return { ...record };
  }

  cancel(id: string): boolean {
    const record = this.records.get(id);
    const controller = this.controllers.get(id);
    if (!record || record.status !== 'running' || !controller) return false;
    controller.abort(new Error('Execution cancelled by user.'));
    record.status = 'cancelled';
    record.finishedAt = new Date().toISOString();
    return true;
  }

  private pruneFinishedRecords(): void {
    for (const [id, record] of this.records) {
      if (this.records.size < this.maxRecords) break;
      if (record.status !== 'running') this.records.delete(id);
    }
  }
}
