import test from 'node:test';
import assert from 'node:assert/strict';
import { createJarvisPlan } from './taskPlanner.ts';

test('creates a bounded research plan', () => {
  const plan = createJarvisPlan('Research the latest open source agent frameworks');
  assert.equal(plan.status, 'planned');
  assert.equal(plan.steps.length, 3);
  assert.equal(plan.steps[0]?.capability, 'research');
  assert.equal(plan.policy.externalActionsRequireApproval, true);
});

test('marks destructive actions for approval', () => {
  const plan = createJarvisPlan('Delete all temporary files');
  assert.equal(plan.status, 'awaiting_approval');
  assert.ok(plan.steps.some((step) => step.requiresApproval));
});

test('marks communication actions for approval', () => {
  const plan = createJarvisPlan('Send an email to the customer');
  assert.equal(plan.status, 'awaiting_approval');
});

test('rejects empty and oversized goals', () => {
  assert.throws(() => createJarvisPlan(' '), /goal is required/);
  assert.throws(() => createJarvisPlan('x'.repeat(2_001)), /2,000 characters/);
  assert.throws(() => createJarvisPlan(null), /must be a string/);
});
