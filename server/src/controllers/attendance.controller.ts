import type { Request } from 'express';
import { Attendance } from '../models/Attendance';
import { Membership } from '../models/Membership';
import { User } from '../models/User';
import { ApiError } from '../utils/ApiError';
import { asyncHandler } from '../utils/asyncHandler';
import { audit } from '../utils/audit';
import { dayKey } from '../utils/dates';
import { pageMeta, pageParams } from '../utils/pagination';
import { memberScope } from '../utils/scope';
import type { AttendanceListQuery } from '../validators';

type Filter = Record<string, unknown>;

/** Members act on themselves; staff identify a member by id or by the code on their card. */
async function resolveMember(req: Request) {
  const actor = req.user!;
  if (actor.role === 'member') {
    const self = await User.findById(actor.id);
    if (!self) throw new ApiError(404, 'Member not found');
    return self;
  }

  const { memberId, memberCode } = req.body as { memberId?: string; memberCode?: string };
  if (!memberId && !memberCode) throw new ApiError(400, 'Provide a member id or member code', 'MEMBER_REQUIRED');

  const filter: Filter = { role: 'member' };
  if (memberId) filter._id = memberId;
  if (memberCode) filter.memberCode = memberCode;
  if (actor.role === 'trainer') filter.assignedTrainer = actor.id;

  const member = await User.findOne(filter);
  if (!member) throw new ApiError(404, 'Member not found', 'MEMBER_NOT_FOUND');
  if (member.status !== 'active') throw new ApiError(403, 'This member account is suspended', 'MEMBER_SUSPENDED');
  return member;
}

export const listAttendance = asyncHandler(async (req, res) => {
  const q = req.query as unknown as AttendanceListQuery;
  const { page, limit, skip } = pageParams(q);

  const and: Filter[] = [await memberScope(req)];
  if (q.member) and.push({ member: q.member });
  if (q.from) and.push({ date: { $gte: q.from } });
  if (q.to) and.push({ date: { $lte: q.to } });
  if (q.open === 'true') and.push({ checkOut: null });
  const filter = { $and: and };

  const [items, total] = await Promise.all([
    Attendance.find(filter).sort({ checkIn: -1 }).skip(skip).limit(limit).populate('member', 'name memberCode'),
    Attendance.countDocuments(filter),
  ]);
  res.json({ success: true, data: items, meta: pageMeta(page, limit, total) });
});

/** Is the signed-in member currently checked in? Drives the Check in / Check out button. */
export const myStatus = asyncHandler(async (req, res) => {
  const open = await Attendance.findOne({ member: req.user!.id, checkOut: null }).sort({ checkIn: -1 });
  const now = new Date();
  const hasMembership = await Membership.exists({
    member: req.user!.id,
    status: 'active',
    startDate: { $lte: now },
    endDate: { $gte: now },
  });
  res.json({
    success: true,
    data: { checkedIn: !!open && open.date === dayKey(now), since: open?.checkIn ?? null, hasActiveMembership: !!hasMembership },
  });
});

export const checkIn = asyncHandler(async (req, res) => {
  const member = await resolveMember(req);
  const now = new Date();

  const covered = await Membership.exists({
    member: member._id,
    status: 'active',
    startDate: { $lte: now },
    endDate: { $gte: now },
  });
  if (!covered) {
    throw new ApiError(403, `${member.name} has no active membership. Renew to check in.`, 'NO_ACTIVE_MEMBERSHIP');
  }

  const open = await Attendance.findOne({ member: member._id, checkOut: null }).sort({ checkIn: -1 });
  if (open) {
    if (open.date === dayKey(now)) throw new ApiError(409, `${member.name} is already checked in`, 'ALREADY_CHECKED_IN');
    // Forgot to check out on a previous day: close that visit so it does not block today
    open.checkOut = new Date(Math.min(now.getTime(), open.checkIn.getTime() + 2 * 3_600_000));
    open.autoClosed = true;
    await open.save();
  }

  const record = await Attendance.create({
    member: member._id,
    checkIn: now,
    date: dayKey(now),
    source: req.user!.role === 'member' ? 'self' : 'staff',
    markedBy: req.user!.id,
  });
  audit(req, 'attendance.check_in', 'Attendance', record.id, { member: member.email });
  res.status(201).json({ success: true, message: `${member.name} checked in`, data: record });
});

export const checkOut = asyncHandler(async (req, res) => {
  const member = await resolveMember(req);
  const open = await Attendance.findOne({ member: member._id, checkOut: null }).sort({ checkIn: -1 });
  if (!open) throw new ApiError(409, `${member.name} is not checked in`, 'NOT_CHECKED_IN');

  open.checkOut = new Date();
  await open.save();
  audit(req, 'attendance.check_out', 'Attendance', open.id, { member: member.email });
  res.json({ success: true, message: `${member.name} checked out`, data: open });
});
