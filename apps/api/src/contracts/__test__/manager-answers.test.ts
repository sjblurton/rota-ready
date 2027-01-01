import type { AddressInfo } from 'node:net';
import express from 'express';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { memberRole, type MemberRole } from '@rota-ready/shared';
import type { AccessGuards } from '#src/contracts/checks/access.js';
import type { RecordFinders } from '#src/contracts/checks/records.js';
import { answerSchemaFor, endpointRouter } from '#src/contracts/endpoint.js';

const OWNERS = z.object({ name: z.string(), phone: z.string() });
const MANAGERS = z.object({ name: z.string() });
const ANSWER = { name: 'Sam Jones', phone: '07700 900123' };

describe('when a contract has a schema of its own for a Manager', () => {
  const response = { status: 200, schema: OWNERS, managerSchema: MANAGERS } as const;

  it('answers a Manager with that one', () => {
    expect(answerSchemaFor(response, memberRole.manager)).toBe(MANAGERS);
  });

  it("answers the Owner with the Owner's", () => {
    expect(answerSchemaFor(response, memberRole.owner)).toBe(OWNERS);
  });
});

describe("when a handler sends a field the Manager's schema does not name", () => {
  let server: ReturnType<ReturnType<typeof express>['listen']>;
  let role: MemberRole;

  async function answer() {
    const { port } = server.address() as AddressInfo;
    return (await fetch(`http://127.0.0.1:${port}/answer`)).json();
  }

  beforeEach(() => {
    const guards = { venueEditor: () => Promise.resolve({ ok: true, context: { role } }) };
    const router = endpointRouter(
      [
        {
          tag: 'Test',
          endpoints: [
            {
              contract: {
                method: 'get',
                path: '/answer',
                access: 'venueEditor',
                summary: 'Test',
                response: { status: 200, schema: OWNERS, managerSchema: MANAGERS },
                errors: {},
              },
              handler: () => Promise.resolve({ ok: true, body: ANSWER }),
            },
          ],
        },
      ],
      {
        guards: guards as unknown as AccessGuards,
        finders: {} as RecordFinders,
        pingIntervalMs: 1000,
        recordApiFailure: () => {},
      },
    );
    server = express().use(router).listen(0);
  });

  afterEach(() => server.close());

  describe('when a Manager asks', () => {
    let body: unknown;

    beforeEach(async () => {
      role = memberRole.manager;
      body = await answer();
    });

    it('never sends them that field', () => {
      expect(body).toEqual({ name: 'Sam Jones' });
    });
  });

  describe('when the Owner asks', () => {
    let body: unknown;

    beforeEach(async () => {
      role = memberRole.owner;
      body = await answer();
    });

    it('sends it', () => {
      expect(body).toEqual(ANSWER);
    });
  });
});
