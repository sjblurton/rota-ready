import { pino } from 'pino';
import { beforeEach, describe, expect, it } from 'vitest';
import { smtpEmailSender, type EmailResult } from '#src/lib/email-sender.js';

const EMAIL = { to: 'sam@example.com', subject: 'Your Rota', text: 'See your Shifts.' };
const FROM = 'Rota Ready <rota@example.com>';
const REFUSING_SMTP_URL = 'smtp://127.0.0.1:1';

describe('smtpEmailSender', () => {
  let logLines: string[];
  let result: EmailResult;

  function senderTo(url: string) {
    logLines = [];
    return smtpEmailSender({
      url,
      from: FROM,
      logger: pino(
        {},
        {
          write: (line: string) => {
            logLines.push(line);
          },
        },
      ),
    });
  }

  describe('when the mail server takes the email', () => {
    beforeEach(async () => {
      result = await senderTo(process.env.SMTP_URL ?? '').send(EMAIL);
    });

    it('resolves to ok', () => {
      expect(result).toEqual({ ok: true });
    });

    it('logs nothing', () => {
      expect(logLines).toEqual([]);
    });
  });

  describe('when the mail server refuses the connection', () => {
    beforeEach(async () => {
      result = await senderTo(REFUSING_SMTP_URL).send(EMAIL);
    });

    it('resolves to not ok instead of throwing', () => {
      expect(result).toEqual({ ok: false });
    });

    it('logs the failure', () => {
      expect(logLines.join('')).toContain('SMTP send failed');
    });
  });
});
