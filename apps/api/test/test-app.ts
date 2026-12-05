import { randomBytes } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT, type CryptoKey } from 'jose';
import { pino } from 'pino';
import { createApp } from '#src/app.js';
import { defaultAskSettings, type AskSettings } from '#src/features/rota/ask-settings.js';
import type { Prisma } from '#src/generated/prisma/client.js';
import { createDb, type Db } from '#src/lib/db.js';
import type { AnswerModel, AnswerRequest, ToolCallOutcome, ToolCallsRequest } from '#src/lib/answer-model.js';
import type { Email, EmailSender } from '#src/lib/email-sender.js';
import { workerDatabaseUrl } from './worker-database.js';

const ISSUER = 'http://auth.test/auth/v1';
const KEY_ID = 'test-key';
const WEB_URL = 'http://web.test';
const DEFAULT_NOW = '2026-01-05T12:00:00.000Z';
const BLOCKED_REQUEST_TIMEOUT_MS = 2_000;
const ASK_PING_INTERVAL_MS = 50;

interface TokenSubject {
  id: string;
  email: string;
}

interface TokenOptions {
  key?: CryptoKey;
  issuer?: string;
  expiresAt?: string | number;
}

interface RequestOptions {
  as?: TokenSubject;
  token?: string;
  body?: string | object | undefined;
  signal?: AbortSignal;
}

export type TestApp = Awaited<ReturnType<typeof startTestApp>>;
export type StaffMemberLock = Awaited<ReturnType<TestApp['holdStaffMemberLock']>>;
export type VenueLock = Awaited<ReturnType<TestApp['holdVenueLock']>>;
export type UserLock = Awaited<ReturnType<TestApp['holdUserLock']>>;
type CompetingChange = (tx: Prisma.TransactionClient) => Promise<unknown>;

function createEmailOutbox() {
  const sent: Email[] = [];
  const failingAddresses = new Set<string>();
  const sender: EmailSender = {
    async send(email) {
      if (failingAddresses.has(email.to)) return { ok: false };
      sent.push(email);
      return { ok: true };
    },
  };
  return {
    sender,
    sent,
    failFor(address: string) {
      failingAddresses.add(address);
    },
  };
}

function untilAborted(signal: AbortSignal) {
  return new Promise<void>((resolve) => {
    if (signal.aborted) return resolve();
    signal.addEventListener('abort', () => resolve(), { once: true });
  });
}

type ScriptedEnding = 'done' | 'fail' | 'wait-for-abort';

function createScriptedAnswerModel() {
  const requests: AnswerRequest[] = [];
  const toolCallRequests: ToolCallsRequest[] = [];
  const toolCallReplies: ToolCallOutcome[] = [];
  let chunks = ['Sam Jones is working.'];
  let ending: ScriptedEnding = 'done';
  let toolCallTurns: unknown[][] = [];
  let toolCallEnding: ScriptedEnding = 'done';
  const model: AnswerModel = {
    async *streamAnswer(request) {
      requests.push(request);
      for (const chunk of chunks) yield chunk;
      if (ending === 'fail') throw new Error('The model stream broke');
      if (ending === 'wait-for-abort') await untilAborted(request.signal);
    },
    async callTool(request) {
      toolCallRequests.push(request);
      for (const turn of toolCallTurns.slice(0, request.maxTurns)) {
        for (const input of turn) toolCallReplies.push(await request.onToolCall(input));
      }
      if (toolCallEnding === 'done') return { ok: true };
      if (toolCallEnding === 'wait-for-abort') await untilAborted(request.signal);
      return { ok: false, error: new Error('The model stream broke') };
    },
  };
  return {
    model,
    requests,
    toolCallRequests,
    toolCallReplies,
    callToolWith(turns: unknown[][], then: ScriptedEnding = 'done') {
      toolCallTurns = turns;
      toolCallEnding = then;
    },
    answerWith(answerChunks: string[]) {
      chunks = answerChunks;
      ending = 'done';
    },
    failAfter(answerChunks: string[]) {
      chunks = answerChunks;
      ending = 'fail';
    },
    waitForAbortAfter(answerChunks: string[]) {
      chunks = answerChunks;
      ending = 'wait-for-abort';
    },
  };
}

