import type { Request } from 'express';
import { Attendance } from '../models/Attendance';
import { Membership } from '../models/Membership';
import { RefreshSession } from '../models/RefreshSession';
import { User, type IUser } from '../models/User';
import { ApiError } from '../utils/ApiError';
import { asyncHandler } from '../utils/asyncHandler';
import { audit } from '../utils/audit';
import { toCsv } from '../utils/csv';
import { mail } from '../utils/mailer';
import { escapeRegex, pageMeta, pageParams } from '../utils/pagination';
import { isStaff, userScope } from '../utils/scope';
import { randomToken, sha256 } from '../utils/tokens';
import type { UserListQuery } from '../validators';

type Filter = Record<string, unknown>;

/** Map of memberId -> their current (valid today) membership summary. */
async function activeMembershipMap(memberIds: unknown[]) {
  const now = new Date();
  const rows = await Membership.find({
    member: { $in: memberIds },
    status: 'active',
    startDate: { $lte: now },
    endDate: { $gte: now },
  }).sort({ endDate: -1 });

  const map = new Map<string, { planName: string; startDate: Date; endDate: Date; daysLeft: number }>();
  for (const m of rows) {
    const key = String(m.member);
    if (!map.has(key)) {
      map.set(key, {
        planName: m.planName,
        startDate: m.startDate,
        endDate: m.endDate,
        daysLeft: Math.max(0, Math.ceil((m.endDate.getTime() - now.getTime()) / 86_400_000)),
      });
    }
  }
  return map;
}

function assertCanManage(req: Request, target: { role: IUser['role'] }) {
  const actor = req.user!;
  if (actor.role === 'admin') return;
  if (actor.role === 'manager' && target.role !== 'admin') return;
  throw new ApiError(403, 'You do not have permission to modify this user', 'FORBIDDEN');
}

async function assertTrainer(id: string | null | undefined) {
  if (!id) return;
  const trainer = await User.exists({ _id: id, role: 'trainer', status: 'active' });
  if (!trainer) throw new ApiError(400, 'Assigned trainer must be an active trainer', 'INVALID_TRAINER');
}

export const listUsers = asyncHandler(async (req, res) => {
  const q = req.query as unknown as UserListQuery;
  const { page, limit, skip } = pageParams(q);

  const and: Filter[] = [userScope(req)];
  if (q.role) and.push({ role: q.role });
  if (q.status) and.push({ status: q.status });
  if (q.assignedTrainer) and.push({ assignedTrainer: q.assignedTrainer });
  if (q.search) {
    const rx = new RegExp(escapeRegex(q.search), 'i');
    and.push({ $or: [{ name: rx }, { email: rx }, { phone: rx }, { memberCode: rx }] });
  }
  const filter = { $and: and };

  const [users, total] = await Promise.all([
    User.find(filter)
      .sort({ [q.sort]: q.order === 'asc' ? 1 : -1 })
      .skip(skip)
      .limit(limit)
      .populate('assignedTrainer', 'name'),
    User.countDocuments(filter),
  ]);

  const memberIds = users.filter((u) => u.role === 'member').map((u) => u._id);
  const map = memberIds.length ? await activeMembershipMap(memberIds) : new Map();

  res.json({
    success: true,
    data: users.map((u) => ({ ...u.toJSON(), activeMembership: map.get(u.id) ?? null })),
    meta: pageMeta(page, limit, total),
  });
});

export const getUser = asyncHandler(async (req, res) => {
  const user = await User.findOne({ $and: [{ _id: req.params.id }, userScope(req)] }).populate('assignedTrainer', 'name email phone');
  if (!user) throw new ApiError(404, 'User not found');

  const extra: Record<string, unknown> = {};
  if (user.role === 'member') {
    const [map, memberships, attendance, totalVisits] = await Promise.all([
      activeMembershipMap([user._id]),
      Membership.find({ member: user._id }).sort({ createdAt: -1 }).limit(5),
      Attendance.find({ member: user._id }).sort({ checkIn: -1 }).limit(10),
      Attendance.countDocuments({ member: user._id }),
    ]);
    Object.assign(extra, { activeMembership: map.get(user.id) ?? null, memberships, attendance, totalVisits });
  }
  res.json({ success: true, data: { ...user.toJSON(), ...extra } });
});

