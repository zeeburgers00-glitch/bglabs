import test from 'node:test';
import assert from 'node:assert/strict';
import { listAgentProfiles, getAgentProfile, validateAgentManifest } from './agentFactory.ts';
test('catalog exposes 900 reusable profiles without starting agents', () => {
  const result = listAgentProfiles({ limit: 1 });
  assert.equal(result.catalogTotal, 900);
  assert.equal(result.agents.length, 1);
});
test('catalog filters by category and query', () => {
  const result = listAgentProfiles({ category: 'security', query: 'defensive', limit: 50 });
  assert.equal(result.total, 30);
  assert.ok(result.agents.every(agent => agent.category === 'security'));
});
test('profile lookup returns a profile', () => {
  assert.equal(getAgentProfile('research-01')?.category, 'research');
  assert.equal(getAgentProfile('missing'), undefined);
});
test('manifest validation rejects excessive steps and missing tool declarations', () => {
  assert.throws(() => validateAgentManifest({ id:'agent-one', name:'Agent', capabilities:[], allowedTools:[], maxSteps:99, risk:'low' }));
});
