import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createActiveStaffMember, createRotaFor, createUser, createVenueFor, firstDepartmentPath } from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const WEEK_START = '2026-11-16';
const SAM = { name: 'Sam Jones', role: 'Kitchen', email: 'sam@example.com', phone: null };
const MONDAY_9_TO_5 = { startsAt: '2026-11-16T09:00:00.000Z', endsAt: '2026-11-16T17:00:00.000Z' };

describe('Rota History when what it mentions is deleted', () => {
  let app: TestApp;
  let venue: { id: string };

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock('2026-11-14T10:00:00.000Z');
    await createUser(app.db, OWNER);
    venue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown', timeZone: 'Europe/London' });
    const sam = await createActiveStaffMember(app.db, venue.id, SAM);
    const rota = await createRotaFor(app.db, { venueId: venue.id, weekStart: WEEK_START });
    await app.db.rotaRow.create({ data: { rotaId: rota.id, staffMemberId: sam.id } });
    await app.request('POST', `${await firstDepartmentPath(app.db, venue.id)}/rotas/${WEEK_START}/shifts`, {
      as: OWNER,
      body: { staffMemberId: sam.id, ...MONDAY_9_TO_5 },
    });
  });

  afterEach(() => app.close());

  describe('when the Shift and the Staff Member it names are deleted', () => {
    beforeEach(async () => {
      const shift = await app.db.shift.findFirstOrThrow();
      await app.db.shift.delete({ where: { id: shift.id } });
      await app.db.staffMember.delete({ where: { id: shift.staffMemberId } });
    });

    it('keeps the entry, as it points at them without a foreign key', async () => {
      expect(await app.db.rotaHistoryEntry.count()).toBe(1);
    });
  });

  describe('when the User who made the change is deleted', () => {
    beforeEach(async () => {
      await app.db.venueMember.deleteMany({ where: { userId: OWNER.id } });
      await app.db.user.delete({ where: { id: OWNER.id } });
    });

    it('keeps the entry with no User', async () => {
      expect(await app.db.rotaHistoryEntry.findMany()).toMatchObject([{ kind: 'shift_added', userId: null }]);
    });
  });

  describe('when the Venue is deleted', () => {
    beforeEach(async () => {
      await app.db.venue.delete({ where: { id: venue.id } });
    });

    it('deletes its entries', async () => {
      expect(await app.db.rotaHistoryEntry.count()).toBe(0);
    });
  });
});
