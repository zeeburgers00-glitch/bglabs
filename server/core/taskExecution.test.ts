import test from 'node:test';
import assert from 'node:assert/strict';
import { TaskExecutionEngine } from './taskExecution.ts';

test('runs a trusted handler and records its result', async () => {
  const engine = new TaskExecutionEngine();
  const record = await engine.execute(async () => 'completed');
  assert.equal(record.status, 'succeeded');
  assert.equal(record.result, 'completed');
  assert.ok(record.startedAt);
  assert.ok(record.finishedAt);
});

test('records handler failures without throwing away task history', async () => {
  const engine = new TaskExecutionEngine();
  const record = await engine.execute(async () => { throw new Error('provider unavailable'); });
  assert.equal(record.status, 'failed');
  assert.equal(record.error, 'provider unavailable');
});

test('cancels a running handler through AbortSignal', async () => {
  const engine = new TaskExecutionEngine();
  let executionId = '';
  const pending = engine.execute(({ signal, executionId: id }) => new Promise<string>((_resolve, reject) => {
    executionId = id;
    signal.addEventListener('abort', () => reject(signal.reason), { once: true });
  }));
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(engine.cancel(executionId), true);
  const record = await pending;
  assert.equal(record.status, 'cancelled');
  assert.equal(engine.cancel(executionId), false);
});

test('times out a handler and aborts its signal', async () => {
  const engine = new TaskExecutionEngine();
  const record = await engine.execute(({ signal }) => new Promise<string>((_resolve, reject) => {
    signal.addEventListener('abort', () => reject(new Error('Execution timed out.')), { once: true });
  }), 5);
  assert.equal(record.status, 'timed_out');
});

test('validates timeout and capacity limits', async () => {
  const engine = new TaskExecutionEngine(1);
  await assert.rejects(() => engine.execute(async () => 'x', 0), /timeoutMs/);
  const record = await engine.execute(async () => 'x');
  assert.equal(record.status, 'succeeded');
});
