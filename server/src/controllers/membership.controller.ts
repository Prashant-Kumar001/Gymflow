import { Membership } from '../models/Membership';
import { Plan } from '../models/Plan';
import { User } from '../models/User';
import { ApiError } from '../utils/ApiError';
import { asyncHandler } from '../utils/asyncHandler';
import { audit } from '../utils/audit';
import { addDays } from '../utils/dates';
import { pageMeta, pageParams } from '../utils/pagination';
import { memberScope } from '../utils/scope';
import type { MembershipListQuery } from '../validators';

type Filter = Record<string, unknown>;

export const listMemberships = asyncHandler(async (req, res) => {
  const q = req.query as unknown as MembershipListQuery;
  const { page, limit, skip } = pageParams(q);
  const now = new Date();

  const and: Filter[] = [await memberScope(req)];
  if (q.member) and.push({ member: q.member });
  if (q.status === 'active') and.push({ status: 'active', startDate: { $lte: now }, endDate: { $gte: now } });
  if (q.status === 'upcoming') and.push({ status: 'active', startDate: { $gt: now } });
  if (q.status === 'expired') and.push({ status: 'active', endDate: { $lt: now } });
  if (q.status === 'cancelled') and.push({ status: 'cancelled' });
  const filter = { $and: and };

  const [items, total] = await Promise.all([
    Membership.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('member', 'name email memberCode')
      .populate('plan', 'name'),
    Membership.countDocuments(filter),
  ]);
  res.json({ success: true, data: items, meta: pageMeta(page, limit, total) });
});

export const createMembership = asyncHandler(async (req, res) => {
  const { member: memberId, plan: planId, startDate, paymentMethod, amountPaid, notes } = req.body;

  const [member, plan] = await Promise.all([User.findOne({ _id: memberId, role: 'member' }), Plan.findById(planId)]);
  if (!member) throw new ApiError(404, 'Member not found');
  if (!plan) throw new ApiError(404, 'Plan not found');
  if (!plan.isActive) throw new ApiError(400, 'This plan is no longer available', 'PLAN_INACTIVE');
  if (member.status !== 'active') throw new ApiError(400, 'This member account is suspended', 'MEMBER_SUSPENDED');

  // Renewals stack: if no start date is given and the member is still covered, start when the current plan ends
  let start: Date = startDate ?? new Date();
  if (!startDate) {
    const latest = await Membership.findOne({ member: memberId, status: 'active', endDate: { $gte: start } }).sort({ endDate: -1 });
    if (latest) start = latest.endDate;
  }

  const membership = await Membership.create({
    member: member._id,
    plan: plan._id,
    planName: plan.name,
    startDate: start,
    endDate: addDays(start, plan.durationDays),
    amountPaid: amountPaid ?? plan.price,
    paymentMethod,
    notes,
    createdBy: req.user!.id,
  });

  audit(req, 'membership.create', 'Membership', membership.id, { member: member.email, plan: plan.name, amount: membership.amountPaid });
  await membership.populate([
    { path: 'member', select: 'name email memberCode' },
    { path: 'plan', select: 'name' },
  ]);
  res.status(201).json({ success: true, message: 'Membership created', data: membership });
});

export const cancelMembership = asyncHandler(async (req, res) => {
  const membership = await Membership.findById(req.params.id);
  if (!membership) throw new ApiError(404, 'Membership not found');
  if (membership.status === 'cancelled') throw new ApiError(400, 'Membership is already cancelled', 'ALREADY_CANCELLED');

  membership.status = 'cancelled';
  membership.cancelledAt = new Date();
  await membership.save();
  audit(req, 'membership.cancel', 'Membership', membership.id, { amount: membership.amountPaid });
  res.json({ success: true, message: 'Membership cancelled', data: membership });
});