export async function startTestApp({
  databaseUrl = workerDatabaseUrl(),
  withAnswerModel = true,
  askLimits = {},
}: {
  databaseUrl?: string;
  withAnswerModel?: boolean;
  askLimits?: Partial<Pick<AskSettings, 'questionsPerTenMinutes' | 'questionsPerDay'>>;
} = {}) {
  const { publicKey, privateKey } = await generateKeyPair('ES256');
  const publicJwk = { ...(await exportJWK(publicKey)), kid: KEY_ID, alg: 'ES256' };
  const db: Db = createDb(databaseUrl);
  const logLines: string[] = [];
  let now = new Date(DEFAULT_NOW);
  const outbox = createEmailOutbox();
  const answerModel = createScriptedAnswerModel();
  const unfinishedLocks = new Set<() => Promise<void>>();
  const server = createApp({
    db,
    clock: { now: () => new Date(now) },
    logger: pino({}, { write: (line: string) => logLines.push(line) }),
    staffLinkKey: randomBytes(32),
    emailSender: outbox.sender,
    webUrl: WEB_URL,
    answerModel: withAnswerModel ? answerModel.model : null,
    askSettings: { ...defaultAskSettings, ...askLimits, pingIntervalMs: ASK_PING_INTERVAL_MS },
    authConfig: {
      keys: createLocalJWKSet({ keys: [publicJwk] }),
      issuer: ISSUER,
      audience: 'authenticated',
    },
  }).listen(0);
  await new Promise<void>((resolve) => server.once('listening', resolve));
  const { port } = server.address() as AddressInfo;
  const baseUrl = `http://localhost:${port}`;

  function signToken(
    user: TokenSubject,
    { key = privateKey, issuer = ISSUER, expiresAt = '1h' }: TokenOptions = {},
  ) {
    return new SignJWT({ email: user.email, role: 'authenticated' })
      .setProtectedHeader({ alg: 'ES256', kid: KEY_ID })
      .setSubject(user.id)
      .setIssuer(issuer)
      .setAudience('authenticated')
      .setIssuedAt()
      .setExpirationTime(expiresAt)
      .sign(key);
  }

  async function signTokenWithAnotherKey(user: TokenSubject) {
    const { privateKey: otherKey } = await generateKeyPair('ES256');
    return signToken(user, { key: otherKey });
  }

  function signExpiredToken(user: TokenSubject) {
    const oneMinuteAgo = Math.floor(Date.now() / 1000) - 60;
    return signToken(user, { expiresAt: oneMinuteAgo });
  }

  async function request(
    method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
    path: string,
    { as, token, body, signal }: RequestOptions = {},
  ) {
    const headers: Record<string, string> = {};
    const bearer = token ?? (as && (await signToken(as)));
    if (bearer) headers.authorization = `Bearer ${bearer}`;
    const init: RequestInit = { method, headers, ...(signal && { signal }) };
    if (body !== undefined) {
      headers['content-type'] = 'application/json';
      init.body = typeof body === 'string' ? body : JSON.stringify(body);
    }
    return fetch(`${baseUrl}${path}`, init);
  }

  async function holdRowLock(row: string, lockRow: (tx: Prisma.TransactionClient) => Promise<unknown>) {
    let lockTaken!: (holderPid: number) => void;
    const locked = new Promise<number>((resolve) => (lockTaken = resolve));
    let runChange!: (change: CompetingChange) => void;
    const changeReady = new Promise<CompetingChange>((resolve) => (runChange = resolve));
    const transaction = db.$transaction(
      async (tx) => {
        await lockRow(tx);
        const [{ pid }] = await tx.$queryRaw<[{ pid: number }]>`SELECT pg_backend_pid() AS pid`;
        lockTaken(pid);
        await (await changeReady)(tx);
      },
      { timeout: 10_000 },
    );
    const rolledBack = transaction.catch(() => undefined);
    unfinishedLocks.add(async () => {
      runChange(() => Promise.reject(new Error('rolled back when the test app closed')));
      await rolledBack;
    });
    const holderPid = await Promise.race([locked, transaction.then(() => locked)]);

    async function isAQueryBlockedByTheHolder() {
      const rows = await db.$queryRaw<unknown[]>`
        SELECT 1 FROM pg_stat_activity
        WHERE wait_event_type = 'Lock' AND ${holderPid}::int = ANY(pg_blocking_pids(pid))`;
      return rows.length > 0;
    }

    return {
      async waitForBlockedRequest() {
        const deadline = performance.now() + BLOCKED_REQUEST_TIMEOUT_MS;
        while (!(await isAQueryBlockedByTheHolder())) {
          if (performance.now() > deadline) {
            throw new Error(`No query waited on the ${row} row lock in time`);
          }
          await new Promise((resolve) => setTimeout(resolve, 10));
        }
      },
      async commitAfter(change: CompetingChange) {
        runChange(change);
        await transaction;
      },
    };
  }

  function holdStaffMemberLock(staffMemberId: string) {
    return holdRowLock(
      'Staff Member',
      (tx) => tx.$queryRaw`SELECT 1 FROM staff_members WHERE id = ${staffMemberId}::uuid FOR NO KEY UPDATE`,
    );
  }

  function holdVenueLock(venueId: string) {
    return holdRowLock(
      'Venue',
      (tx) => tx.$queryRaw`SELECT 1 FROM venues WHERE id = ${venueId}::uuid FOR NO KEY UPDATE`,
    );
  }

  function holdUserLock(userId: string) {
    return holdRowLock(
      'User',
      (tx) => tx.$queryRaw`SELECT 1 FROM users WHERE id = ${userId}::uuid FOR NO KEY UPDATE`,
    );
  }

  async function close() {
    await Promise.all([...unfinishedLocks].map((rollBack) => rollBack()));
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );
    await db.$disconnect();
  }

  function setClock(instant: string) {
    now = new Date(instant);
  }

  function logs() {
    return logLines.join('');
  }

  return {
    db,
    outbox,
    answerModel,
    webUrl: WEB_URL,
    logs,
    setClock,
    request,
    holdStaffMemberLock,
    holdVenueLock,
    holdUserLock,
    signToken,
    signTokenWithAnotherKey,
    signExpiredToken,
    close,
  };
}
