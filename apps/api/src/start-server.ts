import { pino } from 'pino';
import { createApp } from './app.js';
import { defaultAskSettings } from '#src/modules/ask/ask-settings.js';
import { defaultDraftSettings } from '#src/modules/draft/draft-settings.js';
import { parseOperatorEmails } from '#src/modules/operators/operator-emails.js';
import { parseStaffLinkKey } from '#src/modules/staff-links/staff-link-token.js';
import {
  anthropicAnswerModel,
  DEFAULT_ASK_MAX_TOKENS,
  DEFAULT_ASK_MODEL,
  DEFAULT_DRAFT_MODEL,
} from '#src/lib/answer-model.js';
import { supabaseAuthConfig } from '#src/lib/auth.js';
import { GOV_UK_BANK_HOLIDAYS_URL, govUkBankHolidaySource } from '#src/lib/bank-holiday-source.js';
import type { Clock } from '#src/lib/clock.js';
import { createDb } from '#src/lib/db.js';
import { smtpEmailSender } from '#src/lib/email-sender.js';

export function startServer(clock: Clock) {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error('DATABASE_URL is not set');

  const supabaseUrl = process.env.SUPABASE_URL;
  if (!supabaseUrl) throw new Error('SUPABASE_URL is not set');

  const staffLinkKey = process.env.STAFF_LINK_KEY;
  if (!staffLinkKey) throw new Error('STAFF_LINK_KEY is not set');

  const smtpUrl = process.env.SMTP_URL;
  if (!smtpUrl) throw new Error('SMTP_URL is not set');

  const emailFrom = process.env.EMAIL_FROM;
  if (!emailFrom) throw new Error('EMAIL_FROM is not set');

  const webUrl = process.env.WEB_URL;
  if (!webUrl) throw new Error('WEB_URL is not set');

  function wholeNumberAboveZero(name: string, fallback: number) {
    const value = Number(process.env[name] ?? fallback);
    if (!Number.isInteger(value) || value < 1) throw new Error(`${name} must be a whole number above 0`);
    return value;
  }

  const askMaxTokens = wholeNumberAboveZero('ASK_MAX_TOKENS', DEFAULT_ASK_MAX_TOKENS);

  const anthropicApiKey = process.env.ANTHROPIC_API_KEY;
  const answerModel = anthropicApiKey
    ? anthropicAnswerModel({
        apiKey: anthropicApiKey,
        model: process.env.ASK_MODEL ?? DEFAULT_ASK_MODEL,
        maxTokens: askMaxTokens,
        draftModel: process.env.DRAFT_MODEL ?? DEFAULT_DRAFT_MODEL,
        baseURL: process.env.ANTHROPIC_BASE_URL,
      })
    : null;

  const port = Number(process.env.PORT ?? 3000);
  const logger = pino({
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
    operatorEmails: parseOperatorEmails(process.env.OPERATOR_EMAILS),
    draftEnabled: process.env.DRAFT_ENABLED === 'true',
    draftSettings: {
      draftsPerMonth: wholeNumberAboveZero('DRAFT_PER_MONTH', defaultDraftSettings.draftsPerMonth),
      draftsPerTenMinutes: wholeNumberAboveZero('DRAFT_PER_10_MINUTES', defaultDraftSettings.draftsPerTenMinutes),
      proposalsPerDraft: defaultDraftSettings.proposalsPerDraft,
    },
    askSettings: {
      pingIntervalMs: defaultAskSettings.pingIntervalMs,
      questionsPerTenMinutes: wholeNumberAboveZero(
        'ASK_QUESTIONS_PER_10_MINUTES',
        defaultAskSettings.questionsPerTenMinutes,
      ),
      questionsPerDay: wholeNumberAboveZero('ASK_QUESTIONS_PER_DAY', defaultAskSettings.questionsPerDay),
    },
  }).listen(port, () => {
    logger.info({ port }, 'API listening');
  });
}
