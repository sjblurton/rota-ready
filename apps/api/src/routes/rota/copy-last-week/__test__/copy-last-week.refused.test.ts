import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { RotaStatus } from '#src/generated/prisma/client.js';
import {
  createActiveStaffMember,
  createRotaFor,
  createShift,
  createUser,
  createVenueFor,
  firstDepartmentPath,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';
import type { Db } from '#src/lib/db.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const OTHER_OWNER = {
  id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c',
  email: 'other@example.com',
};
const LAST_WEEK = '2026-11-16';
const THIS_WEEK = '2026-11-23';
const SAM = { name: 'Sam Jones', role: 'Kitchen', email: 'sam@example.com', phone: null };
const JO = { name: 'Jo Bloggs', role: 'Floor', email: 'jo@example.com', phone: null };
const LAST_MONDAY_9_TO_5 = {
  startsAt: '2026-11-16T09:00:00.000Z',
  endsAt: '2026-11-16T17:00:00.000Z',
};

type CopyPathArguments = { venueId: string; weekStart?: string };

async function copyPath(db: Db, { venueId, weekStart = THIS_WEEK }: CopyPathArguments) {
  return `${await firstDepartmentPath(db, venueId)}/rotas/${weekStart}/copy-last-week`;
}

function inWeek(weekStart: string) {
  return { rota: { weekStart: new Date(`${weekStart}T00:00:00Z`) } };
}

describe('POST /api/venues/:venueId/departments/:departmentId/rotas/:weekStart/copy-last-week', () => {
  let app: TestApp;
  let response: Response;
  let ownVenue: { id: string };
  let otherVenue: { id: string };
  let sam: { id: string; usualRoleId: string };

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock('2026-11-20T10:00:00.000Z');
    await createUser(app.db, OWNER);
    await createUser(app.db, OTHER_OWNER);
    ownVenue = await createVenueFor(app.db, OWNER.id, {
      name: 'The Crown',
      timeZone: 'Europe/London',
    });
    otherVenue = await createVenueFor(app.db, OTHER_OWNER.id, {
      name: 'The Anchor',
      timeZone: 'Europe/London',
    });
    sam = await createActiveStaffMember(app.db, ownVenue.id, SAM);
  });

  afterEach(() => app.close());

  describe('when no token is sent', () => {
    beforeEach(async () => {
      response = await app.request('POST', await copyPath(app.db, { venueId: ownVenue.id }));
    });

    it('responds with 401', () => {
      expect(response.status).toBe(401);
    });
  });

  describe('when the Week start is not a Monday', () => {
    beforeEach(async () => {
      response = await app.request('POST', await copyPath(app.db, { venueId: ownVenue.id, weekStart: '2026-11-24' }), {
        as: OWNER,
      });
    });

    it('responds with 404', () => {
      expect(response.status).toBe(404);
    });
  });

  describe('when a member of another venue requests it', () => {
    beforeEach(async () => {
      const jo = await createActiveStaffMember(app.db, otherVenue.id, JO);
      const lastWeek = await createRotaFor(app.db, { venueId: otherVenue.id, weekStart: LAST_WEEK });
      await createShift(app.db, { rota: lastWeek, staffMemberId: jo.id, ...LAST_MONDAY_9_TO_5 });
      response = await app.request('POST', await copyPath(app.db, { venueId: otherVenue.id }), { as: OWNER });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });

    it("copies nothing into the other venue's Week", async () => {
      expect(await app.db.shift.count({ where: { venueId: otherVenue.id } })).toBe(1);
    });
  });

  describe('when last Week has a Monday Shift for Sam', () => {
    beforeEach(async () => {
      const lastWeek = await createRotaFor(app.db, { venueId: ownVenue.id, weekStart: LAST_WEEK });
      await createShift(app.db, { rota: lastWeek, staffMemberId: sam.id, ...LAST_MONDAY_9_TO_5 });
    });

    describe('when this Week is already Published', () => {
      beforeEach(async () => {
        const thisWeek = await createRotaFor(app.db, { venueId: ownVenue.id, weekStart: THIS_WEEK });
        await app.db.rota.update({
          where: { id: thisWeek.id },
          data: { status: RotaStatus.published, publishedAt: new Date('2026-11-20T09:00:00.000Z') },
        });
        response = await app.request('POST', await copyPath(app.db, { venueId: ownVenue.id }), { as: OWNER });
      });

      it('responds with 409 and the rota_already_published code', async () => {
        expect([response.status, await response.json()]).toEqual([409, { code: 'rota_already_published' }]);
      });

      it('copies no Shifts', async () => {
        expect(await app.db.shift.count({ where: inWeek(THIS_WEEK) })).toBe(0);
      });
    });

    describe('when this Week already has a Shift', () => {
      beforeEach(async () => {
        const thisWeek = await createRotaFor(app.db, { venueId: ownVenue.id, weekStart: THIS_WEEK });
        await createShift(app.db, {
          rota: thisWeek,
          staffMemberId: sam.id,
          startsAt: '2026-11-24T09:00:00.000Z',
          endsAt: '2026-11-24T17:00:00.000Z',
        });
        response = await app.request('POST', await copyPath(app.db, { venueId: ownVenue.id }), { as: OWNER });
      });

      it('responds with 409 and the rota_has_shifts code', async () => {
        expect([response.status, await response.json()]).toEqual([409, { code: 'rota_has_shifts' }]);
      });

      it('copies no Shifts', async () => {
        expect(await app.db.shift.count({ where: inWeek(THIS_WEEK) })).toBe(1);
      });
    });
  });
});
