import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createActiveStaffMember, createRole, createUser, createVenueFor, firstDepartmentPath } from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const SAM = { name: 'Sam Jones', role: 'Bar', email: 'sam@example.com', phone: null };
const WEEK_START = '2026-11-16';
const MONDAY = 1;
const MONDAY_18_00 = '2026-11-16T18:00:00.000Z';
const MIDNIGHT = '2026-11-17T00:00:00.000Z';

interface StaffLinkPage {
  shifts: {
    id: string;
    endsAt: string;
    untilClose: boolean;
    role: string;
    startsAt: string;
    response: string;
    previous: object | null;
  }[];
  removedShifts: object[];
}

describe('GET /api/staff-links/:token for Until Close Shifts', () => {
  let app: TestApp;
  let venue: { id: string };
  let sam: { id: string };
  let token: string;
  let shift: { id: string };

  async function rotaPath() {
    return `${await firstDepartmentPath(app.db, venue.id)}/rotas/${WEEK_START}`;
  }

  async function editShift(body: object) {
    return app.request('PATCH', `${await rotaPath()}/shifts/${shift.id}`, {
      as: OWNER,
      body: { staffMemberId: sam.id, startsAt: MONDAY_18_00, ...body },
    });
  }

  async function setMondayHours(closesAt: string) {
    return app.request('PUT', `${await firstDepartmentPath(app.db, venue.id)}/opening-hours`, {
      as: OWNER,
      body: { weekdays: [MONDAY], periods: [{ opensAt: '18:00', closesAt }] },
    });
  }

  async function setMondayAndTuesdayHours() {
    return app.request('PUT', `${await firstDepartmentPath(app.db, venue.id)}/opening-hours`, {
      as: OWNER,
      body: { weekdays: [MONDAY, MONDAY + 1], periods: [{ opensAt: '18:00', closesAt: '23:00' }] },
    });
  }

  async function addAndPublish(body: object) {
    const added = await app.request('POST', `${await rotaPath()}/shifts`, {
      as: OWNER,
      body: { staffMemberId: sam.id, startsAt: MONDAY_18_00, ...body },
    });
    shift = (await added.json()) as { id: string };
    await app.request('POST', `${await rotaPath()}/publish`, { as: OWNER });
  }

  async function sendUpdates() {
    await app.request('POST', `${await rotaPath()}/send-updates`, { as: OWNER });
  }

  async function confirmAsSam() {
    const { startsAt, endsAt, untilClose } = (await samsShift()) ?? { startsAt: '', endsAt: '', untilClose: false };
    await app.request('PUT', `/api/staff-links/${token}/shifts/${shift.id}/response`, {
      body: { response: 'confirmed', shown: { startsAt, endsAt, untilClose } },
    });
  }

  async function staffLinkPage() {
    const page = await app.request('GET', `/api/staff-links/${token}`);
    return (await page.json()) as StaffLinkPage;
  }

  async function samsShift() {
    return (await staffLinkPage()).shifts.find(({ id }) => id === shift.id);
  }

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock('2026-11-14T10:00:00.000Z');
    await createUser(app.db, OWNER);
    venue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown', timeZone: 'Europe/London' });
    sam = await createActiveStaffMember(app.db, venue.id, SAM);
    const link = await app.request('GET', `/api/venues/${venue.id}/staff-members/${sam.id}/staff-link`, {
      as: OWNER,
    });
    ({ token } = (await link.json()) as { token: string });
    await setMondayHours('23:00');
  });

  afterEach(() => app.close());

  describe('when Sam was notified about an Until Close Shift from 18:00 on Monday', () => {
    beforeEach(async () => {
      await addAndPublish({ untilClose: true });
    });

    it('shows it to Sam as Until Close, ending at close plus the Close-down Time', async () => {
      expect(await samsShift()).toMatchObject({ endsAt: MIDNIGHT, untilClose: true });
    });

    describe('when the Owner gives it an end of 22:00 instead', () => {
      beforeEach(async () => {
        await editShift({ untilClose: false, endsAt: '2026-11-16T22:00:00.000Z' });
      });

      it('still shows it to Sam as Until Close before the update is sent', async () => {
        expect(await samsShift()).toMatchObject({ endsAt: MIDNIGHT, untilClose: true, previous: null });
      });

      describe('when the Owner sends updates', () => {
        beforeEach(sendUpdates);

        it('shows Sam the 22:00 end', async () => {
          expect(await samsShift()).toMatchObject({ endsAt: '2026-11-16T22:00:00.000Z', untilClose: false });
        });

        it('shows Sam that it was Until Close before', async () => {
          expect((await samsShift())?.previous).toEqual({
            startsAt: MONDAY_18_00,
            endsAt: MIDNIGHT,
            untilClose: true,
          });
        });
      });
    });

    describe('when Sam Confirms it, then the Venue closes at 23:30 and the Owner edits its notes', () => {
      beforeEach(async () => {
        await confirmAsSam();
        await setMondayHours('23:30');
        await editShift({ untilClose: true, notes: 'Cash up' });
      });

      it('moves its end to the new close', async () => {
        expect((await samsShift())?.endsAt).toBe('2026-11-17T00:30:00.000Z');
      });

      it('still shows it to Sam as Until Close', async () => {
        expect((await samsShift())?.untilClose).toBe(true);
      });

      it("keeps Sam's Confirmed response", async () => {
        expect((await samsShift())?.response).toBe('confirmed');
      });
    });

    describe('when the Owner deletes it', () => {
      beforeEach(async () => {
        await app.request('DELETE', `${await rotaPath()}/shifts/${shift.id}`, { as: OWNER });
      });

      it('still shows it to Sam as an Until Close Shift, with no Removed Shift', async () => {
        expect(await staffLinkPage()).toMatchObject({
          shifts: [{ id: shift.id, endsAt: MIDNIGHT, untilClose: true }],
          removedShifts: [],
        });
      });

      describe('when the Owner sends updates', () => {
        beforeEach(sendUpdates);

        it('shows it to Sam as a Removed Until Close Shift', async () => {
          expect((await staffLinkPage()).removedShifts).toEqual([
            { id: shift.id, startsAt: MONDAY_18_00, endsAt: MIDNIGHT, untilClose: true },
          ]);
        });
      });
    });
  });

  describe('when Sam was notified about an Until Close Shift as Cellar, and the Owner archived Cellar', () => {
    let cellar: { id: string };

    beforeEach(async () => {
      cellar = await createRole(app.db, { venueId: venue.id, name: 'Cellar' });
      await addAndPublish({ untilClose: true, roleId: cellar.id });
      await confirmAsSam();
      await app.request('POST', `/api/venues/${venue.id}/roles/${cellar.id}/archive`, { as: OWNER });
    });

    it('still shows it to Sam as an Until Close Shift as Cellar', async () => {
      expect(await samsShift()).toMatchObject({ role: 'Cellar', untilClose: true });
    });

    describe('when the Owner edits its notes and keeps it Until Close as Cellar', () => {
      let edited: Response;

      beforeEach(async () => {
        edited = await editShift({ untilClose: true, roleId: cellar.id, notes: 'Cash up' });
      });

      it('responds with 200', () => {
        expect(edited.status).toBe(200);
      });

      it('does not mark it Changed, and keeps it Until Close as Cellar', async () => {
        expect(await samsShift()).toMatchObject({ role: 'Cellar', untilClose: true });
      });

      it("keeps Sam's Confirmed response", async () => {
        expect((await samsShift())?.response).toBe('confirmed');
      });
    });
  });

  describe('when Sam was notified about a Shift from 18:00 to 00:00 on Monday and Confirmed it', () => {
    beforeEach(async () => {
      await addAndPublish({ endsAt: MIDNIGHT });
      await confirmAsSam();
    });

    describe('when the Owner makes it Until Close, which also ends at 00:00', () => {
      beforeEach(async () => {
        await editShift({ untilClose: true });
      });

      it('still shows Sam the set end, with the Confirmed response, before the update is sent', async () => {
        expect(await samsShift()).toMatchObject({ untilClose: false, response: 'confirmed' });
      });

      describe('when the Owner sends updates', () => {
        beforeEach(sendUpdates);

        it("resets Sam's response to Pending", async () => {
          expect((await samsShift())?.response).toBe('pending');
        });

        it('shows Sam the set end it had before', async () => {
          expect((await samsShift())?.previous).toEqual({
            startsAt: MONDAY_18_00,
            endsAt: MIDNIGHT,
            untilClose: false,
          });
        });
      });
    });
  });

  describe.each([
    {
      move: 'later in the Week',
      notifiedStart: MONDAY_18_00,
      movedStart: '2026-11-17T18:00:00.000Z',
      notifiedEnd: MIDNIGHT,
    },
    {
      move: 'earlier in the Week',
      notifiedStart: '2026-11-17T18:00:00.000Z',
      movedStart: MONDAY_18_00,
      notifiedEnd: '2026-11-18T00:00:00.000Z',
    },
  ])(
    'when the Owner moves an Until Close Shift $move and sends no update',
    ({ notifiedStart, movedStart, notifiedEnd }) => {
      beforeEach(async () => {
        await setMondayAndTuesdayHours();
        await addAndPublish({ untilClose: true, startsAt: notifiedStart });
        await editShift({ untilClose: true, startsAt: movedStart });
      });

      it("shows Sam the day and end Sam was notified of, not one day's start with the other's close", async () => {
        expect(await samsShift()).toMatchObject({ startsAt: notifiedStart, endsAt: notifiedEnd, untilClose: true });
      });
    },
  );
});
