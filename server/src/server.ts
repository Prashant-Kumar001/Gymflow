import { createApp } from './app';
import { connectDB, disconnectDB } from './config/db';
import { env, isProd } from './config/env';
import { startJobs } from './jobs/expiryReminder';
import { mailConfigured } from './utils/mailer';

async function main() {
  if (isProd && !mailConfigured) {
    console.warn('[warn] No email provider configured (RESEND_API_KEY or SMTP_HOST). Password reset, verification and invitation emails will NOT be delivered.');
  }
  if (isProd && env.RESEND_API_KEY && env.MAIL_FROM.includes('gymflow.local')) {
    console.warn('[warn] MAIL_FROM is still the placeholder address. Set it to an address on a domain you verified with your email provider.');
  }
  await connectDB();
  const app = createApp();
  const server = app.listen(env.PORT, () => {
    console.log(`GymFlow API listening on http://localhost:${env.PORT} (${env.NODE_ENV})`);
  });

  const stopJobs = env.ENABLE_JOBS ? startJobs() : () => undefined;

  const shutdown = (signal: string) => {
    console.log(`${signal} received, shutting down...`);
    stopJobs();
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('unhandledRejection', (reason) => console.error('Unhandled rejection:', reason));
}

main().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
