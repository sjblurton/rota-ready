import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createPublishedRotaFor,
  createRotaFor,
  createShift,
  createUser,
  createVenueFor,
  firstDepartmentPath,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const LAST_WEEK = '2026-11-16';
const THIS_WEEK = '2026-11-23';
const SAM = { name: 'Sam Jones', role: 'Kitchen', email: 'sam@example.com', phone: null };
const LAST_MONDAY_9_TO_5 = { startsAt: '2026-11-16T09:00:00.000Z', endsAt: '2026-11-16T17:00:00.000Z' };
const THIS_MONDAY_9_TO_5 = { startsAt: '2026-11-23T09:00:00.000Z', endsAt: '2026-11-23T17:00:00.000Z' };

describe('POST /api/venues/:venueId/departments/:departmentId/rotas/:weekStart/copy-last-week history', () => {
  let app: TestApp;
  let response: Response;
  let venue: { id: string };
  let sam: { id: string; usualRoleId: string };

  async function copy() {
    response = await app.request(
      'POST',
      `${await firstDepartmentPath(app.db, venue.id)}/rotas/${THIS_WEEK}/copy-last-week`,
      {
        as: OWNER,
      },
    );
  }

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock('2026-11-20T10:00:00.000Z');
    await createUser(app.db, OWNER);
    venue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown', timeZone: 'Europe/London' });
    sam = await createActiveStaffMember(app.db, venue.id, SAM);
    await createShift(app.db, {
      rota: await createRotaFor(app.db, { venueId: venue.id, weekStart: LAST_WEEK }),
      staffMemberId: sam.id,
      ...LAST_MONDAY_9_TO_5,
    });
  });

  afterEach(() => app.close());

  describe('when the Owner copies last Week', () => {
    beforeEach(copy);

    it('saves one entry holding the Shifts it added, with their IDs', async () => {
      const rota = await app.db.rota.findFirstOrThrow({ where: { weekStart: new Date(`${THIS_WEEK}T00:00:00Z`) } });
      const copied = await app.db.shift.findFirstOrThrow({ where: { rotaId: rota.id } });
      expect(await app.db.rotaHistoryEntry.findMany()).toMatchObject([
        {
          venueId: venue.id,
          rotaId: rota.id,
          userId: OWNER.id,
          kind: 'copied_last_week',
          after: {
            shifts: [
              {
                shiftId: copied.id,
                staffMemberId: sam.id,
                roleId: sam.usualRoleId,
                ...THIS_MONDAY_9_TO_5,
                untilClose: false,
                notes: null,
              },
            ],
          },
          occurredAt: new Date('2026-11-20T10:00:00.000Z'),
        },
      ]);
    });
  });

  describe('when this Week was saved with Pat and Sam, and last Week listed Jo, who has no Shift', () => {
    let jo: { id: string };
    let pat: { id: string };

    beforeEach(async () => {
      jo = await createActiveStaffMember(app.db, venue.id, { ...SAM, name: 'Jo Bloggs', email: 'jo@example.com' });
      pat = await createActiveStaffMember(app.db, venue.id, { ...SAM, name: 'Pat Other', email: 'pat@example.com' });
      const lastWeek = await app.db.rota.findFirstOrThrow({ where: { weekStart: new Date(`${LAST_WEEK}T00:00:00Z`) } });
      await app.db.rotaRow.create({ data: { rotaId: lastWeek.id, staffMemberId: jo.id } });
      const thisWeek = await createRotaFor(app.db, { venueId: venue.id, weekStart: THIS_WEEK });
      await app.db.rotaRow.createMany({
        data: [pat, sam].map(({ id }) => ({ rotaId: thisWeek.id, staffMemberId: id })),
      });
      await copy();
    });

    it('lists only Jo, as Pat and Sam were already on the Week', async () => {
      const entry = await app.db.rotaHistoryEntry.findFirstOrThrow({ where: { kind: 'copied_last_week' } });
      expect((entry.after as { rowStaffMemberIds: string[] }).rowStaffMemberIds.toSorted()).toEqual([jo.id]);
    });
  });

  describe('when this Week is already Published', () => {
    beforeEach(async () => {
      await createPublishedRotaFor(app.db, { venueId: venue.id, weekStart: THIS_WEEK });
      await copy();
    });

    it('responds with 409', () => {
      expect(response.status).toBe(409);
    });

    it('saves no entry', async () => {
      expect(await app.db.rotaHistoryEntry.count()).toBe(0);
    });
  });
});
