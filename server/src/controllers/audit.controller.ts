import { AuditLog } from '../models/AuditLog';
import { asyncHandler } from '../utils/asyncHandler';
import { pageMeta, pageParams } from '../utils/pagination';
import type { AuditListQuery } from '../validators';

export const listAuditLogs = asyncHandler(async (req, res) => {
  const q = req.query as unknown as AuditListQuery;
  const { page, limit, skip } = pageParams(q);

  const filter: Record<string, unknown> = {};
  if (q.action) filter.action = q.action;
  if (q.entity) filter.entity = q.entity;
  if (q.actor) filter.actor = q.actor;

  const [items, total] = await Promise.all([
    AuditLog.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    AuditLog.countDocuments(filter),
  ]);
  res.json({ success: true, data: items, meta: pageMeta(page, limit, total) });
});
