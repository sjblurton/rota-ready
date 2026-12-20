import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createRotaFor, createShift, createUser, createVenueFor, roleFor, firstDepartmentPath } from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const SAM = { name: 'Sam Jones', role: 'Kitchen', email: 'sam@example.com', phone: null };

describe('GET /api/staff-links/:token', () => {
  let app: TestApp;
  let venue: { id: string };
  let sam: { id: string };

  function staffLinkPath() {
    return `/api/venues/${venue.id}/staff-members/${sam.id}/staff-link`;
  }

  beforeEach(async () => {
    app = await startTestApp();
    await createUser(app.db, OWNER);
    venue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown', timeZone: 'Europe/London' });
    const added = await app.request('POST', `/api/venues/${venue.id}/staff-members`, {
      as: OWNER,
      body: {
        name: SAM.name,
        email: SAM.email,
        phone: SAM.phone,
        roleId: (await roleFor(app.db, { venueId: venue.id, name: SAM.role })).id,
      },
    });
    sam = (await added.json()) as { id: string };
    await app.request('GET', staffLinkPath(), { as: OWNER });
  });

  afterEach(() => app.close());

  describe('when Sam was notified about Shifts on Thursday and Friday, and it is Wednesday at noon', () => {
    const THURSDAY_9_TO_5 = {
      startsAt: '2026-11-19T09:00:00.000Z',
      endsAt: '2026-11-19T17:00:00.000Z',
      untilClose: false,
    };
    const FRIDAY_6_TO_11 = {
      startsAt: '2026-11-20T18:00:00.000Z',
      endsAt: '2026-11-20T23:00:00.000Z',
      untilClose: false,
    };
    let thursday: { id: string };

    async function shiftPath(shiftId: string) {
      return `${await firstDepartmentPath(app.db, venue.id)}/rotas/2026-11-16/shifts/${shiftId}`;
    }

    async function staffLinkPageOf(staffMemberId: string) {
      const link = await app.request('GET', `/api/venues/${venue.id}/staff-members/${staffMemberId}/staff-link`, {
        as: OWNER,
      });
      const { token: theirToken } = (await link.json()) as { token: string };
      const page = await app.request('GET', `/api/staff-links/${theirToken}`);
      return (await page.json()) as {
        shifts: { id: string; startsAt: string; endsAt: string; response: string; previous: object | null }[];
        removedShifts: { id: string }[];
      };
    }

    async function sendUpdates() {
      await app.request('POST', `${await firstDepartmentPath(app.db, venue.id)}/rotas/2026-11-16/send-updates`, {
        as: OWNER,
      });
    }

    type PreviousOfArguments = { staffMemberId: string; shiftId: string };

    async function previousOf({ staffMemberId, shiftId }: PreviousOfArguments) {
      const { shifts } = await staffLinkPageOf(staffMemberId);
      return shifts.find(({ id }) => id === shiftId)?.previous;
    }

    beforeEach(async () => {
      const draft = await createRotaFor(app.db, { venueId: venue.id, weekStart: '2026-11-16' });
      thursday = await createShift(app.db, { rota: draft, staffMemberId: sam.id, ...THURSDAY_9_TO_5 });
      await createShift(app.db, { rota: draft, staffMemberId: sam.id, ...FRIDAY_6_TO_11 });
      await app.request('POST', `${await firstDepartmentPath(app.db, venue.id)}/rotas/2026-11-16/publish`, {
        as: OWNER,
      });
      app.setClock('2026-11-18T12:00:00.000Z');
    });

    describe('when the Owner moves the Thursday Shift an hour later for Sam', () => {
      beforeEach(async () => {
        await app.request('PATCH', await shiftPath(thursday.id), {
          as: OWNER,
          body: {
            staffMemberId: sam.id,
            startsAt: '2026-11-19T10:00:00.000Z',
            endsAt: '2026-11-19T18:00:00.000Z',
          },
        });
      });

      it('shows Sam no Removed Shifts', async () => {
        expect((await staffLinkPageOf(sam.id)).removedShifts).toEqual([]);
      });

      it('shows Sam no earlier times before the update is sent', async () => {
        expect(await previousOf({ staffMemberId: sam.id, shiftId: thursday.id })).toBeNull();
      });

      it('still shows Sam the times Sam was notified of before the update is sent', async () => {
        const { shifts } = await staffLinkPageOf(sam.id);
        expect(shifts.find(({ id }) => id === thursday.id)).toMatchObject({
          startsAt: THURSDAY_9_TO_5.startsAt,
          endsAt: THURSDAY_9_TO_5.endsAt,
        });
      });

      describe('when the Owner sends updates', () => {
        beforeEach(sendUpdates);

        it('shows Sam the times Sam was notified of before', async () => {
          expect(await previousOf({ staffMemberId: sam.id, shiftId: thursday.id })).toEqual(THURSDAY_9_TO_5);
        });

        it('shows Sam the new times', async () => {
          const { shifts } = await staffLinkPageOf(sam.id);
          expect(shifts.find(({ id }) => id === thursday.id)).toMatchObject({
            startsAt: '2026-11-19T10:00:00.000Z',
            endsAt: '2026-11-19T18:00:00.000Z',
          });
        });

        describe('when Sam Confirms it', () => {
          beforeEach(async () => {
            const link = await app.request('GET', staffLinkPath(), { as: OWNER });
            const { token: samsToken } = (await link.json()) as { token: string };
            await app.request('PUT', `/api/staff-links/${samsToken}/shifts/${thursday.id}/response`, {
              body: {
                response: 'confirmed',
                shown: { startsAt: '2026-11-19T10:00:00.000Z', endsAt: '2026-11-19T18:00:00.000Z', untilClose: false },
              },
            });
          });

          it('no longer shows Sam the earlier times', async () => {
            expect(await previousOf({ staffMemberId: sam.id, shiftId: thursday.id })).toBeNull();
          });
        });

        describe('when the Owner moves it again before sending another update', () => {
          beforeEach(async () => {
            await app.request('PATCH', await shiftPath(thursday.id), {
              as: OWNER,
              body: {
                staffMemberId: sam.id,
                startsAt: '2026-11-19T11:00:00.000Z',
                endsAt: '2026-11-19T19:00:00.000Z',
              },
            });
          });

          it('still shows Sam the times from the last update, with the earlier times it replaced', async () => {
            expect(await previousOf({ staffMemberId: sam.id, shiftId: thursday.id })).toEqual(THURSDAY_9_TO_5);
          });

          it('still shows Sam the 10:00 start from the last update', async () => {
            const { shifts } = await staffLinkPageOf(sam.id);
            expect(shifts.find(({ id }) => id === thursday.id)?.startsAt).toBe('2026-11-19T10:00:00.000Z');
          });
        });
      });
    });
  });
});
