import { pino } from 'pino';
import { createApp } from './app.js';
import { defaultDraftSettings } from '#src/modules/draft/draft-settings.js';
import { parseOperatorEmails } from '#src/modules/operators/operator-emails.js';
import { parseStaffLinkKey } from '#src/modules/staff-links/staff-link-token.js';
import { aiFeaturesFrom } from '#src/lib/ai-features.js';
import { supabaseAuthConfig } from '#src/lib/auth.js';
import { webAppSourceMapSource } from '#src/lib/source-map-source.js';
import { GOV_UK_BANK_HOLIDAYS_URL, govUkBankHolidaySource } from '#src/lib/bank-holiday-source.js';
import type { Clock } from '#src/lib/clock.js';
import { createDb } from '#src/lib/db.js';
import { smtpEmailSender } from '#src/lib/email-sender.js';

const PING_INTERVAL_MS = 15_000;

export function startServer(clock: Clock) {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error('DATABASE_URL is not set');
  }

  const supabaseUrl = process.env.SUPABASE_URL;
  if (!supabaseUrl) {
    throw new Error('SUPABASE_URL is not set');
  }

  const staffLinkKey = process.env.STAFF_LINK_KEY;
  if (!staffLinkKey) {
    throw new Error('STAFF_LINK_KEY is not set');
  }

  const smtpUrl = process.env.SMTP_URL;
  if (!smtpUrl) {
    throw new Error('SMTP_URL is not set');
  }

  const emailFrom = process.env.EMAIL_FROM;
  if (!emailFrom) {
    throw new Error('EMAIL_FROM is not set');
  }

  const webUrl = process.env.WEB_URL;
  if (!webUrl) {
    throw new Error('WEB_URL is not set');
  }

  function wholeNumberAboveZero(name: string, fallback: number) {
    const value = Number(process.env[name] ?? fallback);
    if (!Number.isSafeInteger(value) || value < 1) {
      throw new Error(`${name} must be a whole number above 0`);
    }
    return value;
  }

  const { answerModel, draftEnabled, startupLines } = aiFeaturesFrom(process.env);

  const port = Number(process.env.PORT ?? 3000);
  const logger = pino({
    level: process.env.LOG_LEVEL ?? 'info',
    redact: ['req.headers.authorization', 'req.headers.cookie'],
    ...(process.env.NODE_ENV === 'development' && { transport: { target: 'pino-pretty' } }),
  });

  createApp({
    db: createDb(databaseUrl),
    clock,
    authConfig: supabaseAuthConfig(supabaseUrl),
    logger,
    staffLinkKey: parseStaffLinkKey(staffLinkKey),
    emailSender: smtpEmailSender({ url: smtpUrl, from: emailFrom, logger }),
    webUrl,
    answerModel,
    bankHolidaySource: govUkBankHolidaySource({
      url: process.env.BANK_HOLIDAYS_URL ?? GOV_UK_BANK_HOLIDAYS_URL,
      logger,
    }),
    sourceMapSource: webAppSourceMapSource({ logger }),
    operatorEmails: parseOperatorEmails(process.env.OPERATOR_EMAILS),
    draftEnabled,
    draftSettings: {
      draftsPerMonth: wholeNumberAboveZero('DRAFT_PER_MONTH', defaultDraftSettings.draftsPerMonth),
      draftsPerTenMinutes: wholeNumberAboveZero('DRAFT_PER_10_MINUTES', defaultDraftSettings.draftsPerTenMinutes),
      proposalsPerDraft: defaultDraftSettings.proposalsPerDraft,
    },
    pingIntervalMs: PING_INTERVAL_MS,
    appVersion: process.env.RENDER_GIT_COMMIT ?? 'unknown',
  }).listen(port, () => {
    logger.info({ port }, 'API listening');
    for (const line of startupLines) {
      logger.info(line);
    }
  });
}
