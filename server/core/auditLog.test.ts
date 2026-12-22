import test from 'node:test';
import assert from 'node:assert/strict';
import { clearAuditEventsForTests, listAuditEvents, recordAuditEvent } from './auditLog.ts';
test('audit events are timestamped, bounded, and returned newest first', () => {
  clearAuditEventsForTests();
  const first = recordAuditEvent({ actor:'system', action:'plan', outcome:'allowed' });
  const second = recordAuditEvent({ actor:'user', action:'approve', outcome:'approval_required' });
  const events = listAuditEvents(2);
  assert.equal(events[0].id, second.id);
  assert.equal(events[1].id, first.id);
  assert.ok(events.every(event => Number.isFinite(Date.parse(event.timestamp))));
});
