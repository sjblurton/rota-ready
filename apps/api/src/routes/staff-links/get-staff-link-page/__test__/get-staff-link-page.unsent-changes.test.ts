import { plan } from '@rota-ready/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createRotaFor,
  createShift,
  createUser,
  createVenueFor,
  firstDepartmentPath,
  moveVenueToPro,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const SAM = { name: 'Sam Jones', role: 'Kitchen', email: 'sam@example.com', phone: null };
const KIT = { name: 'Kit Quiet', role: 'Kitchen', email: null, phone: null };
const WEEK_START = '2026-11-16';
const MONDAY = { startsAt: '2026-11-16T09:00:00.000Z', endsAt: '2026-11-16T17:00:00.000Z' };
const TUESDAY = { startsAt: '2026-11-17T09:00:00.000Z', endsAt: '2026-11-17T17:00:00.000Z' };
const WEDNESDAY = { startsAt: '2026-11-18T09:00:00.000Z', endsAt: '2026-11-18T17:00:00.000Z' };

interface StaffLinkPage {
  shifts: {
    id: string;
    startsAt: string;
    notes: string | null;
    role: string | null;
    response: string;
    previous: object | null;
  }[];
  removedShifts: { id: string }[];
}

describe('GET /api/staff-links/:token while changes wait for Send Updates', () => {
  let app: TestApp;
  let venue: { id: string };
  let sam: { id: string };
  let monday: { id: string };

  async function rotaPath() {
    return `${await firstDepartmentPath(app.db, venue.id)}/rotas/${WEEK_START}`;
  }

  async function tokenOf(staffMemberId: string) {
    const link = await app.request('GET', `/api/venues/${venue.id}/staff-members/${staffMemberId}/staff-link`, {
      as: OWNER,
    });
    return ((await link.json()) as { token: string }).token;
  }

  type PageOfArguments = { staffMemberId: string; token?: string };

  async function pageOf({ staffMemberId, token }: PageOfArguments) {
    const page = await app.request('GET', `/api/staff-links/${token ?? (await tokenOf(staffMemberId))}`);
    return { status: page.status, body: (await page.json()) as StaffLinkPage };
  }

  async function shiftStartsOf(staffMemberId: string) {
    return (await pageOf({ staffMemberId })).body.shifts.map(({ startsAt }) => startsAt);
  }

  async function sendUpdates() {
    return app.request('POST', `${await rotaPath()}/send-updates`, { as: OWNER });
  }

  type AddShiftArguments = { startsAt: string; endsAt: string };

  async function addShift(staffMemberId: string, times: AddShiftArguments) {
    const added = await app.request('POST', `${await rotaPath()}/shifts`, {
      as: OWNER,
      body: { staffMemberId, ...times, untilClose: false },
    });
    return (await added.json()) as { id: string };
  }

  type EditShiftArguments = { shiftId: string; staffMemberId: string; body: object };

  async function editShift({ shiftId, staffMemberId, body }: EditShiftArguments) {
    await app.request('PATCH', `${await rotaPath()}/shifts/${shiftId}`, {
      as: OWNER,
      body: { staffMemberId, ...MONDAY, ...body },
    });
  }

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock('2026-11-14T10:00:00.000Z');
    await createUser(app.db, OWNER);
    venue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown', timeZone: 'Europe/London', plan: plan.free });
    sam = await createActiveStaffMember(app.db, venue.id, SAM);
    const draft = await createRotaFor(app.db, { venueId: venue.id, weekStart: WEEK_START });
    monday = await createShift(app.db, { rota: draft, staffMemberId: sam.id, ...MONDAY });
    await app.request('POST', `${await rotaPath()}/publish`, { as: OWNER });
  });

  afterEach(() => app.close());

  describe('when the Owner adds a Tuesday Shift to the Published Week', () => {
    let tuesday: { id: string };

    beforeEach(async () => {
      tuesday = await addShift(sam.id, TUESDAY);
    });

    it("doesn't show it to Sam yet", async () => {
      expect(await shiftStartsOf(sam.id)).toEqual([MONDAY.startsAt]);
    });

    describe('when the Owner sends updates', () => {
      beforeEach(sendUpdates);

      it('shows it to Sam as Pending', async () => {
        expect((await pageOf({ staffMemberId: sam.id })).body.shifts).toMatchObject([
          { id: monday.id },
          { id: tuesday.id, response: 'pending' },
        ]);
      });
    });

    describe('when the Owner deletes it again before sending updates', () => {
      beforeEach(async () => {
        await app.request('DELETE', `${await rotaPath()}/shifts/${tuesday.id}`, { as: OWNER });
        await sendUpdates();
      });

      it('never shows it to Sam, as a Shift or as a Removed Shift', async () => {
        expect((await pageOf({ staffMemberId: sam.id })).body).toMatchObject({
          shifts: [{ id: monday.id }],
          removedShifts: [],
        });
      });
    });
  });

  describe('when the Owner changes only the notes of the Monday Shift', () => {
    beforeEach(async () => {
      await editShift({ shiftId: monday.id, staffMemberId: sam.id, body: { notes: 'Cash up' } });
    });

    it('shows the new notes straight away, since they are not part of what Send Updates tells staff', async () => {
      expect((await pageOf({ staffMemberId: sam.id })).body.shifts).toMatchObject([
        { id: monday.id, notes: 'Cash up' },
      ]);
    });

    it('has nothing for Send Updates to send', async () => {
      const response = await sendUpdates();
      expect(await response.json()).toMatchObject({ staffMembers: [] });
    });
  });

  describe('when the Owner moves the Monday Shift and then puts it back', () => {
    beforeEach(async () => {
      await editShift({ shiftId: monday.id, staffMemberId: sam.id, body: { startsAt: '2026-11-16T10:00:00.000Z' } });
      await editShift({ shiftId: monday.id, staffMemberId: sam.id, body: {} });
    });

    it('shows Sam the Shift unchanged', async () => {
      expect(await shiftStartsOf(sam.id)).toEqual([MONDAY.startsAt]);
    });

    it('has nothing for Send Updates to send', async () => {
      const response = await sendUpdates();
      expect(await response.json()).toMatchObject({ staffMembers: [] });
    });
  });

  describe('when the Owner edits the Monday Shift twice before sending updates', () => {
    beforeEach(async () => {
      await editShift({ shiftId: monday.id, staffMemberId: sam.id, body: { startsAt: '2026-11-16T10:00:00.000Z' } });
      await editShift({ shiftId: monday.id, staffMemberId: sam.id, body: { startsAt: '2026-11-16T11:00:00.000Z' } });
    });

    it('still shows Sam the Shift Sam was last notified of', async () => {
      expect(await shiftStartsOf(sam.id)).toEqual([MONDAY.startsAt]);
    });

    describe('when the Owner sends updates', () => {
      beforeEach(sendUpdates);

      it('shows Sam the latest times, with the notified times as the earlier ones', async () => {
        expect((await pageOf({ staffMemberId: sam.id })).body.shifts).toMatchObject([
          { id: monday.id, startsAt: '2026-11-16T11:00:00.000Z', previous: { startsAt: MONDAY.startsAt } },
        ]);
      });
    });
  });

  describe('when the Owner removes Sam from the Rota, with a Wednesday Shift added after publishing', () => {
    beforeEach(async () => {
      await addShift(sam.id, WEDNESDAY);
      await app.request('DELETE', `${await rotaPath()}/rows/${sam.id}`, { as: OWNER });
    });

    it('still shows Sam the Monday Shift, and not the Wednesday one Sam was never told about', async () => {
      expect(await shiftStartsOf(sam.id)).toEqual([MONDAY.startsAt]);
    });

    describe('when the Owner sends updates', () => {
      beforeEach(sendUpdates);

      it('shows Sam the Monday Shift as a Removed Shift', async () => {
        expect((await pageOf({ staffMemberId: sam.id })).body).toMatchObject({
          shifts: [],
          removedShifts: [{ id: monday.id }],
        });
      });
    });
  });

  describe('when Sam is archived with an unsent deletion', () => {
    let samsToken: string;

    beforeEach(async () => {
      samsToken = await tokenOf(sam.id);
      await app.request('DELETE', `${await rotaPath()}/shifts/${monday.id}`, { as: OWNER });
      await app.request('POST', `/api/venues/${venue.id}/staff-members/${sam.id}/archive`, { as: OWNER });
    });

    it("stops Sam's Staff Link working", async () => {
      expect((await pageOf({ staffMemberId: sam.id, token: samsToken })).status).toBe(404);
    });

    it('still lets Send Updates finish, with no one to notify', async () => {
      const response = await sendUpdates();
      expect(response.status).toBe(200);
    });
  });

  describe('when the Monday Shift has started and the Owner moves it later', () => {
    beforeEach(async () => {
      app.setClock('2026-11-16T09:30:00.000Z');
      await editShift({
        shiftId: monday.id,
        staffMemberId: sam.id,
        body: { startsAt: '2026-11-16T12:00:00.000Z', endsAt: '2026-11-16T20:00:00.000Z' },
      });
    });

    it('still shows Sam the Shift that started', async () => {
      expect((await pageOf({ staffMemberId: sam.id })).body.shifts.map(({ id }) => id)).toEqual([monday.id]);
    });
  });

  describe('when a Staff Member with no email has an unsent change and the Owner sends updates', () => {
    let kit: { id: string };
    let kitsShift: { id: string };

    beforeEach(async () => {
      kit = await createActiveStaffMember(app.db, venue.id, KIT);
      kitsShift = await addShift(kit.id, TUESDAY);
      await sendUpdates();
      await editShift({
        shiftId: kitsShift.id,
        staffMemberId: kit.id,
        body: { ...TUESDAY, startsAt: '2026-11-17T10:00:00.000Z' },
      });
      await sendUpdates();
    });

    it('shows the change on their Staff Link, since Send Updates marked them as told', async () => {
      expect(await shiftStartsOf(kit.id)).toEqual(['2026-11-17T10:00:00.000Z']);
    });
  });

  describe('when an email to Sam fails on Pro', () => {
    beforeEach(async () => {
      await moveVenueToPro(app.db, venue.id);
      app.outbox.failFor(SAM.email);
      await editShift({ shiftId: monday.id, staffMemberId: sam.id, body: { startsAt: '2026-11-16T10:00:00.000Z' } });
      await sendUpdates();
    });

    it('shows the change on the Staff Link, since Send Updates marked Sam as told', async () => {
      expect(await shiftStartsOf(sam.id)).toEqual(['2026-11-16T10:00:00.000Z']);
    });
  });

  describe('when the Owner reassigns the Monday Shift to Jo, with notes for Jo, and sends no update', () => {
    beforeEach(async () => {
      const jo = await createActiveStaffMember(app.db, venue.id, {
        ...SAM,
        name: 'Jo Bloggs',
        email: 'jo@example.com',
      });
      await editShift({ shiftId: monday.id, staffMemberId: jo.id, body: { notes: 'Jo only: ring the supplier' } });
    });

    it("keeps Jo's notes and Role off Sam's page, which still shows the Shift", async () => {
      expect((await pageOf({ staffMemberId: sam.id })).body.shifts).toMatchObject([
        { id: monday.id, notes: null, role: null },
      ]);
    });
  });
});
