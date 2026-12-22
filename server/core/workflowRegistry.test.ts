import test from 'node:test';
import assert from 'node:assert/strict';
import { getWorkflowTemplate, listWorkflowTemplates } from './workflowRegistry.ts';
test('workflow templates are searchable and explicitly non-executable', () => {
  const result = listWorkflowTemplates('security');
  assert.equal(result.total, 2);
  assert.ok(result.templates.every(item => item.executable === false));
});
test('high-risk workflows require approval', () => {
  const item = getWorkflowTemplate('security-posture');
  assert.equal(item?.risk, 'high');
  assert.equal(item?.requiresApproval, true);
});
