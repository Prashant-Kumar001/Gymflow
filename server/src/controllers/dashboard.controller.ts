import { Attendance } from '../models/Attendance';
import { Membership } from '../models/Membership';
import { User } from '../models/User';
import { asyncHandler } from '../utils/asyncHandler';
import { DAY_MS, addDays, dayKey, lastNDayKeys, monthKeys, monthLabel } from '../utils/dates';
import { env } from '../config/env';

type Row = { _id: string; total?: number; count?: number };

const fillSeries = (keys: string[], rows: Row[], field: 'total' | 'count') => {
  const byKey = new Map(rows.map((r) => [r._id, r[field] ?? 0]));
  return keys.map((k) => byKey.get(k) ?? 0);
};

/** Dashboard for admins/managers (whole gym) and trainers (only their assigned members). */
async function staffDashboard(role: 'admin' | 'manager' | 'trainer', userId: string) {
  const now = new Date();
  const in7 = addDays(now, 7);
  const lookback = addDays(now, -200);
  const months = monthKeys(6);
  const days = lastNDayKeys(7);
  const today = dayKey(now);
  const tz = env.TIMEZONE;

  const isTrainer = role === 'trainer';
  const memberIds = isTrainer ? await User.find({ role: 'member', assignedTrainer: userId }).distinct('_id') : null;
  const memberFilter = memberIds ? { member: { $in: memberIds } } : {};
  const userFilter = memberIds ? { _id: { $in: memberIds } } : { role: 'member' };

  const covered = { status: 'active', startDate: { $lte: now }, endDate: { $gte: now } };

  const [totalMembers, activeIds, growthRows, revenueRows, planRows, todayCount, inGymNow, visitRows, expiringRaw, laterIds, recent, trainers] =
    await Promise.all([
      User.countDocuments(userFilter),
      Membership.distinct('member', { ...memberFilter, ...covered }),
      User.aggregate<Row>([
        { $match: { ...userFilter, createdAt: { $gte: lookback } } },
        { $group: { _id: { $dateToString: { format: '%Y-%m', date: '$createdAt', timezone: tz } }, count: { $sum: 1 } } },
      ]),
      isTrainer
        ? Promise.resolve([] as Row[])
        : Membership.aggregate<Row>([
            { $match: { status: { $ne: 'cancelled' }, paidAt: { $gte: lookback } } },
            { $group: { _id: { $dateToString: { format: '%Y-%m', date: '$paidAt', timezone: tz } }, total: { $sum: '$amountPaid' } } },
          ]),
      Membership.aggregate<{ _id: string; value: number }>([
        { $match: { ...memberFilter, ...covered } },
        { $group: { _id: '$planName', value: { $sum: 1 } } },
        { $sort: { value: -1 } },
      ]),
      Attendance.countDocuments({ ...memberFilter, date: today }),
      Attendance.countDocuments({ ...memberFilter, date: today, checkOut: null }),
      Attendance.aggregate<Row>([
        { $match: { ...memberFilter, date: { $in: days } } },
        { $group: { _id: '$date', count: { $sum: 1 } } },
      ]),
      Membership.find({ ...memberFilter, status: 'active', endDate: { $gte: now, $lte: in7 } })
        .sort({ endDate: 1 })
        .limit(500)
        .populate('member', 'name memberCode phone'),
      Membership.distinct('member', { ...memberFilter, status: 'active', endDate: { $gt: in7 } }),
      Attendance.find(memberFilter).sort({ checkIn: -1 }).limit(8).populate('member', 'name memberCode'),
      isTrainer ? Promise.resolve(0) : User.countDocuments({ role: 'trainer', status: 'active' }),
    ]);

  // Members who already renewed are not "expiring"
  const renewed = new Set(laterIds.map(String));
  const seen = new Set<string>();
  const expiringAll = expiringRaw.filter((m) => {
    const id = String((m.member as unknown as { _id: unknown })._id);
    if (renewed.has(id) || seen.has(id)) return false;
    seen.add(id);
    return true;
  });
  const expiringSoon = expiringAll
    .slice(0, 8)
    .map((m) => ({
      id: m.id,
      member: m.member,
      planName: m.planName,
      endDate: m.endDate,
      daysLeft: Math.max(0, Math.ceil((m.endDate.getTime() - now.getTime()) / DAY_MS)),
    }));

  const revenue = fillSeries(months, revenueRows, 'total');
  const growth = fillSeries(months, growthRows, 'count');
  const thisMonth = revenue[revenue.length - 1] ?? 0;
  const lastMonth = revenue[revenue.length - 2] ?? 0;
  const visits = fillSeries(days, visitRows, 'count');

  return {
    scope: 'staff' as const,
    role,
    kpis: {
      totalMembers,
      activeMembers: activeIds.length,
      newThisMonth: growth[growth.length - 1] ?? 0,
      expiringSoon: expiringAll.length,
      todayCheckIns: todayCount,
      inGymNow,
      trainers,
      revenueThisMonth: isTrainer ? null : thisMonth,
      revenueChangePct: isTrainer || lastMonth === 0 ? null : Math.round(((thisMonth - lastMonth) / lastMonth) * 100),
    },
    revenueSeries: isTrainer ? null : months.map((k, i) => ({ month: monthLabel(k), revenue: revenue[i] })),
    memberGrowth: months.map((k, i) => ({ month: monthLabel(k), members: growth[i] })),
    attendanceSeries: days.map((d, i) => ({ date: d, visits: visits[i] })),
    planDistribution: planRows.map((p) => ({ name: p._id, value: p.value })),
    expiringSoon,
    recentCheckIns: recent,
  };
}

