import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Db } from '#src/lib/db.js';
import { findStaffMemberByTokenHash } from '#src/modules/staff-links/staff-link-data.js';
import { hashStaffLinkToken } from '#src/modules/staff-links/staff-link-token.js';
import {
  createActiveStaffMember,
  createPublishedRotaFor,
  createShift,
  createUser,
  createVenueFor,
  firstDepartmentPath,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';
import { createRespondToShiftService } from '#src/routes/staff-links/respond-to-shift/respond-to-shift-service.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const WEEK_START = '2026-11-16';
const WEDNESDAY_NOON = '2026-11-18T12:00:00.000Z';
const NINE_TO_FIVE = {
  startsAt: '2026-11-19T09:00:00.000Z',
  endsAt: '2026-11-19T17:00:00.000Z',
  untilClose: false,
};

type AnyFunction = (...callArguments: unknown[]) => unknown;

function afterEveryCommit(db: Db, action: () => Promise<void>): Db {
  return new Proxy(db, {
    get(target, property) {
      const value: unknown = Reflect.get(target, property, target);
      if (typeof value !== 'function') {
        return value;
      }
      const method = value as AnyFunction;
      if (property !== '$transaction') {
        return method.bind(target);
      }
      return async (...callArguments: unknown[]) => {
        const result = await method.apply(target, callArguments);
        await action();
        return result;
      };
    },
  });
}

describe('answering a Shift while the Owner reassigns it to a colleague and sends updates', () => {
  let app: TestApp;
  let reply: Awaited<ReturnType<ReturnType<typeof createRespondToShiftService>>>;

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock(WEDNESDAY_NOON);
    await createUser(app.db, OWNER);
    const venue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown', timeZone: 'Europe/London' });
    const sam = await createActiveStaffMember(app.db, venue.id, {
      name: 'Sam Jones',
      role: 'Kitchen',
      email: 'sam@example.com',
      phone: null,
    });
    const jo = await createActiveStaffMember(app.db, venue.id, {
      name: 'Jo Bloggs',
      role: 'Kitchen',
      email: 'jo@example.com',
      phone: null,
    });
    const link = await app.request('GET', `/api/venues/${venue.id}/staff-members/${sam.id}/staff-link`, { as: OWNER });
    const { token } = (await link.json()) as { token: string };
    const published = await createPublishedRotaFor(app.db, { venueId: venue.id, weekStart: WEEK_START });
    const shift = await createShift(app.db, { rota: published, staffMemberId: sam.id, ...NINE_TO_FIVE });
    const rotaPath = `${await firstDepartmentPath(app.db, venue.id)}/rotas/${WEEK_START}`;
    const reassignToJoAndSend = async () => {
      await app.request('PATCH', `${rotaPath}/shifts/${shift.id}`, {
        as: OWNER,
        body: { staffMemberId: jo.id, ...NINE_TO_FIVE, notes: 'Jo only: ring the supplier' },
      });
      await app.request('POST', `${rotaPath}/send-updates`, { as: OWNER });
    };
    const linked = await findStaffMemberByTokenHash(app.db, hashStaffLinkToken(token));
    if (!linked) {
      throw new Error('the Staff Link did not resolve');
    }
    const service = createRespondToShiftService({
      db: afterEveryCommit(app.db, reassignToJoAndSend),
      clock: { now: () => new Date(WEDNESDAY_NOON) },
    });
    reply = await service(linked, shift.id, { response: 'confirmed', shown: NINE_TO_FIVE });
  });

  afterEach(() => app.close());

  it("never carries Jo's notes in the reply to Sam", () => {
    expect(JSON.stringify(reply)).not.toContain('ring the supplier');
  });

  it('replies with the Shift Sam answered', () => {
    expect(reply).toMatchObject({ ok: true, shift: { response: 'confirmed', notes: null } });
  });
});
