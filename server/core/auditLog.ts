import { randomUUID } from 'node:crypto';
export type AuditOutcome = 'allowed' | 'approval_required' | 'denied' | 'started' | 'succeeded' | 'failed' | 'cancelled';
export interface AuditEvent {
  id: string;
  timestamp: string;
  actor: string;
  action: string;
  resource?: string;
  outcome: AuditOutcome;
  details?: Record<string, string | number | boolean>;
}
const events: AuditEvent[] = [];
const MAX_EVENTS = 1_000;
export function recordAuditEvent(event: Omit<AuditEvent, 'id' | 'timestamp'>): AuditEvent {
  const safeDetails = event.details ? Object.fromEntries(Object.entries(event.details).slice(0, 20)) : undefined;
  const item: AuditEvent = {
    id: `audit-${randomUUID()}`,
    timestamp: new Date().toISOString(),
    actor: event.actor.slice(0, 80),
    action: event.action.slice(0, 160),
    resource: event.resource?.slice(0, 160),
    outcome: event.outcome,
    details: safeDetails,
  };
  events.push(item);
  if (events.length > MAX_EVENTS) events.splice(0, events.length - MAX_EVENTS);
  return { ...item };
}
export function listAuditEvents(limit = 100): AuditEvent[] {
  const bounded = Math.max(1, Math.min(200, Math.floor(limit)));
  return events.slice(-bounded).reverse().map(item => ({ ...item, details: item.details ? { ...item.details } : undefined }));
}
export function clearAuditEventsForTests(): void { events.length = 0; }
