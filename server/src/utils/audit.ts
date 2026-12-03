import type { Request } from 'express';
import { AuditLog } from '../models/AuditLog';

/** Fire-and-forget audit trail entry. Never blocks or fails the request. */
export function audit(
  req: Request,
  action: string,
  entity: string,
  entityId?: unknown,
  meta?: Record<string, unknown>,
  actor?: { id: string; label: string },
): void {
  const who = actor ?? (req.user ? { id: req.user.id, label: `${req.user.name} <${req.user.email}>` } : undefined);
  AuditLog.create({
    actor: who?.id,
    actorLabel: who?.label,
    action,
    entity,
    entityId: entityId ? String(entityId) : undefined,
    meta,
    ip: req.ip,
    userAgent: req.get('user-agent')?.slice(0, 255),
  }).catch((err) => console.error('Audit log failed:', err));
}
