import { randomBytes } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT, type CryptoKey } from 'jose';
import { pino } from 'pino';
import { createApp } from '#src/app.js';
import { defaultDraftSettings, type DraftSettings } from '#src/modules/draft/draft-settings.js';
import type { Prisma } from '#src/generated/prisma/client.js';
import { createDb, type Db } from '#src/lib/db.js';
import {
  NO_TOKENS_USED,
  type AnswerModel,
  type TokensUsed,
  type ToolCallOutcome,
  type ToolCallsRequest,
} from '#src/lib/answer-model.js';
import type { SourceMapSource } from '#src/lib/source-map-source.js';
import type { BankHolidayFetch, BankHolidaySource } from '#src/lib/bank-holiday-source.js';
import type { Email, EmailSender } from '#src/lib/email-sender.js';
import { workerDatabaseUrl } from './worker-database.js';

const ISSUER = 'http://auth.test/auth/v1';
const KEY_ID = 'test-key';
const WEB_URL = 'http://web.test';
const DEFAULT_NOW = '2026-01-05T12:00:00.000Z';
const BLOCKED_REQUEST_TIMEOUT_MS = 2000;
const PING_INTERVAL_MS = 50;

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
export type RotaLock = Awaited<ReturnType<TestApp['holdRotaLock']>>;
export type ShiftLock = Awaited<ReturnType<TestApp['holdShiftLock']>>;
type CompetingChange = (tx: Prisma.TransactionClient) => Promise<unknown>;

function createEmailOutbox() {
  const sent: Email[] = [];
  const failingAddresses = new Set<string>();
  const sender: EmailSender = {
    send(email) {
      if (failingAddresses.has(email.to)) {
        return Promise.resolve({ ok: false });
      }
      sent.push(email);
      return Promise.resolve({ ok: true });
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
    if (signal.aborted) {
      resolve();
      return;
    }
    signal.addEventListener('abort', () => resolve(), { once: true });
  });
}

type OwnerAction = () => Promise<unknown>;
type ScriptedTurn = unknown[];

function isOwnerAction(step: unknown): step is OwnerAction {
  return typeof step === 'function';
}

type ScriptedEnding = 'done' | 'fail' | 'wait-for-abort';

const SCRIPTED_DRAFT_MODEL = 'scripted-draft-model';
const SCRIPTED_TOKENS: TokensUsed = {
  inputTokens: 1200,
  outputTokens: 300,
  cacheReadTokens: 800,
  cacheWriteTokens: 400,
};

function createScriptedAnswerModel() {
  const toolCallRequests: ToolCallsRequest[] = [];
  const toolCallReplies: ToolCallOutcome[] = [];
  let toolCallTurns: ScriptedTurn[] = [];
  let toolCallEnding: ScriptedEnding = 'done';
  let finalReply: string | null = null;
  const model: AnswerModel = {
    draftModel: SCRIPTED_DRAFT_MODEL,
    async callTool(request) {
      toolCallRequests.push(request);
      if (request.signal.aborted) {
        return { ok: false, error: new Error('Request was aborted.'), usage: NO_TOKENS_USED };
      }
      for (const turn of toolCallTurns.slice(0, request.maxTurns)) {
        let isStopping = false;
        for (const input of turn) {
          if (isOwnerAction(input)) {
            await input();
            continue;
          }
          const reply = await request.onToolCall(input);
          toolCallReplies.push(reply);
          isStopping ||= reply.stop === true;
        }
        if (isStopping) {
          break;
        }
      }
      if (toolCallEnding === 'done') {
        return { ok: true, usage: SCRIPTED_TOKENS, reply: finalReply };
      }
      if (toolCallEnding === 'wait-for-abort') {
        await untilAborted(request.signal);
      }
      return { ok: false, error: new Error('The model stream broke'), usage: NO_TOKENS_USED };
    },
  };
  return {
    model,
    toolCallRequests,
    toolCallReplies,
    replyWith(reply: string) {
      finalReply = reply;
    },
    callToolWith(turns: ScriptedTurn[], then: ScriptedEnding = 'done') {
      toolCallTurns = turns;
      toolCallEnding = then;
    },
  };
}

type ServeArguments = { path: string; body: string };

function createScriptedWebMaps() {
  const maps = new Map<string, string>();
  const requested: string[] = [];
  const source: SourceMapSource = {
    fetchSourceMap(url) {
      requested.push(url.href);
      const body = maps.get(url.href);
      return Promise.resolve(body === undefined ? { ok: false } : { ok: true, body });
    },
  };
  return {
    source,
    requested: () => [...requested],
    serve({ path, body }: ServeArguments) {
      maps.set(new URL(path, WEB_URL).href, body);
    },
  };
}

function createScriptedGovUk() {
  let reply: BankHolidayFetch = { ok: false };
  let fetches = 0;
  const source: BankHolidaySource = {
    fetchBankHolidays() {
      fetches += 1;
      return Promise.resolve(reply);
    },
  };
  return {
    source,
    fetches: () => fetches,
    answerWith(body: unknown) {
      reply = { ok: true, body };
    },
    fail() {
      reply = { ok: false };
    },
  };
}

type StartTestAppArguments = {
  databaseUrl?: string;
  withAnswerModel?: boolean;
  draftEnabled?: boolean;
  draftLimits?: Partial<DraftSettings>;
  operatorEmails?: readonly string[];
};

