import { Membership } from '../models/Membership';
import { Plan } from '../models/Plan';
import { ApiError } from '../utils/ApiError';
import { asyncHandler } from '../utils/asyncHandler';
import { audit } from '../utils/audit';
import { isStaff } from '../utils/scope';

export const listPlans = asyncHandler(async (req, res) => {
  const includeInactive = isStaff(req.user!.role) && req.query.all === 'true';
  const plans = await Plan.find(includeInactive ? {} : { isActive: true }).sort({ price: 1 });
  res.json({ success: true, data: plans });
});

export const createPlan = asyncHandler(async (req, res) => {
  const plan = await Plan.create(req.body);
  audit(req, 'plan.create', 'Plan', plan.id, { name: plan.name });
  res.status(201).json({ success: true, message: 'Plan created', data: plan });
});

export const updatePlan = asyncHandler(async (req, res) => {
  const plan = await Plan.findById(req.params.id);
  if (!plan) throw new ApiError(404, 'Plan not found');
  Object.assign(plan, req.body);
  await plan.save();
  audit(req, 'plan.update', 'Plan', plan.id, { fields: Object.keys(req.body) });
  res.json({ success: true, message: 'Plan updated', data: plan });
});

export const deletePlan = asyncHandler(async (req, res) => {
  const plan = await Plan.findById(req.params.id);
  if (!plan) throw new ApiError(404, 'Plan not found');

  // Plans with history are archived, not deleted, so past memberships keep their reference
  if (await Membership.exists({ plan: plan._id })) {
    plan.isActive = false;
    await plan.save();
    audit(req, 'plan.archive', 'Plan', plan.id);
    res.json({ success: true, message: 'This plan has memberships, so it was archived instead of deleted.', data: plan });
    return;
  }
  await plan.deleteOne();
  audit(req, 'plan.delete', 'Plan', plan.id, { name: plan.name });
  res.json({ success: true, message: 'Plan deleted' });
});
