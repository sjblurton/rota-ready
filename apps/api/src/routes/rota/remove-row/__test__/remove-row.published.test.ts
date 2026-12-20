import { plan, type SendUpdatesResult } from '@rota-ready/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createRotaFor,
  createShift,
  createUser,
  createVenueFor,
  firstDepartmentOf,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const WEEK_START = '2026-11-16';
const SAM = { name: 'Sam Jones', role: 'Chef', email: 'sam@example.com', phone: null };
const JO = { name: 'Jo Bloggs', role: 'Chef', email: 'jo@example.com', phone: null };
const MONDAY_9_TO_5 = { startsAt: '2026-11-16T09:00:00.000Z', endsAt: '2026-11-16T17:00:00.000Z' };
const WEDNESDAY_9_TO_5 = { startsAt: '2026-11-18T09:00:00.000Z', endsAt: '2026-11-18T17:00:00.000Z' };
const FRIDAY_9_TO_5 = { startsAt: '2026-11-20T09:00:00.000Z', endsAt: '2026-11-20T17:00:00.000Z' };

type OwnerNotifiesSendUpdatesResult = Extract<SendUpdatesResult, { notifiedBy: 'owner' }>;

interface RotaResponse {
  rows: { staffMemberId: string }[];
  shifts: { staffMemberId: string; startsAt: string }[];
  removedShifts: { staffMemberId: string; startsAt: string }[];
}

describe('DELETE /api/venues/:venueId/departments/:departmentId/rotas/:weekStart/rows/:staffMemberId on a Published Rota', () => {
  let app: TestApp;
  let response: Response;
  let venue: { id: string };
  let kitchen: { id: string };
  let sam: { id: string };
  let jo: { id: string };

  function rotaPath() {
    return `/api/venues/${venue.id}/departments/${kitchen.id}/rotas/${WEEK_START}`;
  }

  async function rota() {
    return (await (await app.request('GET', rotaPath(), { as: OWNER })).json()) as RotaResponse;
  }

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock('2026-11-14T10:00:00.000Z');
    await createUser(app.db, OWNER);
    venue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown', timeZone: 'Europe/London', plan: plan.free });
    kitchen = await firstDepartmentOf(app.db, venue.id);
    sam = await createActiveStaffMember(app.db, venue.id, SAM);
    jo = await createActiveStaffMember(app.db, venue.id, JO);
    const draft = await createRotaFor(app.db, { venueId: venue.id, weekStart: WEEK_START });
    await createShift(app.db, { rota: draft, staffMemberId: sam.id, ...MONDAY_9_TO_5 });
    await createShift(app.db, { rota: draft, staffMemberId: jo.id, ...MONDAY_9_TO_5 });
    await createShift(app.db, { rota: draft, staffMemberId: jo.id, ...WEDNESDAY_9_TO_5 });
    await app.request('POST', `${rotaPath()}/publish`, { as: OWNER });
    await app.request('POST', `${rotaPath()}/shifts`, {
      as: OWNER,
      body: { staffMemberId: jo.id, ...FRIDAY_9_TO_5, untilClose: false },
    });
  });

  afterEach(() => app.close());

  describe('when the Owner removes Jo, who was notified about Monday and Wednesday and has a new Friday Shift', () => {
    beforeEach(async () => {
      response = await app.request('DELETE', `${rotaPath()}/rows/${jo.id}`, { as: OWNER });
    });

    it('responds with 204', () => {
      expect(response.status).toBe(204);
    });

    it('lists only Sam, and only his Shift, on the Rota', async () => {
      expect(await rota()).toMatchObject({
        rows: [{ staffMemberId: sam.id }],
        shifts: [{ staffMemberId: sam.id }],
      });
    });

    it("shows Jo's Monday and Wednesday as Removed Shifts", async () => {
      expect((await rota()).removedShifts).toMatchObject([
        { staffMemberId: jo.id, startsAt: MONDAY_9_TO_5.startsAt },
        { staffMemberId: jo.id, startsAt: WEDNESDAY_9_TO_5.startsAt },
      ]);
    });

    it('deletes the Friday Shift, which Jo was never told about', async () => {
      expect(
        await app.db.shift.count({ where: { staffMemberId: jo.id, startsAt: new Date(FRIDAY_9_TO_5.startsAt) } }),
      ).toBe(0);
    });

    describe('when the Owner sends updates', () => {
      let result: OwnerNotifiesSendUpdatesResult;

      beforeEach(async () => {
        const sent = await app.request('POST', `${rotaPath()}/send-updates`, { as: OWNER });
        result = (await sent.json()) as OwnerNotifiesSendUpdatesResult;
      });

      it('tells only Jo, that Monday and Wednesday were removed', () => {
        expect(result.staffMembers.map(({ name, updates }) => ({ name, updates }))).toEqual([
          {
            name: JO.name,
            updates: [
              { kind: 'removed', ...MONDAY_9_TO_5, untilClose: false },
              { kind: 'removed', ...WEDNESDAY_9_TO_5, untilClose: false },
            ],
          },
        ]);
      });

      it('shows no Removed Shifts on the Rota afterwards', async () => {
        expect((await rota()).removedShifts).toEqual([]);
      });
    });
  });
});
