import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createPublishedRotaFor,
  createShift,
  createUser,
  createVenueFor,
  firstDepartmentPath,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const WEEK_START = '2026-11-16';
const SAM = { name: 'Sam Jones', role: 'Kitchen', email: 'sam@example.com', phone: null };
const JO = { name: 'Jo Bloggs', role: 'Kitchen', email: 'jo@example.com', phone: null };
const MONDAY = { startsAt: '2026-11-16T09:00:00.000Z', endsAt: '2026-11-16T17:00:00.000Z' };
const TUESDAY = { startsAt: '2026-11-17T09:00:00.000Z', endsAt: '2026-11-17T17:00:00.000Z' };
const WEDNESDAY = { startsAt: '2026-11-18T09:00:00.000Z', endsAt: '2026-11-18T17:00:00.000Z' };

describe('Send Updates for a Published Week left with unsent changes by the code before Staff Links waited for it', () => {
  let app: TestApp;
  let sam: { id: string };
  let jo: { id: string };
  let added: { id: string };
  let reassigned: { id: string };
  let retimed: { id: string };

  async function pageOf(staffMemberId: string) {
    const venueId = (await app.db.staffMember.findUniqueOrThrow({ where: { id: staffMemberId } })).venueId;
    const link = await app.request('GET', `/api/venues/${venueId}/staff-members/${staffMemberId}/staff-link`, {
      as: OWNER,
    });
    const { token } = (await link.json()) as { token: string };
    const page = await app.request('GET', `/api/staff-links/${token}`);
    return (await page.json()) as { shifts: { id: string; response: string }[]; removedShifts: { id: string }[] };
  }

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock('2026-11-14T10:00:00.000Z');
    await createUser(app.db, OWNER);
    const venue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown', timeZone: 'Europe/London' });
    sam = await createActiveStaffMember(app.db, venue.id, SAM);
    jo = await createActiveStaffMember(app.db, venue.id, JO);
    const rota = await createPublishedRotaFor(app.db, { venueId: venue.id, weekStart: WEEK_START });
    added = await createShift(app.db, { rota, staffMemberId: sam.id, ...MONDAY, notified: false });
    await app.db.shift.update({
      where: { id: added.id },
      data: { response: 'confirmed', respondedAt: new Date('2026-11-13T10:00:00.000Z') },
    });
    reassigned = await createShift(app.db, { rota, staffMemberId: jo.id, ...TUESDAY });
    await app.db.shift.update({
      where: { id: reassigned.id },
      data: { staffMemberId: sam.id },
    });
    retimed = await createShift(app.db, { rota, staffMemberId: sam.id, ...WEDNESDAY });
    await app.db.shift.update({
      where: { id: retimed.id },
      data: { startsAt: new Date('2026-11-18T10:00:00.000Z'), endsAt: new Date('2026-11-18T18:00:00.000Z') },
    });
    await app.request('POST', `${await firstDepartmentPath(app.db, venue.id)}/rotas/${WEEK_START}/send-updates`, {
      as: OWNER,
    });
  });

  afterEach(() => app.close());

  it('picks up the Shift added after Publish, the reassigned one and the re-timed one for Sam', async () => {
    expect((await pageOf(sam.id)).shifts.map(({ id }) => id).toSorted()).toEqual(
      [added.id, reassigned.id, retimed.id].toSorted(),
    );
  });

  it("starts the added Shift's answer again as Pending, even though Sam had Confirmed it", async () => {
    expect((await pageOf(sam.id)).shifts.find(({ id }) => id === added.id)?.response).toBe('pending');
  });

  it('shows Jo the reassigned Shift as Removed', async () => {
    expect((await pageOf(jo.id)).removedShifts.map(({ id }) => id)).toEqual([reassigned.id]);
  });
});
