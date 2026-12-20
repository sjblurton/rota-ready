import { plan, type PublishResult } from '@rota-ready/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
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
const WEEK_START = '2026-11-16';
const SAM = { name: 'Sam Jones', role: 'Kitchen', email: 'sam@example.com', phone: null };
const MONDAY_9_TO_5 = {
  startsAt: '2026-11-16T09:00:00.000Z',
  endsAt: '2026-11-16T17:00:00.000Z',
};

type VenueWeek = { venueId: string; weekStart: string };

async function rotaPath(db: Db, { venueId, weekStart }: VenueWeek) {
  return `${await firstDepartmentPath(db, venueId)}/rotas/${weekStart}`;
}

async function publishPath(db: Db, { venueId, weekStart }: VenueWeek) {
  return `${await rotaPath(db, { venueId, weekStart })}/publish`;
}

type OwnerNotifiesPublishResult = Extract<PublishResult, { notifiedBy: 'owner' }>;

describe('POST /api/venues/:venueId/departments/:departmentId/rotas/:weekStart/publish', () => {
  let app: TestApp;
  let response: Response;
  let ownVenue: { id: string };

  beforeEach(async () => {
    app = await startTestApp();
    await createUser(app.db, OWNER);
    ownVenue = await createVenueFor(app.db, OWNER.id, {
      name: 'The Crown',
      timeZone: 'Europe/London',
      plan: plan.free,
    });
  });

  afterEach(() => app.close());

  describe('when the Owner publishes a Draft Rota with a Shift', () => {
    let rota: { id: string };
    let sam: { id: string };

    beforeEach(async () => {
      sam = await createActiveStaffMember(app.db, ownVenue.id, SAM);
      rota = await createRotaFor(app.db, { venueId: ownVenue.id, weekStart: WEEK_START });
      await createShift(app.db, {
        rota: { id: rota.id, venueId: ownVenue.id },
        staffMemberId: sam.id,
        startsAt: '2026-11-16T09:00:00.000Z',
        endsAt: '2026-11-16T17:00:00.000Z',
      });
      app.setClock('2026-11-14T10:30:00.000Z');
      response = await app.request('POST', await publishPath(app.db, { venueId: ownVenue.id, weekStart: WEEK_START }), {
        as: OWNER,
      });
    });

    it('responds with 200', () => {
      expect(response.status).toBe(200);
    });

    it('stores the Rota as Published, with when it was published', async () => {
      expect(await app.db.rota.findMany({ select: { id: true, status: true, publishedAt: true } })).toEqual([
        { id: rota.id, status: 'published', publishedAt: new Date('2026-11-14T10:30:00.000Z') },
      ]);
    });

    it('records who was notified about the Shift, and its times', async () => {
      expect(
        await app.db.shift.findMany({
          select: { notifiedStaffMemberId: true, notifiedStartsAt: true, notifiedEndsAt: true },
        }),
      ).toEqual([
        {
          notifiedStaffMemberId: sam.id,
          notifiedStartsAt: new Date('2026-11-16T09:00:00.000Z'),
          notifiedEndsAt: new Date('2026-11-16T17:00:00.000Z'),
        },
      ]);
    });

    describe('when the Owner opens that Week', () => {
      beforeEach(async () => {
        response = await app.request('GET', await rotaPath(app.db, { venueId: ownVenue.id, weekStart: WEEK_START }), {
          as: OWNER,
        });
      });

      it('returns the Rota as Published, with its Shift not marked as changed', async () => {
        expect(await response.json()).toMatchObject({
          status: 'published',
          shifts: [{ startsAt: '2026-11-16T09:00:00.000Z', changed: false }],
        });
      });
    });

    describe('when the Owner opens the next Week', () => {
      beforeEach(async () => {
        response = await app.request('GET', await rotaPath(app.db, { venueId: ownVenue.id, weekStart: '2026-11-23' }), {
          as: OWNER,
        });
      });

      it('returns a Draft Rota', async () => {
        expect(await response.json()).toMatchObject({ weekStart: '2026-11-23', status: 'draft' });
      });
    });

    describe('when the Owner publishes it again', () => {
      let firstPublishedAt: Date | null;

      beforeEach(async () => {
        ({ publishedAt: firstPublishedAt } = await app.db.rota.findUniqueOrThrow({
          where: { id: rota.id },
        }));
        response = await app.request(
          'POST',
          await publishPath(app.db, { venueId: ownVenue.id, weekStart: WEEK_START }),
          { as: OWNER },
        );
      });

      it('responds with 409 and the rota_already_published code', async () => {
        expect([response.status, await response.json()]).toEqual([409, { code: 'rota_already_published' }]);
      });

      it('keeps when it was first published', async () => {
        expect(
          await app.db.rota.findUniqueOrThrow({
            where: { id: rota.id },
            select: { publishedAt: true },
          }),
        ).toEqual({ publishedAt: firstPublishedAt });
      });
    });
  });

  describe('when the Owner publishes a Week that has not been opened', () => {
    beforeEach(async () => {
      response = await app.request('POST', await publishPath(app.db, { venueId: ownVenue.id, weekStart: WEEK_START }), {
        as: OWNER,
      });
    });

    it('responds with 200 and no Staff Members for the Owner to notify', async () => {
      expect([response.status, await response.json()]).toEqual([200, { notifiedBy: 'owner', staffMembers: [] }]);
    });

    it('stores a Published Rota for that Week', async () => {
      expect(await app.db.rota.findMany({ select: { venueId: true, weekStart: true, status: true } })).toEqual([
        {
          venueId: ownVenue.id,
          weekStart: new Date('2026-11-16T00:00:00.000Z'),
          status: 'published',
        },
      ]);
    });
  });

  describe('when the Owner publishes the same Draft Rota from two tabs at once', () => {
    let responses: Response[];

    beforeEach(async () => {
      const rota = await createRotaFor(app.db, { venueId: ownVenue.id, weekStart: WEEK_START });
      const sam = await createActiveStaffMember(app.db, ownVenue.id, SAM);
      await createShift(app.db, {
        rota: { id: rota.id, venueId: ownVenue.id },
        staffMemberId: sam.id,
        ...MONDAY_9_TO_5,
      });
      responses = await Promise.all([
        app.request('POST', await publishPath(app.db, { venueId: ownVenue.id, weekStart: WEEK_START }), { as: OWNER }),
        app.request('POST', await publishPath(app.db, { venueId: ownVenue.id, weekStart: WEEK_START }), { as: OWNER }),
      ]);
    });

    it('accepts one and responds to the other with 409', () => {
      expect(responses.map((each) => each.status).sort((a, b) => a - b)).toEqual([200, 409]);
    });

    it('lists Sam to notify once, in the accepted response', async () => {
      const results = (await Promise.all(
        responses.map((each) => each.json()),
      )) as Partial<OwnerNotifiesPublishResult>[];
      expect(results.flatMap(({ staffMembers = [] }) => staffMembers.map(({ name }) => name))).toEqual([SAM.name]);
    });
  });
});
