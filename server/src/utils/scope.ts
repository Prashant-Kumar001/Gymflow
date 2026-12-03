import type { Request } from 'express';
import { User } from '../models/User';

type Filter = Record<string, unknown>;

/**
 * Row-level access control.
 * Returns a Mongo filter restricting which MEMBER ids the caller may see in a collection
 * keyed by `member` (memberships, attendance):
 *   admin/manager -> everyone, trainer -> only assigned members, member -> only themselves.
 */
export async function memberScope(req: Request): Promise<Filter> {
  const { role, id } = req.user!;
  if (role === 'admin' || role === 'manager') return {};
  if (role === 'trainer') {
    const ids = await User.find({ role: 'member', assignedTrainer: id }).distinct('_id');
    return { member: { $in: ids } };
  }
  return { member: id };
}

/** Same idea for the users collection itself. */
export function userScope(req: Request): Filter {
  const { role, id } = req.user!;
  if (role === 'admin') return {};
  if (role === 'manager') return { role: { $ne: 'admin' } };
  if (role === 'trainer') return { role: 'member', assignedTrainer: id };
  return { _id: id };
}

export const isStaff = (role: string): boolean => role === 'admin' || role === 'manager';
