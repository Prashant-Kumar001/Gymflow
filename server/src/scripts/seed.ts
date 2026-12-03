/**
 * Demo data: staff accounts, plans, ~14 members with renewal history, revenue and attendance.
 *   npm run seed            -> adds data if the database is empty
 *   npm run seed -- --fresh -> wipes the GymFlow collections first
 */
import { connectDB, disconnectDB } from '../config/db';
import { Attendance } from '../models/Attendance';
import { AuditLog } from '../models/AuditLog';
import { Membership, PAYMENT_METHODS } from '../models/Membership';
import { Plan } from '../models/Plan';
import { RefreshSession } from '../models/RefreshSession';
import { User } from '../models/User';
import { DAY_MS, addDays, dayKey } from '../utils/dates';

const PASSWORD = 'Gym@12345';
const rand = (min: number, max: number) => Math.floor(Math.random() * (max - min + 1)) + min;
const pick = <T>(arr: readonly T[]): T => arr[rand(0, arr.length - 1)];

async function main() {
  await connectDB();

  if (process.argv.includes('--fresh')) {
    await Promise.all([User.deleteMany({}), Plan.deleteMany({}), Membership.deleteMany({}), Attendance.deleteMany({}), AuditLog.deleteMany({}), RefreshSession.deleteMany({})]);
    console.log('Cleared existing data');
  } else if (await User.exists({})) {
    console.log('Database already has users. Run with --fresh to reset it.');
    return disconnectDB();
  }

  const now = new Date();

  const admin = await User.create({ name: 'Aarav Sharma', email: 'admin@gymflow.dev', password: PASSWORD, role: 'admin', emailVerified: true, phone: '9876500001' });
  await User.create({ name: 'Meera Kapoor', email: 'manager@gymflow.dev', password: PASSWORD, role: 'manager', emailVerified: true, phone: '9876500002' });
  const trainers = [
    await User.create({ name: 'Rohan Verma', email: 'trainer@gymflow.dev', password: PASSWORD, role: 'trainer', emailVerified: true, phone: '9876500003' }),
    await User.create({ name: 'Sana Khan', email: 'sana.trainer@gymflow.dev', password: PASSWORD, role: 'trainer', emailVerified: true, phone: '9876500004' }),
  ];

  const plans = await Plan.insertMany([
    { name: 'Monthly', description: 'Flexible month-to-month access', price: 1499, durationDays: 30, features: ['Gym floor access', 'Locker', 'Group classes on weekends'] },
    { name: 'Quarterly', description: 'Best for building a habit', price: 3999, durationDays: 90, features: ['Gym floor access', 'Locker', 'All group classes', '1 free trainer session'] },
    { name: 'Annual', description: 'Best value for committed lifters', price: 12999, durationDays: 365, features: ['Gym floor access', 'Locker', 'All group classes', 'Monthly body analysis', '4 free trainer sessions'] },
  ]);
  const weights = [plans[0], plans[0], plans[0], plans[1], plans[1], plans[2]];

  const names = ['Ananya Iyer', 'Vikram Singh', 'Priya Nair', 'Kabir Mehta', 'Ishita Gupta', 'Arjun Reddy', 'Neha Joshi', 'Rahul Yadav', 'Sneha Patil', 'Aditya Rao', 'Pooja Mishra', 'Karan Malhotra', 'Divya Chauhan', 'Siddharth Jain'];

  let membershipCount = 0;
  let visitCount = 0;

  for (let i = 0; i < names.length; i++) {
    const joinedAt = addDays(now, -rand(4, 170));
    const member = await User.create({
      name: names[i],
      email: `member${i + 1}@gymflow.dev`,
      password: PASSWORD,
      role: 'member',
      emailVerified: i % 5 !== 4,
      phone: `98765${String(10000 + i * 37).slice(0, 5)}`,
      gender: i % 2 ? 'female' : 'male',
      assignedTrainer: i < 4 ? null : trainers[i % 2]._id,
      createdAt: joinedAt,
    });

    // Back-to-back renewals from the join date until today; some members lapse
    const periods: { start: Date; end: Date }[] = [];
    let cursor = joinedAt;
    while (cursor < now) {
      const plan = pick(weights);
      const end = addDays(cursor, plan.durationDays);
      await Membership.create({
        member: member._id,
        plan: plan._id,
        planName: plan.name,
        startDate: cursor,
        endDate: end,
        amountPaid: plan.price,
        paymentMethod: pick(PAYMENT_METHODS),
        paidAt: cursor,
        createdBy: admin._id,
      });
      periods.push({ start: cursor, end });
      membershipCount++;
      cursor = end;
      if (Math.random() < 0.2) break; // lapsed member
    }

    // Attendance over the last 60 days, only while covered by a membership
    const docs = [];
    const from = Math.max(joinedAt.getTime(), now.getTime() - 60 * DAY_MS);
    for (let t = from; t < now.getTime(); t += DAY_MS) {
      const covered = periods.some((p) => t >= p.start.getTime() && t <= p.end.getTime());
      if (!covered || Math.random() > 0.55) continue;
      const checkIn = new Date(t);
      checkIn.setHours(rand(6, 20), rand(0, 59));
      if (checkIn > now) continue;
      docs.push({
        member: member._id,
        checkIn,
        checkOut: new Date(checkIn.getTime() + rand(40, 110) * 60_000),
        date: dayKey(checkIn),
        source: 'staff' as const,
        markedBy: admin._id,
      });
    }
    if (docs.length) await Attendance.insertMany(docs);
    visitCount += docs.length;
  }

  console.log(`\nSeeded ${names.length} members, ${membershipCount} memberships, ${visitCount} visits.\n`);
  console.log('Demo logins (password for all: ' + PASSWORD + ')');
  console.log('  admin    admin@gymflow.dev');
  console.log('  manager  manager@gymflow.dev');
  console.log('  trainer  trainer@gymflow.dev');
  console.log('  member   member5@gymflow.dev  (has a trainer assigned)\n');
  await disconnectDB();
}

main().catch(async (err) => {
  console.error(err);
  await disconnectDB();
  process.exit(1);
});
