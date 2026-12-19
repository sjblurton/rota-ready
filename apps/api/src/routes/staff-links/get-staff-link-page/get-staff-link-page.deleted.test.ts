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
    let friday: { id: string };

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
        shifts: { id: string; response: string; previous: object | null }[];
        removedShifts: { id: string }[];
      };
    }

    async function sendUpdates() {
      await app.request('POST', `${await firstDepartmentPath(app.db, venue.id)}/rotas/2026-11-16/send-updates`, {
        as: OWNER,
      });
    }

    beforeEach(async () => {
      const draft = await createRotaFor(app.db, { venueId: venue.id, weekStart: '2026-11-16' });
      thursday = await createShift(app.db, { rota: draft, staffMemberId: sam.id, ...THURSDAY_9_TO_5 });
      friday = await createShift(app.db, { rota: draft, staffMemberId: sam.id, ...FRIDAY_6_TO_11 });
      await app.request('POST', `${await firstDepartmentPath(app.db, venue.id)}/rotas/2026-11-16/publish`, {
        as: OWNER,
      });
      app.setClock('2026-11-18T12:00:00.000Z');
    });

    describe('when the Owner deletes the Friday Shift', () => {
      beforeEach(async () => {
        await app.request('DELETE', await shiftPath(friday.id), { as: OWNER });
      });

      it('shows Sam no Removed Shifts before the update is sent', async () => {
        expect((await staffLinkPageOf(sam.id)).removedShifts).toEqual([]);
      });

      it("still shows it in Sam's upcoming Shifts before the update is sent", async () => {
        expect((await staffLinkPageOf(sam.id)).shifts.map(({ id }) => id)).toEqual([thursday.id, friday.id]);
      });

      describe('when the Owner sends updates', () => {
        beforeEach(sendUpdates);

        it('shows it to Sam as a Removed Shift', async () => {
          expect((await staffLinkPageOf(sam.id)).removedShifts).toEqual([{ id: friday.id, ...FRIDAY_6_TO_11 }]);
        });

        it("leaves it out of Sam's upcoming Shifts", async () => {
          expect((await staffLinkPageOf(sam.id)).shifts.map(({ id }) => id)).toEqual([thursday.id]);
        });

        describe('when the clock reaches the time the Friday Shift would have started', () => {
          beforeEach(() => {
            app.setClock(FRIDAY_6_TO_11.startsAt);
          });

          it('no longer shows Sam the Removed Shift', async () => {
            expect((await staffLinkPageOf(sam.id)).removedShifts).toEqual([]);
          });
        });
      });
    });
  });
});
