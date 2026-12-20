import { plan, type SendUpdatesResult } from '@rota-ready/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createUser,
  createVenueFor,
  moveVenueToPro,
  firstDepartmentPath,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const OTHER_OWNER = { id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c', email: 'other@example.com' };
const SAM = { name: 'Sam Jones', role: 'Bar', email: 'sam@example.com', phone: null };
const JO = { name: 'Jo Bloggs', role: 'Floor', email: 'jo@example.com', phone: null };
const WEEK_START = '2026-11-16';
const MONDAY = 1;
const TUESDAY = 2;
const MONDAY_18_00 = '2026-11-16T18:00:00.000Z';
const MONDAY_19_00 = '2026-11-16T19:00:00.000Z';
const TUESDAY_18_00 = '2026-11-17T18:00:00.000Z';
const MONDAY_MIDNIGHT = '2026-11-17T00:00:00.000Z';
const TUESDAY_MIDNIGHT = '2026-11-18T00:00:00.000Z';

type OwnerNotifiesSendUpdatesResult = Extract<SendUpdatesResult, { notifiedBy: 'owner' }>;

describe('POST /api/venues/:venueId/departments/:departmentId/rotas/:weekStart/send-updates with Until Close Shifts', () => {
  let app: TestApp;
  let response: Response;
  let venue: { id: string };
  let sam: { id: string };
  let jo: { id: string };
  let samsMonday: { id: string };
  let josTuesday: { id: string };

  async function rotaPath() {
    return `${await firstDepartmentPath(app.db, venue.id)}/rotas/${WEEK_START}`;
  }

  async function addShift(body: object) {
    const added = await app.request('POST', `${await rotaPath()}/shifts`, { as: OWNER, body });
    return (await added.json()) as { id: string };
  }

  async function editShift(shiftId: string, body: object) {
    return app.request('PATCH', `${await rotaPath()}/shifts/${shiftId}`, { as: OWNER, body });
  }

  function emailTo(address: string) {
    return app.outbox.sent.find((email) => email.to === address)?.text;
  }

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock('2026-11-14T10:00:00.000Z');
    await createUser(app.db, OWNER);
    venue = await createVenueFor(app.db, OWNER.id, {
      name: 'The Crown',
      timeZone: 'Europe/London',
      plan: plan.free,
    });
    sam = await createActiveStaffMember(app.db, venue.id, SAM);
    jo = await createActiveStaffMember(app.db, venue.id, JO);
    await app.request('PUT', `${await firstDepartmentPath(app.db, venue.id)}/opening-hours`, {
      as: OWNER,
      body: { weekdays: [MONDAY, TUESDAY], periods: [{ opensAt: '18:00', closesAt: '23:00' }] },
    });
    samsMonday = await addShift({ staffMemberId: sam.id, startsAt: MONDAY_18_00, untilClose: true });
    josTuesday = await addShift({ staffMemberId: jo.id, startsAt: TUESDAY_18_00, untilClose: true });
  });

  afterEach(() => app.close());

  describe('when the Venue is on Free, both Until Close Shifts were notified, and the Owner changes them', () => {
    let result: OwnerNotifiesSendUpdatesResult;

    beforeEach(async () => {
      await app.request('POST', `${await rotaPath()}/publish`, { as: OWNER });
      await editShift(samsMonday.id, { staffMemberId: sam.id, startsAt: MONDAY_19_00, untilClose: true });
      await app.request('DELETE', `${await rotaPath()}/shifts/${josTuesday.id}`, { as: OWNER });
    });

    describe('when a member of another venue sends updates', () => {
      beforeEach(async () => {
        await createUser(app.db, OTHER_OWNER);
        await createVenueFor(app.db, OTHER_OWNER.id, { name: 'The Anchor', timeZone: 'Europe/London' });
        response = await app.request('POST', `${await rotaPath()}/send-updates`, { as: OTHER_OWNER });
      });

      it('responds with 404', () => {
        expect(response.status).toBe(404);
      });
    });

    describe('when the Owner sends updates', () => {
      beforeEach(async () => {
        response = await app.request('POST', `${await rotaPath()}/send-updates`, { as: OWNER });
        result = (await response.json()) as OwnerNotifiesSendUpdatesResult;
      });

      it("says Sam's Shift changed, Until Close both before and after", () => {
        expect(result.staffMembers.find(({ name }) => name === SAM.name)?.updates).toEqual([
          {
            kind: 'changed',
            startsAt: MONDAY_19_00,
            endsAt: MONDAY_MIDNIGHT,
            untilClose: true,
            previous: { startsAt: MONDAY_18_00, endsAt: MONDAY_MIDNIGHT, untilClose: true },
          },
        ]);
      });

      it("says Jo's Until Close Shift was removed", () => {
        expect(result.staffMembers.find(({ name }) => name === JO.name)?.updates).toEqual([
          { kind: 'removed', startsAt: TUESDAY_18_00, endsAt: TUESDAY_MIDNIGHT, untilClose: true },
        ]);
      });
    });
  });

  describe('when the Venue is on Pro and both Until Close Shifts were notified', () => {
    beforeEach(async () => {
      await moveVenueToPro(app.db, venue.id);
      await app.request('POST', `${await rotaPath()}/publish`, { as: OWNER });
      app.outbox.sent.length = 0;
    });

    describe("when the Owner moves Sam's to 19:00, gives Jo's an end of 23:00 and sends updates", () => {
      beforeEach(async () => {
        await editShift(samsMonday.id, { staffMemberId: sam.id, startsAt: MONDAY_19_00, untilClose: true });
        await editShift(josTuesday.id, {
          staffMemberId: jo.id,
          startsAt: TUESDAY_18_00,
          untilClose: false,
          endsAt: '2026-11-17T23:00:00.000Z',
        });
        await app.request('POST', `${await rotaPath()}/send-updates`, { as: OWNER });
      });

      it('emails Sam the new start until close, and what it was', () => {
        expect(emailTo(SAM.email)).toContain('- Mon 16 Nov, 19:00–close: was 18:00–close');
      });

      it('emails Jo the new end, and that it was until close', () => {
        expect(emailTo(JO.email)).toContain('- Tue 17 Nov, 18:00–23:00: was 18:00–close');
      });
    });

    describe("when the Owner deletes Jo's Shift and sends updates", () => {
      beforeEach(async () => {
        await app.request('DELETE', `${await rotaPath()}/shifts/${josTuesday.id}`, { as: OWNER });
        await app.request('POST', `${await rotaPath()}/send-updates`, { as: OWNER });
      });

      it('emails Jo that the Until Close Shift was removed', () => {
        expect(emailTo(JO.email)).toContain("- Tue 17 Nov, 18:00–close: removed, so you don't need to work it");
      });

      it('does not email Sam', () => {
        expect(emailTo(SAM.email)).toBeUndefined();
      });
    });
  });
});
