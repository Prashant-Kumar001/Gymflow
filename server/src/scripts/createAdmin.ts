/**
 * Creates the FIRST admin on a fresh or production database. Unlike `seed`, it creates no demo data and no known password:
 * it prints a one-time link (valid 3 days) where the admin chooses their own password.
 *
 *   MONGO_URI="mongodb+srv://..." CLIENT_URL="https://your-site.vercel.app" \
 *   ADMIN_NAME="Owner Name" ADMIN_EMAIL="you@yourgym.com" npm run create-admin
 */
import crypto from 'crypto';
import mongoose from 'mongoose';
import { User } from '../models/User';

const sha256 = (v: string) => crypto.createHash('sha256').update(v).digest('hex');

async function main() {
  const { MONGO_URI, CLIENT_URL } = process.env;
  const name = process.env.ADMIN_NAME?.trim();
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();

  if (!MONGO_URI || !CLIENT_URL || !name || !email) {
    console.error('Set MONGO_URI, CLIENT_URL, ADMIN_NAME and ADMIN_EMAIL, then run again.');
    process.exit(1);
  }
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    console.error('ADMIN_EMAIL does not look like a valid email address.');
    process.exit(1);
  }

  await mongoose.connect(MONGO_URI, { serverSelectionTimeoutMS: 10_000 });
  try {
    if (await User.exists({ email })) {
      console.error(`A user with the email ${email} already exists. Nothing was changed.`);
      process.exitCode = 1;
      return;
    }

    const token = crypto.randomBytes(32).toString('hex');
    await User.create({
      name,
      email,
      role: 'admin',
      emailVerified: true,
      // Random and never shown: the admin sets the real password through the link below
      password: `${crypto.randomBytes(18).toString('hex')}Aa1`,
      passwordResetToken: sha256(token),
      passwordResetExpires: new Date(Date.now() + 3 * 86_400_000),
    });

    const base = CLIENT_URL.split(',')[0].trim().replace(/\/$/, '');
    console.log(`\nAdmin created: ${email}`);
    console.log('Open this link to set the password (valid for 3 days, single use):\n');
    console.log(`${base}/reset-password?token=${token}&invite=1\n`);
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
