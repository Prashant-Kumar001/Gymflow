import { Membership } from "../models/Membership";
import type { IUser } from "../models/User";
import { addDays } from "../utils/dates";
import { mail } from "../utils/mailer";

const SIX_HOURS = 6 * 60 * 60 * 1000;

/** Emails members whose membership ends within 3 days (once per membership, skipping anyone who already renewed). */
export async function sendExpiryReminders(): Promise<number> {
  const now = new Date();
  const soon = addDays(now, 3);

  const due = await Membership.find({
    status: "active",
    reminderSentAt: { $exists: false },
    endDate: { $gte: now, $lte: soon },
  })
    .limit(200)
    .populate<{ member: Pick<IUser, "name" | "email" | "status"> | null }>(
      "member",
      "name email status",
    );

  let sent = 0;
  for (const m of due) {
    const member = m.member;
    if (!member || member.status !== "active") continue;

    const renewed = await Membership.exists({
      member: m.populated("member"),
      status: "active",
      endDate: { $gt: soon },
    });
    if (!renewed) {
      await mail.membershipExpiring(member, m.planName, m.endDate);
      sent++;
    }
    m.reminderSentAt = new Date();
    await m.save();
  }
  return sent;
}

export function startJobs(): () => void {
  const run = () =>
    sendExpiryReminders()
      .then((n) => n && console.log(`[jobs] expiry reminders sent: ${n}`))
      .catch((err) => console.error("[jobs] expiry reminder failed:", err));

  const first = setTimeout(run, 60_000);
  const timer = setInterval(run, SIX_HOURS);
  return () => {
    clearTimeout(first);
    clearInterval(timer);
  };
}
