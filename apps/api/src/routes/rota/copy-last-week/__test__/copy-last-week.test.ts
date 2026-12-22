import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ShiftResponse } from '#src/generated/prisma/client.js';
import {
  createActiveStaffMember,
  createArchivedStaffMember,
  createRotaFor,
  createShift,
  createUser,
  createVenueFor,
  roleFor,
  firstDepartmentPath,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';
import type { Db } from '#src/lib/db.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const LAST_WEEK = '2026-11-16';
const THIS_WEEK = '2026-11-23';
const SAM = { name: 'Sam Jones', role: 'Kitchen', email: 'sam@example.com', phone: null };
const JO = { name: 'Jo Bloggs', role: 'Floor', email: 'jo@example.com', phone: null };
const PAT = { name: 'Pat Gone', role: 'Bar', phone: null };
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

  describe('when last Week has no Shifts', () => {
    beforeEach(async () => {
      response = await app.request('POST', await copyPath(app.db, { venueId: ownVenue.id }), { as: OWNER });
    });

    it('responds with 200, an empty Draft Rota and nothing skipped', async () => {
      expect([response.status, await response.json()]).toMatchObject([
        200,
        { rota: { status: 'draft', shifts: [] }, skippedShifts: 0 },
      ]);
    });
  });

  describe('when this Week was saved with only Sam, Jo joined later, and last Week was only ever viewed', () => {
    let jo: { id: string };

    beforeEach(async () => {
      const thisWeek = await createRotaFor(app.db, { venueId: ownVenue.id, weekStart: THIS_WEEK });
      await app.db.rotaRow.create({ data: { rotaId: thisWeek.id, staffMemberId: sam.id } });
      jo = await createActiveStaffMember(app.db, ownVenue.id, JO);
      response = await app.request('POST', await copyPath(app.db, { venueId: ownVenue.id }), { as: OWNER });
    });

    it("lists Jo on this Week, as last Week's screen showed", async () => {
      const rows = await app.db.rotaRow.findMany({
        where: { rota: { weekStart: new Date(`${THIS_WEEK}T00:00:00Z`) } },
      });
      expect(rows.map(({ staffMemberId }) => staffMemberId).toSorted()).toEqual([sam.id, jo.id].toSorted());
    });

    it('saves nothing for last Week', async () => {
      expect(await app.db.rota.count({ where: { weekStart: new Date(`${LAST_WEEK}T00:00:00Z`) } })).toBe(0);
    });
  });

  describe("when last Week had Shifts for Sam and Jo, a deleted one, and one for Pat, who's archived", () => {
    let jo: { id: string };
    let pat: { id: string };

    beforeEach(async () => {
      jo = await createActiveStaffMember(app.db, ownVenue.id, JO);
      pat = await createArchivedStaffMember(app.db, ownVenue.id, PAT);
      const lastWeek = await createRotaFor(app.db, { venueId: ownVenue.id, weekStart: LAST_WEEK });
      const samsMonday = await createShift(app.db, { rota: lastWeek, staffMemberId: sam.id, ...LAST_MONDAY_9_TO_5 });
      await app.db.shift.update({
        where: { id: samsMonday.id },
        data: {
          roleId: (await roleFor(app.db, { venueId: ownVenue.id, name: 'Bar' })).id,
          notes: 'Cash up',
          response: ShiftResponse.confirmed,
          respondedAt: new Date('2026-11-15T08:00:00.000Z'),
        },
      });
      await createShift(app.db, {
        rota: lastWeek,
        staffMemberId: jo.id,
        startsAt: '2026-11-17T18:00:00.000Z',
        endsAt: '2026-11-17T23:00:00.000Z',
      });
      const deleted = await createShift(app.db, {
        rota: lastWeek,
        staffMemberId: jo.id,
        startsAt: '2026-11-19T09:00:00.000Z',
        endsAt: '2026-11-19T17:00:00.000Z',
      });
      await app.db.shift.update({
        where: { id: deleted.id },
        data: { deletedAt: new Date('2026-11-15T08:00:00.000Z') },
      });
      await createShift(app.db, {
        rota: lastWeek,
        staffMemberId: pat.id,
        startsAt: '2026-11-18T09:00:00.000Z',
        endsAt: '2026-11-18T17:00:00.000Z',
      });
    });

    describe('when the Owner copies last Week into this Week', () => {
      beforeEach(async () => {
        response = await app.request('POST', await copyPath(app.db, { venueId: ownVenue.id }), { as: OWNER });
      });

      it("responds with 200 and this Week's Draft Rota with Sam's and Jo's Shifts a Week later", async () => {
        const { rota } = (await response.json()) as CopyResult;
        expect([response.status, rota.status, rota.shifts]).toMatchObject([
          200,
          'draft',
          [
            {
              staffMemberId: sam.id,
              startsAt: '2026-11-23T09:00:00.000Z',
              endsAt: '2026-11-23T17:00:00.000Z',
            },
            {
              staffMemberId: jo.id,
              startsAt: '2026-11-24T18:00:00.000Z',
              endsAt: '2026-11-24T23:00:00.000Z',
            },
          ],
        ]);
      });

      it('reports nothing skipped', async () => {
        expect(((await response.json()) as CopyResult).skippedShifts).toBe(0);
      });

      it("keeps Sam's Role and notes", async () => {
        const { rota } = (await response.json()) as CopyResult;
        expect(rota.shifts[0]).toMatchObject({ role: 'Bar', notes: 'Cash up' });
      });

      it('resets the Shift Response to Pending', async () => {
        expect(
          await app.db.shift.findMany({
            where: inWeek(THIS_WEEK),
            select: { response: true, respondedAt: true },
          }),
        ).toEqual([
          { response: 'pending', respondedAt: null },
          { response: 'pending', respondedAt: null },
        ]);
      });

      it("doesn't copy Pat's Shift", async () => {
        expect(await app.db.shift.count({ where: { staffMemberId: pat.id, ...inWeek(THIS_WEEK) } })).toBe(0);
      });

      it('leaves last Week unchanged', async () => {
        expect(await app.db.shift.count({ where: inWeek(LAST_WEEK) })).toBe(4);
      });
    });
  });

  describe("when last Week's Sunday Overnight Shift runs into a Monday Shift that would be copied", () => {
    beforeEach(async () => {
      const lastWeek = await createRotaFor(app.db, { venueId: ownVenue.id, weekStart: LAST_WEEK });
      await createShift(app.db, {
        rota: lastWeek,
        staffMemberId: sam.id,
        startsAt: '2026-11-16T01:00:00.000Z',
        endsAt: '2026-11-16T05:00:00.000Z',
      });
      await createShift(app.db, {
        rota: lastWeek,
        staffMemberId: sam.id,
        startsAt: '2026-11-22T22:00:00.000Z',
        endsAt: '2026-11-23T03:00:00.000Z',
      });
      response = await app.request('POST', await copyPath(app.db, { venueId: ownVenue.id }), { as: OWNER });
    });

    it('copies the Sunday Shift but not the Monday one that would overlap it', async () => {
      expect(((await response.json()) as CopyResult).rota.shifts).toMatchObject([
        { startsAt: '2026-11-29T22:00:00.000Z', endsAt: '2026-11-30T03:00:00.000Z' },
      ]);
    });

    it('reports one Shift skipped', async () => {
      expect(((await response.json()) as CopyResult).skippedShifts).toBe(1);
    });
  });
});
