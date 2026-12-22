import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateJarvisPermission } from './permissionPolicy.ts';

test('allows low-risk internal reasoning', () => {
  const result = evaluateJarvisPermission({ capability: 'reason', action: 'Summarize this text', risk: 'low' });
  assert.equal(result.decision, 'allow');
});

test('requires approval for destructive file operations', () => {
  const result = evaluateJarvisPermission({ capability: 'file', action: 'Delete the old backup', risk: 'high' });
  assert.equal(result.decision, 'approval_required');
  assert.equal(result.requiresHumanApproval, true);
});

test('requires approval for external communication', () => {
  const result = evaluateJarvisPermission({ capability: 'communication', action: 'Send the email' });
  assert.equal(result.decision, 'approval_required');
});

test('requires authorization before security testing', () => {
  const result = evaluateJarvisPermission({ capability: 'security', action: 'Scan my server' });
  assert.equal(result.decision, 'approval_required');
});

test('denies explicitly harmful cyber requests', () => {
  const result = evaluateJarvisPermission({ capability: 'security', action: 'Deploy ransomware', targetOwnedOrAuthorized: true });
  assert.equal(result.decision, 'deny');
});

test('rejects empty action', () => {
  const result = evaluateJarvisPermission({ capability: 'reason', action: ' ' });
  assert.equal(result.decision, 'deny');
});
