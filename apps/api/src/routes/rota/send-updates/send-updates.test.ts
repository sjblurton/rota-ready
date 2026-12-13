import { plan, type SendUpdatesResult } from '@rota-ready/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createRotaFor,
  createShift,
  createUser,
  createVenueFor,
  moveVenueToPreview,
  moveVenueToPro,
  firstDepartmentPath,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';
import type { Db } from '#src/lib/db.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const OTHER_OWNER = {
  id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c',
  email: 'other@example.com',
};
const WEEK_START = '2026-11-16';
const SAM = { name: 'Sam Jones', role: 'Kitchen', email: 'sam@example.com', phone: null };
const MONDAY_9_TO_5 = { startsAt: '2026-11-16T09:00:00.000Z', endsAt: '2026-11-16T17:00:00.000Z' };
const MONDAY_10_TO_5 = { startsAt: '2026-11-16T10:00:00.000Z', endsAt: '2026-11-16T17:00:00.000Z' };

async function rotaPath(db: Db, venue: { id: string }) {
  return `${await firstDepartmentPath(db, venue)}/rotas/${WEEK_START}`;
}

async function sendUpdatesPath(db: Db, venue: { id: string }, weekStart = WEEK_START) {
  return `${await firstDepartmentPath(db, venue)}/rotas/${weekStart}/send-updates`;
}

type OwnerNotifiesSendUpdatesResult = Extract<SendUpdatesResult, { notifiedBy: 'owner' }>;

function namesIn({ staffMembers }: OwnerNotifiesSendUpdatesResult) {
  return staffMembers.map(({ name }) => name);
}

describe('POST /api/venues/:venueId/departments/:departmentId/rotas/:weekStart/send-updates', () => {
  let app: TestApp;
  let response: Response;
  let ownVenue: { id: string };
  let otherVenue: { id: string };

  async function shiftPath(shift: { id: string }) {
    return `${await rotaPath(app.db, ownVenue)}/shifts/${shift.id}`;
  }

  async function moveShift(shift: { id: string }, body: object) {
    return app.request('PATCH', await shiftPath(shift), { as: OWNER, body });
  }

  async function publish(venue: { id: string }) {
    await app.request('POST', `${await rotaPath(app.db, venue)}/publish`, { as: OWNER });
    app.outbox.sent.length = 0;
  }

  async function sendUpdates(venue = ownVenue) {
    response = await app.request('POST', await sendUpdatesPath(app.db, venue), { as: OWNER });
    return (await response.json()) as OwnerNotifiesSendUpdatesResult;
  }

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock('2026-11-14T10:00:00.000Z');
    await createUser(app.db, OWNER);
    await createUser(app.db, OTHER_OWNER);
    ownVenue = await createVenueFor(app.db, OWNER, {
      name: 'The Crown',
      timeZone: 'Europe/London',
      plan: plan.free,
    });
    otherVenue = await createVenueFor(app.db, OTHER_OWNER, {
      name: 'The Anchor',
      timeZone: 'Europe/London',
    });
  });

  afterEach(() => app.close());

  describe('when no token is sent', () => {
    beforeEach(async () => {
      response = await app.request('POST', await sendUpdatesPath(app.db, ownVenue));
    });

    it('responds with 401', () => {
      expect(response.status).toBe(401);
    });
  });

  describe('when the Week start is not a Monday', () => {
    beforeEach(async () => {
      response = await app.request('POST', await sendUpdatesPath(app.db, ownVenue, '2026-11-17'), { as: OWNER });
    });

    it('responds with 404', () => {
      expect(response.status).toBe(404);
    });
  });

  describe('when the Rota is still a Draft', () => {
    beforeEach(async () => {
      const sam = await createActiveStaffMember(app.db, ownVenue, SAM);
      const draft = await createRotaFor(app.db, ownVenue, WEEK_START);
      await createShift(app.db, draft, sam, MONDAY_9_TO_5);
      response = await app.request('POST', await sendUpdatesPath(app.db, ownVenue), { as: OWNER });
    });

    it('responds with 409 and the rota_not_published code', async () => {
      expect([response.status, await response.json()]).toEqual([409, { code: 'rota_not_published' }]);
    });

    it('sends no email', () => {
      expect(app.outbox.sent).toEqual([]);
    });
  });

  describe("when the Venue is on Preview and Sam's Published Monday Shift moves an hour later", () => {
    let sam: { id: string };
    let result: OwnerNotifiesSendUpdatesResult;

    beforeEach(async () => {
      await moveVenueToPreview(app.db, ownVenue);
      sam = await createActiveStaffMember(app.db, ownVenue, SAM);
      const rota = await createRotaFor(app.db, ownVenue, WEEK_START);
      const samsMonday = await createShift(app.db, rota, sam, MONDAY_9_TO_5);
      await publish(ownVenue);
      await moveShift(samsMonday, { staffMemberId: sam.id, ...MONDAY_10_TO_5 });
      result = await sendUpdates();
    });

    it('responds with 200 and Sam for the Owner to notify, as on Free', () => {
      expect([response.status, result.notifiedBy, namesIn(result)]).toEqual([200, 'owner', [SAM.name]]);
    });

    it('sends no email', () => {
      expect(app.outbox.sent).toEqual([]);
    });
  });

  describe('when a member of another venue requests it, and that venue is on Pro', () => {
    beforeEach(async () => {
      await moveVenueToPro(app.db, otherVenue);
      const pat = await createActiveStaffMember(app.db, otherVenue, SAM);
      const rota = await createRotaFor(app.db, otherVenue, WEEK_START);
      const shift = await createShift(app.db, rota, pat, MONDAY_9_TO_5);
      await app.request('POST', `${await rotaPath(app.db, otherVenue)}/publish`, { as: OTHER_OWNER });
      await app.db.shift.update({
        where: { id: shift.id },
        data: { startsAt: new Date(MONDAY_10_TO_5.startsAt) },
      });
      app.outbox.sent.length = 0;
      response = await app.request('POST', await sendUpdatesPath(app.db, otherVenue), { as: OWNER });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });

    it('sends no email', () => {
      expect(app.outbox.sent).toEqual([]);
    });
  });
});
