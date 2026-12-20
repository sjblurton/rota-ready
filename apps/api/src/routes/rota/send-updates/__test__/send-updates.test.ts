import { plan } from '@rota-ready/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createRotaFor,
  createShift,
  createUser,
  createVenueFor,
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

async function rotaPath(db: Db, venueId: string) {
  return `${await firstDepartmentPath(db, venueId)}/rotas/${WEEK_START}`;
}

type SendUpdatesPathArguments = { venueId: string; weekStart?: string };

async function sendUpdatesPath(db: Db, { venueId, weekStart = WEEK_START }: SendUpdatesPathArguments) {
  return `${await firstDepartmentPath(db, venueId)}/rotas/${weekStart}/send-updates`;
}

describe('POST /api/venues/:venueId/departments/:departmentId/rotas/:weekStart/send-updates', () => {
  let app: TestApp;
  let response: Response;
  let ownVenue: { id: string };
  let otherVenue: { id: string };

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock('2026-11-14T10:00:00.000Z');
    await createUser(app.db, OWNER);
    await createUser(app.db, OTHER_OWNER);
    ownVenue = await createVenueFor(app.db, OWNER.id, {
      name: 'The Crown',
      timeZone: 'Europe/London',
      plan: plan.free,
    });
    otherVenue = await createVenueFor(app.db, OTHER_OWNER.id, {
      name: 'The Anchor',
      timeZone: 'Europe/London',
    });
  });

  afterEach(() => app.close());

  describe('when no token is sent', () => {
    beforeEach(async () => {
      response = await app.request('POST', await sendUpdatesPath(app.db, { venueId: ownVenue.id }));
    });

    it('responds with 401', () => {
      expect(response.status).toBe(401);
    });
  });

  describe('when the Week start is not a Monday', () => {
    beforeEach(async () => {
      response = await app.request(
        'POST',
        await sendUpdatesPath(app.db, { venueId: ownVenue.id, weekStart: '2026-11-17' }),
        { as: OWNER },
      );
    });

    it('responds with 404', () => {
      expect(response.status).toBe(404);
    });
  });

  describe('when the Rota is still a Draft', () => {
    beforeEach(async () => {
      const sam = await createActiveStaffMember(app.db, ownVenue.id, SAM);
      const draft = await createRotaFor(app.db, { venueId: ownVenue.id, weekStart: WEEK_START });
      await createShift(app.db, { rota: draft, staffMemberId: sam.id, ...MONDAY_9_TO_5 });
      response = await app.request('POST', await sendUpdatesPath(app.db, { venueId: ownVenue.id }), { as: OWNER });
    });

    it('responds with 409 and the rota_not_published code', async () => {
      expect([response.status, await response.json()]).toEqual([409, { code: 'rota_not_published' }]);
    });

    it('sends no email', () => {
      expect(app.outbox.sent).toEqual([]);
    });
  });

  describe('when a member of another venue requests it, and that venue is on Pro', () => {
    beforeEach(async () => {
      await moveVenueToPro(app.db, otherVenue.id);
      const pat = await createActiveStaffMember(app.db, otherVenue.id, SAM);
      const rota = await createRotaFor(app.db, { venueId: otherVenue.id, weekStart: WEEK_START });
      const shift = await createShift(app.db, { rota, staffMemberId: pat.id, ...MONDAY_9_TO_5 });
      await app.request('POST', `${await rotaPath(app.db, otherVenue.id)}/publish`, { as: OTHER_OWNER });
      await app.db.shift.update({
        where: { id: shift.id },
        data: { startsAt: new Date(MONDAY_10_TO_5.startsAt) },
      });
      app.outbox.sent.length = 0;
      response = await app.request('POST', await sendUpdatesPath(app.db, { venueId: otherVenue.id }), { as: OWNER });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });

    it('sends no email', () => {
      expect(app.outbox.sent).toEqual([]);
    });
  });
});
