import { createTransport } from 'nodemailer';
import type { Logger } from 'pino';

const SMTP_TIMEOUT_MS = 10_000;

export interface Email {
  to: string;
  subject: string;
  text: string;
}

export type EmailResult = { ok: true } | { ok: false };

export interface EmailSender {
  send(email: Email): Promise<EmailResult>;
}

interface SmtpSettings {
  url: string;
  from: string;
  logger: Logger;
}

export function smtpEmailSender({ url, from, logger }: SmtpSettings): EmailSender {
  const transport = createTransport({
    url,
    connectionTimeout: SMTP_TIMEOUT_MS,
    greetingTimeout: SMTP_TIMEOUT_MS,
    socketTimeout: SMTP_TIMEOUT_MS,
  });
  return {
    async send(email) {
      try {
        await transport.sendMail({ from, ...email });
        return { ok: true };
      } catch (error) {
        logger.warn({ err: error }, 'SMTP send failed');
        return { ok: false };
      }
    },
  };
}
