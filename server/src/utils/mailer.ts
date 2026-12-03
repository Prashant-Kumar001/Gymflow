import nodemailer from "nodemailer";
import { env, primaryClientUrl } from "../config/env";

const transporter = env.SMTP_HOST
  ? nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT ?? 587,
      secure: env.SMTP_PORT === 465,
      auth: env.SMTP_USER
        ? { user: env.SMTP_USER, pass: env.SMTP_PASS }
        : undefined,
    })
  : null;

interface MailInput {
  to: string;
  subject: string;
  text: string;
  html: string;
}

/** True when a real mail provider is configured (otherwise emails are only printed to the server log). */
export const mailConfigured = Boolean(env.RESEND_API_KEY || env.SMTP_HOST);

/** Sends an email; never throws (a mail outage must not break sign-up or password reset flows). */
export async function sendMail(input: MailInput): Promise<void> {
  try {
    if (env.RESEND_API_KEY) {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${env.RESEND_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: env.MAIL_FROM,
          to: "rdxprashant9876@gmail.com",
          subject: input.subject,
          html: input.html,
          text: input.text,
        }),
        signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok)
        console.error(
          `Resend rejected the email (HTTP ${res.status}):`,
          await res.text(),
        );
      return;
    }
    if (!transporter) {
      console.log(
        `\n[mail:dev] To: ${input.to}\n[mail:dev] Subject: ${input.subject}\n${input.text}\n`,
      );
      return;
    }
    await transporter.sendMail({ from: env.MAIL_FROM, ...input });
  } catch (err) {
    console.error("Failed to send email:", err);
  }
}

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

function layout(
  title: string,
  name: string,
  body: string,
  ctaLabel: string,
  ctaUrl: string,
): string {
  return `<!doctype html><html><body style="margin:0;background:#f4f4f5;font-family:Inter,Segoe UI,Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px;">
    <table width="480" cellpadding="0" cellspacing="0" style="background:#fff;border-radius:12px;padding:32px;max-width:480px;">
      <tr><td style="font-size:20px;font-weight:700;color:#111827;">GymFlow</td></tr>
      <tr><td style="padding-top:20px;font-size:18px;font-weight:600;color:#111827;">${esc(title)}</td></tr>
      <tr><td style="padding-top:12px;font-size:14px;line-height:22px;color:#374151;">Hi ${esc(name)},<br/><br/>${body}</td></tr>
      <tr><td style="padding:24px 0;"><a href="${ctaUrl}" style="background:#16a34a;color:#fff;text-decoration:none;padding:12px 20px;border-radius:8px;font-size:14px;font-weight:600;display:inline-block;">${esc(ctaLabel)}</a></td></tr>
      <tr><td style="font-size:12px;color:#6b7280;line-height:18px;">If the button does not work, copy this link into your browser:<br/>${ctaUrl}</td></tr>
    </table>
  </td></tr></table></body></html>`;
}

type Recipient = { name: string; email: string };

export const mail = {
  verifyEmail(user: Recipient, token: string) {
    const url = `${primaryClientUrl}/verify-email?token=${token}`;
    return sendMail({
      to: user.email,
      subject: "Verify your GymFlow email",
      text: `Hi ${user.name}, verify your email: ${url} (valid for 24 hours)`,
      html: layout(
        "Verify your email",
        user.name,
        "Thanks for joining GymFlow. Please confirm your email address. This link is valid for 24 hours.",
        "Verify email",
        url,
      ),
    });
  },
  resetPassword(user: Recipient, token: string) {
    const url = `${primaryClientUrl}/reset-password?token=${token}`;
    return sendMail({
      to: user.email,
      subject: "Reset your GymFlow password",
      text: `Hi ${user.name}, reset your password: ${url} (valid for 30 minutes). If you did not request this, ignore this email.`,
      html: layout(
        "Reset your password",
        user.name,
        "We received a request to reset your password. This link is valid for 30 minutes. If you did not request it, you can safely ignore this email.",
        "Reset password",
        url,
      ),
    });
  },
  invite(user: Recipient, token: string) {
    const url = `${primaryClientUrl}/reset-password?token=${token}&invite=1`;
    return sendMail({
      to: user.email,
      subject: "Your GymFlow account is ready",
      text: `Hi ${user.name}, an account was created for you. Set your password: ${url} (valid for 3 days)`,
      html: layout(
        "Welcome to GymFlow",
        user.name,
        "An account has been created for you. Set your password to get started. This link is valid for 3 days.",
        "Set my password",
        url,
      ),
    });
  },
  membershipExpiring(user: Recipient, planName: string, endDate: Date) {
    const url = `${primaryClientUrl}/dashboard/memberships`;
    const when = endDate.toDateString();
    return sendMail({
      to: user.email,
      subject: "Your gym membership is about to expire",
      text: `Hi ${user.name}, your ${planName} membership expires on ${when}. Renew at the front desk to keep training without a break.`,
      html: layout(
        "Membership expiring soon",
        user.name,
        `Your <b>${esc(planName)}</b> membership expires on <b>${when}</b>. Renew at the front desk to keep training without a break.`,
        "View my membership",
        url,
      ),
    });
  },
};
