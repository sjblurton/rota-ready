import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createRotaFor,
  createShift,
  createUser,
  createVenueFor,
  firstDepartmentPath,
} from '#test/seed.js';
import { startTestApp, type StaffMemberLock, type TestApp } from '#test/test-app.js';
import type { Db } from '#src/lib/db.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const LAST_WEEK = '2026-11-16';
const THIS_WEEK = '2026-11-23';
const SAM = { name: 'Sam Jones', role: 'Kitchen', email: 'sam@example.com', phone: null };
const JO = { name: 'Jo Bloggs', role: 'Floor', email: 'jo@example.com', phone: null };
const LAST_MONDAY_9_TO_5 = {
  startsAt: '2026-11-16T09:00:00.000Z',
  endsAt: '2026-11-16T17:00:00.000Z',
};

interface CopyResult {
  rota: {
    status: string;
    shifts: {
      staffMemberId: string;
      startsAt: string;
      endsAt: string;
      role: string | null;
      notes: string | null;
    }[];
  };
  skippedShifts: number;
}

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
  let sam: { id: string; usualRoleId: string };

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock('2026-11-20T10:00:00.000Z');
    await createUser(app.db, OWNER);
    ownVenue = await createVenueFor(app.db, OWNER.id, {
      name: 'The Crown',
      timeZone: 'Europe/London',
    });
    sam = await createActiveStaffMember(app.db, ownVenue.id, SAM);
  });

  afterEach(() => app.close());

  describe("when the Owner copies last Week while another request holds Sam's row lock", () => {
    let jo: { id: string };
    let thisWeek: { id: string; venueId: string; departmentId: string };
    let lock: StaffMemberLock;
    let pending: Promise<Response>;

    beforeEach(async () => {
      jo = await createActiveStaffMember(app.db, ownVenue.id, JO);
      const lastWeek = await createRotaFor(app.db, { venueId: ownVenue.id, weekStart: LAST_WEEK });
      await createShift(app.db, { rota: lastWeek, staffMemberId: sam.id, ...LAST_MONDAY_9_TO_5 });
      await createShift(app.db, {
        rota: lastWeek,
        staffMemberId: jo.id,
        startsAt: '2026-11-17T18:00:00.000Z',
        endsAt: '2026-11-17T23:00:00.000Z',
      });
      thisWeek = await createRotaFor(app.db, { venueId: ownVenue.id, weekStart: THIS_WEEK });
      lock = await app.holdStaffMemberLock(sam.id);
      pending = app.request('POST', await copyPath(app.db, { venueId: ownVenue.id }), { as: OWNER });
      await lock.waitForBlockedRequest();
    });

    describe('when that request archives Sam and commits', () => {
      beforeEach(async () => {
        await lock.commitAfter((tx) =>
          tx.staffMember.update({
            where: { id: sam.id },
            data: { archivedAt: new Date('2026-11-20T09:00:00.000Z'), email: null },
          }),
        );
        response = await pending;
      });

      it("responds with only Jo's Shift", async () => {
        const { rota } = (await response.json()) as CopyResult;
        expect(rota.shifts.map(({ staffMemberId }) => staffMemberId)).toEqual([jo.id]);
      });

      it('reports one Shift skipped', async () => {
        expect(((await response.json()) as CopyResult).skippedShifts).toBe(1);
      });

      it('stores no Shift for Sam this Week', async () => {
        expect(await app.db.shift.count({ where: { staffMemberId: sam.id, ...inWeek(THIS_WEEK) } })).toBe(0);
      });
    });

    describe('when that request adds a Shift for Sam overlapping the Monday copy and commits', () => {
      beforeEach(async () => {
        await lock.commitAfter((tx) =>
          tx.shift.create({
            data: {
              venueId: thisWeek.venueId,
              rotaId: thisWeek.id,
              departmentId: thisWeek.departmentId,
              staffMemberId: sam.id,
              roleId: sam.usualRoleId,
              startsAt: new Date('2026-11-23T12:00:00.000Z'),
              endsAt: new Date('2026-11-23T20:00:00.000Z'),
            },
          }),
        );
        response = await pending;
      });

      it('reports one Shift skipped', async () => {
        expect(((await response.json()) as CopyResult).skippedShifts).toBe(1);
      });

      it("stores only the other request's Shift for Sam this Week", async () => {
        expect(
          await app.db.shift.findMany({
            where: { staffMemberId: sam.id, ...inWeek(THIS_WEEK) },
            select: { startsAt: true },
          }),
        ).toEqual([{ startsAt: new Date('2026-11-23T12:00:00.000Z') }]);
      });
    });
  });
});
