import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createRotaFor,
  createShiftNeed,
  createUser,
  createVenueFor,
  firstDepartmentPath,
  moveVenueToPreview,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const NEXT_WEEK = '2026-01-12';
const SAM = { name: 'Sam Jones', role: 'Chef', email: 'sam@example.com', phone: '07700 900123' };
const TUESDAY_9_TO_5 = { staff_member: 's1', date: '2026-01-13', start: '09:00', end: '17:00', role: 'Chef' };
const WEDNESDAY_10_TO_2 = { staff_member: 's1', date: '2026-01-14', start: '10:00', end: '14:00', role: 'Chef' };
const UNKNOWN_STAFF_MEMBER = { ...TUESDAY_9_TO_5, staff_member: 's9', date: '2026-01-15' };

describe('POST /api/venues/:venueId/departments/:departmentId/rotas/:weekStart/draft history', () => {
  let app: TestApp;
  let venue: { id: string };
  let sam: { id: string; usualRoleId: string };

  beforeEach(async () => {
    app = await startTestApp();
    await createUser(app.db, OWNER);
    venue = await createVenueFor(app.db, OWNER.id, {
      name: 'The Crown',
      timeZone: 'Europe/London',
      firstDepartment: 'Kitchen',
    });
    await moveVenueToPreview(app.db, venue.id);
    sam = await createActiveStaffMember(app.db, venue.id, SAM);
    await createShiftNeed(app.db, { venueId: venue.id, roleName: SAM.role });
    await createRotaFor(app.db, { venueId: venue.id, weekStart: NEXT_WEEK });
    app.answerModel.callToolWith([[TUESDAY_9_TO_5, WEDNESDAY_10_TO_2, UNKNOWN_STAFF_MEMBER]]);
    const response = await app.request(
      'POST',
      `${await firstDepartmentPath(app.db, venue.id)}/rotas/${NEXT_WEEK}/draft`,
      {
        as: OWNER,
        body: { instructions: null },
      },
    );
    await response.text();
  });

  afterEach(() => app.close());

  it('saves one entry for each Shift it saved, by the User who ran it, and none for the skipped one', async () => {
    const rota = await app.db.rota.findFirstOrThrow();
    const shifts = await app.db.shift.findMany({ orderBy: { startsAt: 'asc' } });
    const entries = await app.db.rotaHistoryEntry.findMany({ where: { kind: 'shift_drafted' } });
    expect(shifts).toHaveLength(2);
    expect(entries.map(({ shiftId }) => shiftId).toSorted((a, b) => String(a).localeCompare(String(b)))).toEqual(
      shifts.map(({ id }) => id).toSorted(),
    );
    expect(entries.map(({ venueId, rotaId, userId, kind }) => ({ venueId, rotaId, userId, kind }))).toEqual(
      shifts.map(() => ({ venueId: venue.id, rotaId: rota.id, userId: OWNER.id, kind: 'shift_drafted' })),
    );
  });

  it('saves one row_added entry for Sam, who was not on the saved Week, not one for each Shift', async () => {
    expect(await app.db.rotaHistoryEntry.findMany({ where: { kind: 'row_added' } })).toMatchObject([
      { userId: OWNER.id, staffMemberId: sam.id },
    ]);
  });

  it('holds the values of a drafted Shift', async () => {
    const tuesday = await app.db.shift.findFirstOrThrow({ orderBy: { startsAt: 'asc' } });
    expect(await app.db.rotaHistoryEntry.findFirstOrThrow({ where: { shiftId: tuesday.id } })).toMatchObject({
      after: {
        staffMemberId: sam.id,
        roleId: sam.usualRoleId,
        startsAt: '2026-01-13T09:00:00.000Z',
        endsAt: '2026-01-13T17:00:00.000Z',
        untilClose: false,
        notes: null,
      },
    });
  });
});
