import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createPublishedRotaFor,
  createRotaFor,
  createShift,
  createUser,
  createVenueFor,
  createRole,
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
const JO = { name: 'Jo Bloggs', role: 'Floor', email: 'jo@example.com', phone: null };
const MONDAY_9_TO_5 = {
  startsAt: '2026-11-16T09:00:00.000Z',
  endsAt: '2026-11-16T17:00:00.000Z',
};

type ShiftPathArguments = { venueId: string; weekStart: string; shiftId: string };

async function shiftPath(db: Db, { venueId, weekStart, shiftId }: ShiftPathArguments) {
  return `${await firstDepartmentPath(db, venueId)}/rotas/${weekStart}/shifts/${shiftId}`;
}

describe('PATCH /api/venues/:venueId/departments/:departmentId/rotas/:weekStart/shifts/:shiftId', () => {
  let app: TestApp;
  let response: Response;
  let ownVenue: { id: string };
  let sam: { id: string; usualRoleId: string };
  let jo: { id: string };
  let rota: { id: string; venueId: string; departmentId: string };

  beforeEach(async () => {
    app = await startTestApp();
    await createUser(app.db, OWNER);
    await createUser(app.db, OTHER_OWNER);
    ownVenue = await createVenueFor(app.db, OWNER.id, {
      name: 'The Crown',
      timeZone: 'Europe/London',
    });
    await createVenueFor(app.db, OTHER_OWNER.id, {
      name: 'The Anchor',
      timeZone: 'Europe/London',
    });
    sam = await createActiveStaffMember(app.db, ownVenue.id, SAM);
    jo = await createActiveStaffMember(app.db, ownVenue.id, JO);
    rota = await createRotaFor(app.db, { venueId: ownVenue.id, weekStart: WEEK_START });
    await createShift(app.db, { rota, staffMemberId: sam.id, ...MONDAY_9_TO_5 });
  });

  afterEach(() => app.close());

  describe('when the Rota is Published', () => {
    let publishedShift: { id: string };

    beforeEach(async () => {
      const publishedRota = await createPublishedRotaFor(app.db, { venueId: ownVenue.id, weekStart: '2026-11-23' });
      publishedShift = await createShift(app.db, {
        rota: publishedRota,
        staffMemberId: sam.id,
        startsAt: '2026-11-23T09:00:00.000Z',
        endsAt: '2026-11-23T17:00:00.000Z',
      });
      response = await app.request(
        'PATCH',
        await shiftPath(app.db, { venueId: ownVenue.id, weekStart: '2026-11-23', shiftId: publishedShift.id }),
        {
          as: OWNER,
          body: {
            staffMemberId: jo.id,
            startsAt: '2026-11-23T09:00:00.000Z',
            endsAt: '2026-11-23T17:00:00.000Z',
          },
        },
      );
    });

    it('responds with 200', () => {
      expect(response.status).toBe(200);
    });

    it('moves the Shift to Jo', async () => {
      expect(await app.db.shift.findUnique({ where: { id: publishedShift.id } })).toMatchObject({
        staffMemberId: jo.id,
      });
    });
  });

  describe('when Sam has asked for cover on a Shift in a Published Rota, with a reason', () => {
    const MONDAY_23_9_TO_5 = {
      startsAt: '2026-11-23T09:00:00.000Z',
      endsAt: '2026-11-23T17:00:00.000Z',
    };
    const RESPONDED_AT = new Date('2026-11-20T10:00:00.000Z');
    let asked: { id: string };

    function storedResponse() {
      return app.db.shift.findUnique({
        where: { id: asked.id },
        select: { response: true, coverReason: true, respondedAt: true },
      });
    }

    beforeEach(async () => {
      const publishedRota = await createPublishedRotaFor(app.db, { venueId: ownVenue.id, weekStart: '2026-11-23' });
      asked = await createShift(app.db, { rota: publishedRota, staffMemberId: sam.id, ...MONDAY_23_9_TO_5 });
      await app.db.shift.update({
        where: { id: asked.id },
        data: {
          response: 'confirmed',
          coverReason: 'Dentist',
          coverAskedAt: RESPONDED_AT,
          respondedAt: RESPONDED_AT,
        },
      });
    });

    describe('when the Owner reassigns it to Jo', () => {
      beforeEach(async () => {
        response = await app.request(
          'PATCH',
          await shiftPath(app.db, { venueId: ownVenue.id, weekStart: '2026-11-23', shiftId: asked.id }),
          {
            as: OWNER,
            body: { staffMemberId: jo.id, ...MONDAY_23_9_TO_5 },
          },
        );
      });

      it('returns it as Pending with no Cover Request', async () => {
        const shift = (await response.json()) as object;
        expect(shift).toMatchObject({ response: 'pending' });
        expect(shift).not.toHaveProperty('coverRequest');
      });

      it("keeps Sam's stored answer until the update is sent", async () => {
        expect(await storedResponse()).toEqual({
          response: 'confirmed',
          coverReason: 'Dentist',
          respondedAt: RESPONDED_AT,
        });
      });

      describe('when the Owner sends updates', () => {
        beforeEach(async () => {
          await app.request('POST', `${await firstDepartmentPath(app.db, ownVenue.id)}/rotas/2026-11-23/send-updates`, {
            as: OWNER,
          });
        });

        it('clears the stored answer', async () => {
          expect(await storedResponse()).toEqual({
            response: 'pending',
            coverReason: null,
            respondedAt: null,
          });
        });
      });
    });

    describe('when the Owner moves it an hour later for Sam', () => {
      beforeEach(async () => {
        response = await app.request(
          'PATCH',
          await shiftPath(app.db, { venueId: ownVenue.id, weekStart: '2026-11-23', shiftId: asked.id }),
          {
            as: OWNER,
            body: {
              staffMemberId: sam.id,
              startsAt: '2026-11-23T10:00:00.000Z',
              endsAt: '2026-11-23T18:00:00.000Z',
            },
          },
        );
      });

      it("keeps Sam's stored request until the update is sent", async () => {
        expect(await storedResponse()).toMatchObject({ response: 'confirmed', coverReason: 'Dentist' });
      });

      describe('when the Owner sends updates', () => {
        beforeEach(async () => {
          await app.request('POST', `${await firstDepartmentPath(app.db, ownVenue.id)}/rotas/2026-11-23/send-updates`, {
            as: OWNER,
          });
        });

        it('resets it to Pending', async () => {
          expect(await storedResponse()).toMatchObject({ response: 'pending', coverReason: null });
        });
      });
    });

    describe('when the Owner saves it without changing anything', () => {
      beforeEach(async () => {
        response = await app.request(
          'PATCH',
          await shiftPath(app.db, { venueId: ownVenue.id, weekStart: '2026-11-23', shiftId: asked.id }),
          {
            as: OWNER,
            body: { staffMemberId: sam.id, ...MONDAY_23_9_TO_5 },
          },
        );
      });

      it("keeps Sam's request and reason", async () => {
        expect(await storedResponse()).toEqual({
          response: 'confirmed',
          coverReason: 'Dentist',
          respondedAt: RESPONDED_AT,
        });
      });
    });

    describe('when the Owner changes only its Role and notes', () => {
      beforeEach(async () => {
        response = await app.request(
          'PATCH',
          await shiftPath(app.db, { venueId: ownVenue.id, weekStart: '2026-11-23', shiftId: asked.id }),
          {
            as: OWNER,
            body: {
              staffMemberId: sam.id,
              ...MONDAY_23_9_TO_5,
              roleId: (await createRole(app.db, { venueId: ownVenue.id, name: 'Bar' })).id,
              notes: 'Cover for Jo',
            },
          },
        );
      });

      it('stores the new Role and notes', async () => {
        expect(
          await app.db.shift.findUnique({
            where: { id: asked.id },
            select: { role: { select: { name: true } }, notes: true },
          }),
        ).toEqual({ role: { name: 'Bar' }, notes: 'Cover for Jo' });
      });

      it("keeps Sam's request and reason", async () => {
        expect(await storedResponse()).toEqual({
          response: 'confirmed',
          coverReason: 'Dentist',
          respondedAt: RESPONDED_AT,
        });
      });
    });
  });

  describe('when Sam has Confirmed a Shift the Owner has published', () => {
    const PUBLISHED_WEEK = '2026-11-23';
    const MONDAY_23_9_TO_5 = {
      startsAt: '2026-11-23T09:00:00.000Z',
      endsAt: '2026-11-23T17:00:00.000Z',
    };
    let published: { id: string };

    async function changedInRota() {
      const opened = await app.request(
        'GET',
        `${await firstDepartmentPath(app.db, ownVenue.id)}/rotas/${PUBLISHED_WEEK}`,
        {
          as: OWNER,
        },
      );
      const { shifts } = (await opened.json()) as { shifts: { id: string; changed: boolean }[] };
      return shifts.find(({ id }) => id === published.id)?.changed;
    }

    function storedResponse() {
      return app.db.shift.findUnique({ where: { id: published.id }, select: { response: true } });
    }

    beforeEach(async () => {
      const draft = await createRotaFor(app.db, { venueId: ownVenue.id, weekStart: PUBLISHED_WEEK });
      published = await createShift(app.db, { rota: draft, staffMemberId: sam.id, ...MONDAY_23_9_TO_5 });
      await app.request('POST', `${await firstDepartmentPath(app.db, ownVenue.id)}/rotas/${PUBLISHED_WEEK}/publish`, {
        as: OWNER,
      });
      await app.db.shift.update({
        where: { id: published.id },
        data: { response: 'confirmed', respondedAt: new Date('2026-11-20T10:00:00.000Z') },
      });
    });

    describe('when the Owner moves it an hour later', () => {
      beforeEach(async () => {
        response = await app.request(
          'PATCH',
          await shiftPath(app.db, { venueId: ownVenue.id, weekStart: PUBLISHED_WEEK, shiftId: published.id }),
          {
            as: OWNER,
            body: {
              staffMemberId: sam.id,
              startsAt: '2026-11-23T10:00:00.000Z',
              endsAt: '2026-11-23T18:00:00.000Z',
            },
          },
        );
      });

      it('returns it as Pending and changed', async () => {
        expect(await response.json()).toMatchObject({ response: 'pending', changed: true });
      });

      it('does not return it as added, since Sam was told about it', async () => {
        expect(await response.clone().json()).not.toHaveProperty('added');
      });

      it('marks it as changed on the Rota', async () => {
        expect(await changedInRota()).toBe(true);
      });

      it('keeps the times Sam was notified of', async () => {
        expect(
          await app.db.shift.findUnique({
            where: { id: published.id },
            select: { notifiedStartsAt: true, notifiedEndsAt: true },
          }),
        ).toEqual({
          notifiedStartsAt: new Date(MONDAY_23_9_TO_5.startsAt),
          notifiedEndsAt: new Date(MONDAY_23_9_TO_5.endsAt),
        });
      });

      describe('when the Owner moves it back to the times Sam was notified of', () => {
        beforeEach(async () => {
          response = await app.request(
            'PATCH',
            await shiftPath(app.db, { venueId: ownVenue.id, weekStart: PUBLISHED_WEEK, shiftId: published.id }),
            {
              as: OWNER,
              body: { staffMemberId: sam.id, ...MONDAY_23_9_TO_5 },
            },
          );
        });

        it('no longer marks it as changed', async () => {
          expect(await changedInRota()).toBe(false);
        });
      });
    });

    describe('when the Owner moves it to Tuesday at the same times', () => {
      beforeEach(async () => {
        response = await app.request(
          'PATCH',
          await shiftPath(app.db, { venueId: ownVenue.id, weekStart: PUBLISHED_WEEK, shiftId: published.id }),
          {
            as: OWNER,
            body: {
              staffMemberId: sam.id,
              startsAt: '2026-11-24T09:00:00.000Z',
              endsAt: '2026-11-24T17:00:00.000Z',
            },
          },
        );
      });

      it('returns it as Pending and changed', async () => {
        expect(await response.json()).toMatchObject({ response: 'pending', changed: true });
      });
    });

    describe('when the Owner reassigns it to Jo', () => {
      beforeEach(async () => {
        response = await app.request(
          'PATCH',
          await shiftPath(app.db, { venueId: ownVenue.id, weekStart: PUBLISHED_WEEK, shiftId: published.id }),
          {
            as: OWNER,
            body: { staffMemberId: jo.id, ...MONDAY_23_9_TO_5 },
          },
        );
      });

      it('marks it as changed on the Rota', async () => {
        expect(await changedInRota()).toBe(true);
      });

      it('does not return it as added, since it is the Shift Sam was told about', async () => {
        expect(await response.json()).not.toHaveProperty('added');
      });

      it("lists it on the Rota as a Removed Shift in Sam's row, at the times Sam was notified of", async () => {
        const opened = await app.request(
          'GET',
          `${await firstDepartmentPath(app.db, ownVenue.id)}/rotas/${PUBLISHED_WEEK}`,
          {
            as: OWNER,
          },
        );
        expect(await opened.json()).toMatchObject({
          removedShifts: [{ id: published.id, staffMemberId: sam.id, ...MONDAY_23_9_TO_5 }],
        });
      });
    });

    describe('when the Owner changes only its notes and Role', () => {
      beforeEach(async () => {
        response = await app.request(
          'PATCH',
          await shiftPath(app.db, { venueId: ownVenue.id, weekStart: PUBLISHED_WEEK, shiftId: published.id }),
          {
            as: OWNER,
            body: {
              staffMemberId: sam.id,
              ...MONDAY_23_9_TO_5,
              roleId: (await createRole(app.db, { venueId: ownVenue.id, name: 'Bar' })).id,
              notes: 'Cash up',
            },
          },
        );
      });

      it("keeps Sam's Confirmed response", async () => {
        expect(await storedResponse()).toEqual({ response: 'confirmed' });
      });

      it('does not mark it as changed', async () => {
        expect(await changedInRota()).toBe(false);
      });
    });
  });

  describe('when Sam has Confirmed a Shift in a Published Rota and the Owner reassigns it to Jo', () => {
    let confirmed: { id: string };

    beforeEach(async () => {
      const publishedRota = await createPublishedRotaFor(app.db, { venueId: ownVenue.id, weekStart: '2026-11-23' });
      confirmed = await createShift(app.db, {
        rota: publishedRota,
        staffMemberId: sam.id,
        startsAt: '2026-11-23T09:00:00.000Z',
        endsAt: '2026-11-23T17:00:00.000Z',
      });
      await app.db.shift.update({
        where: { id: confirmed.id },
        data: { response: 'confirmed', respondedAt: new Date('2026-11-20T10:00:00.000Z') },
      });
      response = await app.request(
        'PATCH',
        await shiftPath(app.db, { venueId: ownVenue.id, weekStart: '2026-11-23', shiftId: confirmed.id }),
        {
          as: OWNER,
          body: {
            staffMemberId: jo.id,
            startsAt: '2026-11-23T09:00:00.000Z',
            endsAt: '2026-11-23T17:00:00.000Z',
          },
        },
      );
    });

    it('moves it to Jo but keeps the stored answer until the update is sent', async () => {
      expect(await app.db.shift.findUnique({ where: { id: confirmed.id } })).toMatchObject({
        staffMemberId: jo.id,
        response: 'confirmed',
      });
    });

    describe('when the Owner sends updates', () => {
      beforeEach(async () => {
        await app.request('POST', `${await firstDepartmentPath(app.db, ownVenue.id)}/rotas/2026-11-23/send-updates`, {
          as: OWNER,
        });
      });

      it('resets it to Pending for Jo', async () => {
        expect(await app.db.shift.findUnique({ where: { id: confirmed.id } })).toMatchObject({
          staffMemberId: jo.id,
          response: 'pending',
          respondedAt: null,
        });
      });
    });
  });
});