export async function startTestApp({
  databaseUrl = workerDatabaseUrl(),
  withAnswerModel = true,
  draftEnabled = true,
  draftLimits = {},
  operatorEmails = [],
}: StartTestAppArguments = {}) {
  const { publicKey, privateKey } = await generateKeyPair('ES256');
  const publicJwk = { ...(await exportJWK(publicKey)), kid: KEY_ID, alg: 'ES256' };
  const db: Db = createDb(databaseUrl);
  const logLines: string[] = [];
  let now = new Date(DEFAULT_NOW);
  const outbox = createEmailOutbox();
  const answerModel = createScriptedAnswerModel();
  const govUk = createScriptedGovUk();
  const webMaps = createScriptedWebMaps();
  const unfinishedLocks = new Set<() => Promise<void>>();
  const app = createApp({
    db,
    clock: { now: () => new Date(now) },
    logger: pino(
      {},
      {
        write: (line: string) => {
          logLines.push(line);
        },
      },
    ),
    staffLinkKey: randomBytes(32),
    emailSender: outbox.sender,
    webUrl: WEB_URL,
    answerModel: withAnswerModel ? answerModel.model : null,
    bankHolidaySource: govUk.source,
    sourceMapSource: webMaps.source,
    draftEnabled,
    operatorEmails,
    draftSettings: { ...defaultDraftSettings, ...draftLimits },
    pingIntervalMs: PING_INTERVAL_MS,
    appVersion: 'test-version',
    authConfig: {
      keys: createLocalJWKSet({ keys: [publicJwk] }),
      issuer: ISSUER,
      audience: 'authenticated',
    },
  });
  const server = app.listen(0);
  await new Promise<void>((resolve) => server.once('listening', resolve));
  const { port } = server.address() as AddressInfo;
  const baseUrl = `http://localhost:${port}`;

  function signToken(user: TokenSubject, { key = privateKey, issuer = ISSUER, expiresAt = '1h' }: TokenOptions = {}) {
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
    if (bearer) {
      headers.authorization = `Bearer ${bearer}`;
    }
    const init: RequestInit = { method, headers, ...(signal && { signal }) };
    if (body !== undefined) {
      headers['content-type'] = 'application/json';
      init.body = typeof body === 'string' ? body : JSON.stringify(body);
    }
    return fetch(`${baseUrl}${path}`, init);
  }

  function nextResponseClose() {
    return new Promise<void>((resolve) => {
      server.once('request', (_req, res) => res.once('close', () => resolve()));
    });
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
        await (
          await changeReady
        )(tx);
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

    async function areQueriesQueuedBehindTheHolder(count: number) {
      const [{ queued }] = await db.$queryRaw<[{ queued: number }]>`
        WITH RECURSIVE queue(pid) AS (
          SELECT ${holderPid}::int
          UNION
          SELECT waiting.pid FROM pg_stat_activity waiting, queue
          WHERE waiting.wait_event_type = 'Lock' AND queue.pid = ANY(pg_blocking_pids(waiting.pid))
        )
        SELECT count(*)::int - 1 AS queued FROM queue`;
      return queued >= count;
    }

    async function waitUntil(isConditionMet: () => Promise<boolean>, failure: string) {
      const deadline = performance.now() + BLOCKED_REQUEST_TIMEOUT_MS;
      while (!(await isConditionMet())) {
        if (performance.now() > deadline) {
          throw new Error(`${failure} on the ${row} row lock in time`);
        }
        await new Promise((resolve) => setTimeout(resolve, 10));
      }
    }

    async function commitAfter(change: CompetingChange) {
      runChange(change);
      await transaction;
    }

    return {
      waitForBlockedRequest() {
        return waitUntil(isAQueryBlockedByTheHolder, 'No query waited');
      },
      commitAfter,
      async releaseInOrder(requests: (() => Promise<Response>)[]) {
        const responses: Promise<Response>[] = [];
        for (const send of requests) {
          responses.push(send());
          await waitUntil(
            () => areQueriesQueuedBehindTheHolder(responses.length),
            `Request ${responses.length} did not queue`,
          );
        }
        await commitAfter(() => Promise.resolve());
        return Promise.all(responses);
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

  function holdRotaLock(rotaId: string) {
    return holdRowLock('Rota', (tx) => tx.$queryRaw`SELECT 1 FROM rotas WHERE id = ${rotaId}::uuid FOR NO KEY UPDATE`);
  }

  function holdShiftLock(shiftId: string) {
    return holdRowLock(
      'Shift',
      (tx) => tx.$queryRaw`SELECT 1 FROM shifts WHERE id = ${shiftId}::uuid FOR NO KEY UPDATE`,
    );
  }

  function holdUserLock(userId: string) {
    return holdRowLock('User', (tx) => tx.$queryRaw`SELECT 1 FROM users WHERE id = ${userId}::uuid FOR NO KEY UPDATE`);
  }

  async function close() {
    await Promise.all([...unfinishedLocks].map((rollBack) => rollBack()));
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
    await db.$disconnect();
  }

  function setClock(instant: string) {
    now = new Date(instant);
  }

  function logs() {
    return logLines.join('');
  }

  return {
    app,
    db,
    outbox,
    answerModel,
    govUk,
    webMaps,
    webUrl: WEB_URL,
    logs,
    setClock,
    request,
    nextResponseClose,
    holdStaffMemberLock,
    holdVenueLock,
    holdUserLock,
    holdRotaLock,
    holdShiftLock,
    signToken,
    signTokenWithAnotherKey,
    signExpiredToken,
    close,
  };
}
