import { draftEventName } from '@rota-ready/shared';
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from 'jose';
import { pino } from 'pino';
import { z } from 'zod';
import { createApp } from '#src/app.js';
import { scriptLog } from '#src/dev-tools/script-logger/script-logger.js';
import { NO_TOKENS_USED, type AnswerModel, type TokensUsed } from '#src/lib/answer-model.js';
import type { Db } from '#src/lib/db.js';
import { defaultDraftSettings } from '#src/modules/draft/draft-settings.js';
import type { SeedOwner } from '#src/ready-made-venue/seeder.js';

const ISSUER = 'http://fairness.local/auth/v1';
const AUDIENCE = 'authenticated';
const LOCAL_WEB_URL = 'http://fairness.local';

const errorLineSchema = z.object({ msg: z.string(), err: z.object({ message: z.string() }).optional() });

const logger = pino(
  { level: 'error' },
  {
    write(line: string) {
      const parsed: unknown = JSON.parse(line);
      const { msg, err } = errorLineSchema.parse(parsed);
      scriptLog.error(err ? `${msg}: ${err.message}` : msg);
    },
  },
);

const addressSchema = z.object({ port: z.number() });

const reasonSchema = z.object({ code: z.string() });

const skippedSchema = z.object({
  staffMember: z.string().nullable(),
  date: z.string().nullable(),
  start: z.string().nullable(),
  end: z.string().nullable(),
  role: z.string().nullable(),
  reasons: z.array(reasonSchema),
});

function eventOf(frame: string) {
  const name = /^event: (.*)$/m.exec(frame)?.[1];
  const data = /^data: (.*)$/m.exec(frame)?.[1];
  if (!name || !data) {
    return [];
  }
  const parsed: unknown = JSON.parse(data);
  return [{ name, data: parsed }];
}

function eventsOf(body: string) {
  return body.split('\n\n').flatMap(eventOf);
}

type DraftThroughTheRouteArguments = {
  db: Db;
  answerModel: AnswerModel;
  now: Date;
  owner: SeedOwner;
  venueId: string;
  departmentId: string;
  weekStart: string;
  staffLinkKey: Buffer;
};

export async function draftThroughTheRoute({
  db,
  answerModel,
  now,
  owner,
  venueId,
  departmentId,
  weekStart,
  staffLinkKey,
}: DraftThroughTheRouteArguments) {
  const { publicKey, privateKey } = await generateKeyPair('ES256');
  const keys = createLocalJWKSet({ keys: [{ ...(await exportJWK(publicKey)), alg: 'ES256' }] });
  let tokens: TokensUsed = NO_TOKENS_USED;
  const app = createApp({
    db,
    clock: { now: () => now },
    logger,
    staffLinkKey,
    webUrl: LOCAL_WEB_URL,
    emailSender: { send: () => Promise.resolve({ ok: false }) },
    bankHolidaySource: { fetchBankHolidays: () => Promise.resolve({ ok: false }) },
    sourceMapSource: { fetchSourceMap: () => Promise.resolve({ ok: false }) },
    answerModel: {
      draftModel: answerModel.draftModel,
      async callTool(request) {
        const ending = await answerModel.callTool(request);
        tokens = ending.usage;
        return ending;
      },
    },
    draftEnabled: true,
    draftSettings: defaultDraftSettings,
    pingIntervalMs: 15_000,
    operatorEmails: [],
    appVersion: 'draft-fairness',
    authConfig: { keys, issuer: ISSUER, audience: AUDIENCE },
  });
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', resolve));
  const token = await new SignJWT({ email: owner.email })
    .setProtectedHeader({ alg: 'ES256' })
    .setSubject(owner.id)
    .setIssuer(ISSUER)
    .setAudience(AUDIENCE)
    .setExpirationTime('1h')
    .sign(privateKey);
  const { port } = addressSchema.parse(server.address());
  const response = await fetch(
    `http://127.0.0.1:${String(port)}/api/venues/${venueId}/departments/${departmentId}/rotas/${weekStart}/draft`,
    {
      method: 'POST',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify({ instructions: null }),
    },
  );
  const body = await response.text();
  server.closeAllConnections();
  server.close();
  const events = eventsOf(body);
  if (
    !response.ok ||
    events.every(({ name }) => name !== draftEventName.done && name !== draftEventName.stopped_early)
  ) {
    throw new Error(`The draft did not finish: ${String(response.status)} ${body.slice(-500)}`);
  }
  const skipped = events
    .filter(({ name }) => name === draftEventName.skipped)
    .map(({ data }) => skippedSchema.parse(data))
    .map(
      ({ staffMember, date, start, end, role, reasons }) =>
        `${date ?? '?'} ${start ?? '?'}-${end ?? '?'} ${role ?? '?'}, ${staffMember ?? '?'}: ${reasons.map(({ code }) => code).join(', ')}`,
    );
  return { skipped, tokens };
}

export const scriptedAnswerModel: AnswerModel = {
  draftModel: 'scripted-model',
  async callTool({ prompt, onToolCall }) {
    const date = /^- .*\((\d{4}-\d{2}-\d{2})\): open/m.exec(prompt)?.[1];
    for (const staffMember of ['s1', 's2', 's3', 's4', 's5', 's6', 's7']) {
      await onToolCall({ staff_member: staffMember, date, start: '14:00', end: 'close', role: 'Chef' });
    }
    return { ok: true, usage: NO_TOKENS_USED, reply: null };
  },
};
