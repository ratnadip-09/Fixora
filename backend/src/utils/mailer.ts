import { env, isProd } from '../config/env';
import { logger } from '../config/logger';

export interface Mail {
  to: string;
  subject: string;
  text: string;
}

const isConfigured = () => !!(env.RESEND_API_KEY && env.EMAIL_FROM);

/** In development and tests mail can always be "sent": without a provider it is written to the log. */
export const canSendMail = () => isConfigured() || !isProd;

/** Sends through Resend's HTTPS API (SMTP ports are blocked on some free hosts). */
export async function sendMail(mail: Mail) {
  if (!isConfigured()) {
    if (isProd) throw new Error('Email is not configured');
    logger.info({ to: mail.to, subject: mail.subject }, `Email not configured; message follows:\n${mail.text}`);
    return;
  }
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: env.EMAIL_FROM, to: [mail.to], subject: mail.subject, text: mail.text }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`Email provider responded ${res.status}`);
}
