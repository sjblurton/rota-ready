import type { AddressInfo } from 'node:net';
import { createLocalJWKSet } from 'jose';
import express from 'express';
import { pino } from 'pino';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { handleUnexpectedError } from '#src/lib/http-errors.js';
import { createDb, type Db } from '#src/lib/db.js';
import { refuse } from '#src/lib/service-result.js';
import { createNewErrorAlerter } from '#src/modules/error-records/new-error-alert/create-new-error-alerter.js';
import { createApiErrorRecorder } from '#src/modules/error-records/api-error-recorder.js';
import { workerDatabaseUrl } from '#test/worker-database.js';
import { accessGuards } from '#src/contracts/checks/access.js';
import { endpointRouter, type Endpoint } from '#src/contracts/endpoint.js';
import { recordFinders } from '#src/contracts/checks/records.js';

function publicEndpoint(path: string, errors: Endpoint['contract']['errors'], code: 'draft_in_progress'): Endpoint {
  return {
    contract: { method: 'get', path, access: 'public', summary: 'Test', response: { status: 204 }, errors },
    handler: () => Promise.resolve(refuse(code)),
  };
}

const THROWN_MESSAGE = 'No record 2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a after 42 tries';

function throwingEndpoint(): Endpoint {
  return {
    contract: {
      method: 'get',
      path: '/throws',
      access: 'public',
      summary: 'Test',
      response: { status: 204 },
      errors: {},
    },
    handler: () => Promise.reject(new Error(THROWN_MESSAGE)),
  };
}

describe('recording an error code the endpoint contract does not list', () => {
  let db: Db;
  let server: ReturnType<ReturnType<typeof express>['listen']>;
  let baseUrl: string;

  beforeEach(async () => {
    db = createDb(workerDatabaseUrl());
    await db.errorGroup.deleteMany();
    const clock = { now: () => new Date('2026-12-01T09:00:00Z') };
    const logger = pino({ level: 'silent' });
    const recordApiFailure = createApiErrorRecorder({
      db,
      clock,
      logger,
      appVersion: 'v1',
      alertNewError: createNewErrorAlerter({
        emailSender: { send: () => Promise.resolve({ ok: true }) },
        operatorEmails: [],
        webUrl: 'http://web.test',
        clock,
        logger,
      }),
    });
    const router = endpointRouter(
      [
        {
          tag: 'Test',
          endpoints: [
            throwingEndpoint(),
            publicEndpoint('/unlisted', {}, 'draft_in_progress'),
            publicEndpoint('/listed', { draft_in_progress: 409 }, 'draft_in_progress'),
          ],
        },
      ],
      {
        guards: accessGuards({
          db,
          authConfig: { keys: createLocalJWKSet({ keys: [] }), issuer: 'http://auth.test', audience: 'authenticated' },
          operatorEmails: [],
        }),
        finders: recordFinders({ db }),
        pingIntervalMs: 1000,
        recordApiFailure,
      },
    );
    server = express().use(router).use(handleUnexpectedError(recordApiFailure)).listen(0);
    baseUrl = `http://127.0.0.1:${String((server.address() as AddressInfo).port)}`;
  });

  afterEach(async () => {
    await db.errorGroup.deleteMany();
    server.close();
    await db.$disconnect();
  });

  describe('when a 4xx code the contract does not list is returned', () => {
    beforeEach(async () => {
      await fetch(`${baseUrl}/unlisted`);
      await vi.waitFor(async () => expect(await db.errorGroup.count()).toBe(1));
    });

    it('records it as an API error for the route, named by its code', async () => {
      expect(await db.errorGroup.findMany()).toMatchObject([
        { source: 'api', message: 'draft_in_progress', screen: 'GET /unlisted' },
      ]);
    });
  });

  describe('when a 4xx code the contract lists is returned, then one it does not', () => {
    let response: Response;

    beforeEach(async () => {
      response = await fetch(`${baseUrl}/listed`);
      await fetch(`${baseUrl}/unlisted`);
      await vi.waitFor(async () => expect(await db.errorGroup.count()).toBeGreaterThan(0));
    });

    it('responds with the listed status', () => {
      expect(response.status).toBe(409);
    });

    it('records only the unlisted one', async () => {
      expect(await db.errorGroup.findMany()).toMatchObject([{ screen: 'GET /unlisted' }]);
    });
  });

  describe('when a handler throws a message that holds an id and a number', () => {
    beforeEach(async () => {
      await fetch(`${baseUrl}/throws`);
      await vi.waitFor(async () => expect(await db.errorGroup.count()).toBe(1));
    });

    it('groups it by the message with them taken out', async () => {
      expect(await db.errorGroup.findMany()).toMatchObject([{ message: 'No record :id after # tries' }]);
    });
  });
});