export const createUser = asyncHandler(async (req, res) => {
  const actor = req.user!;
  const body = req.body as Partial<IUser> & { email: string; name: string; assignedTrainer?: string | null };
  const role = body.role ?? 'member';

  if (actor.role === 'manager' && role !== 'member' && role !== 'trainer') {
    throw new ApiError(403, 'Managers can only create members and trainers', 'FORBIDDEN');
  }
  if (await User.exists({ email: body.email })) throw new ApiError(409, 'A user with this email already exists', 'EMAIL_TAKEN');
  await assertTrainer(body.assignedTrainer);

  // Invite flow: nobody ever needs to know or share a password. The person sets their own via emailed link.
  const inviteToken = randomToken();
  const user = await User.create({
    ...body,
    role,
    password: `${randomToken(12)}Aa1`,
    emailVerified: true,
    passwordResetToken: sha256(inviteToken),
    passwordResetExpires: new Date(Date.now() + 3 * 86_400_000),
  });
  void mail.invite(user, inviteToken);
  audit(req, 'user.create', 'User', user.id, { role });
  res.status(201).json({ success: true, message: 'User created. An invitation email was sent.', data: user });
});

export const updateUser = asyncHandler(async (req, res) => {
  const actor = req.user!;
  const target = await User.findById(req.params.id);
  if (!target) throw new ApiError(404, 'User not found');
  assertCanManage(req, target);

  const body = req.body as Partial<IUser> & { assignedTrainer?: string | null };
  const isSelf = target.id === actor.id;

  if (body.role !== undefined && body.role !== target.role) {
    if (actor.role !== 'admin') throw new ApiError(403, 'Only admins can change roles', 'FORBIDDEN');
    if (isSelf) throw new ApiError(400, 'You cannot change your own role', 'SELF_ROLE_CHANGE');
  }
  if (isSelf && body.status === 'suspended') throw new ApiError(400, 'You cannot suspend yourself', 'SELF_SUSPEND');
  if (body.assignedTrainer !== undefined) await assertTrainer(body.assignedTrainer);

  const changes = { ...body };
  Object.assign(target, changes);
  await target.save();

  if (body.status === 'suspended') await RefreshSession.updateMany({ user: target._id, revokedAt: { $exists: false } }, { revokedAt: new Date() });
  audit(req, 'user.update', 'User', target.id, { fields: Object.keys(changes) });
  res.json({ success: true, message: 'User updated', data: target });
});

export const deleteUser = asyncHandler(async (req, res) => {
  const target = await User.findById(req.params.id);
  if (!target) throw new ApiError(404, 'User not found');
  if (target.id === req.user!.id) throw new ApiError(400, 'You cannot delete your own account', 'SELF_DELETE');

  await Promise.all([
    Membership.deleteMany({ member: target._id }),
    Attendance.deleteMany({ member: target._id }),
    RefreshSession.deleteMany({ user: target._id }),
    User.updateMany({ assignedTrainer: target._id }, { assignedTrainer: null }),
  ]);
  await target.deleteOne();
  audit(req, 'user.delete', 'User', target.id, { email: target.email, role: target.role });
  res.json({ success: true, message: 'User deleted' });
});

export const exportMembersCsv = asyncHandler(async (req, res) => {
  if (!isStaff(req.user!.role)) throw new ApiError(403, 'Forbidden', 'FORBIDDEN');
  const members = await User.find({ role: 'member' }).sort({ createdAt: -1 }).populate('assignedTrainer', 'name');
  const map = await activeMembershipMap(members.map((m) => m._id));

  const headers = ['memberCode', 'name', 'email', 'phone', 'status', 'trainer', 'plan', 'expiresOn', 'joinedOn'];
  const rows = members.map((m) => {
    const am = map.get(m.id);
    const trainer = m.assignedTrainer as unknown as { name?: string } | null;
    return {
      memberCode: m.memberCode,
      name: m.name,
      email: m.email,
      phone: m.phone ?? '',
      status: m.status,
      trainer: trainer?.name ?? '',
      plan: am?.planName ?? '',
      expiresOn: am ? am.endDate.toISOString().slice(0, 10) : '',
      joinedOn: m.createdAt.toISOString().slice(0, 10),
    };
  });

  audit(req, 'user.export', 'User', undefined, { count: rows.length });
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="members-${new Date().toISOString().slice(0, 10)}.csv"`);
  res.send(toCsv(rows, headers));
});