async function memberDashboard(userId: string) {
  const now = new Date();
  const today = dayKey(now);
  const days = lastNDayKeys(14);
  const monthPrefix = today.slice(0, 7);
  const since = dayKey(addDays(now, -90));

  const [user, current, upcoming, visitDates, recent, open, monthVisits] = await Promise.all([
    User.findById(userId).populate('assignedTrainer', 'name email phone'),
    Membership.findOne({ member: userId, status: 'active', startDate: { $lte: now }, endDate: { $gte: now } }).sort({ endDate: -1 }),
    Membership.findOne({ member: userId, status: 'active', startDate: { $gt: now } }).sort({ startDate: 1 }),
    Attendance.distinct('date', { member: userId, date: { $gte: since } }),
    Attendance.find({ member: userId }).sort({ checkIn: -1 }).limit(6),
    Attendance.findOne({ member: userId, checkOut: null }).sort({ checkIn: -1 }),
    Attendance.countDocuments({ member: userId, date: { $regex: `^${monthPrefix}` } }),
  ]);

  const visited = new Set<string>(visitDates);
  // Streak = consecutive days with a visit, counting back from today (or yesterday if not trained yet today)
  let streak = 0;
  let cursor = visited.has(today) ? 0 : 1;
  while (visited.has(dayKey(new Date(now.getTime() - cursor * DAY_MS)))) {
    streak++;
    cursor++;
  }

  const totalDays = current ? Math.round((current.endDate.getTime() - current.startDate.getTime()) / DAY_MS) : 0;
  return {
    scope: 'member' as const,
    memberCode: user?.memberCode,
    trainer: user?.assignedTrainer ?? null,
    membership: current
      ? {
          planName: current.planName,
          startDate: current.startDate,
          endDate: current.endDate,
          totalDays,
          daysLeft: Math.max(0, Math.ceil((current.endDate.getTime() - now.getTime()) / DAY_MS)),
        }
      : null,
    upcomingMembership: upcoming ? { planName: upcoming.planName, startDate: upcoming.startDate } : null,
    visitsThisMonth: monthVisits,
    streak,
    checkedIn: !!open && open.date === today,
    attendanceSeries: days.map((d) => ({ date: d, visits: visited.has(d) ? 1 : 0 })),
    recentVisits: recent,
  };
}

export const getDashboard = asyncHandler(async (req, res) => {
  const { role, id } = req.user!;
  const data = role === 'member' ? await memberDashboard(id) : await staffDashboard(role, id);
  res.json({ success: true, data });
});
