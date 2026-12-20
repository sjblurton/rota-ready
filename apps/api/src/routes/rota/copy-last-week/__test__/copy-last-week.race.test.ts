import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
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
const JO = { name: 'Jo Bloggs', role: 'Floor', email: 'jo@example.com', phone: null };

describe('POST /api/venues/:venueId/departments/:departmentId/rotas/:weekStart/copy-last-week from two tabs at once', () => {
  let app: TestApp;
  let venue: { id: string };
  let sam: { id: string };
  let jo: { id: string };

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock('2026-11-20T10:00:00.000Z');
    await createUser(app.db, OWNER);
    venue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown', timeZone: 'Europe/London' });
    sam = await createActiveStaffMember(app.db, venue.id, SAM);
    jo = await createActiveStaffMember(app.db, venue.id, JO);
    const lastWeek = await createRotaFor(app.db, { venueId: venue.id, weekStart: LAST_WEEK });
    await createShift(app.db, {
      rota: lastWeek,
      staffMemberId: sam.id,
      startsAt: '2026-11-16T09:00:00.000Z',
      endsAt: '2026-11-16T17:00:00.000Z',
    });
    await createShift(app.db, {
      rota: lastWeek,
      staffMemberId: jo.id,
      startsAt: '2026-11-17T18:00:00.000Z',
      endsAt: '2026-11-17T23:00:00.000Z',
    });
  });

  afterEach(() => app.close());

  describe('when the second Copy Last Week waits on the Rota while the first copies and commits', () => {
    let responses: Response[];

    beforeEach(async () => {
      const thisWeek = await createRotaFor(app.db, { venueId: venue.id, weekStart: THIS_WEEK });
      const lock = await app.holdRotaLock(thisWeek.id);
      const path = `${await firstDepartmentPath(app.db, venue.id)}/rotas/${THIS_WEEK}/copy-last-week`;
      const copy = () => app.request('POST', path, { as: OWNER });
      responses = await lock.releaseInOrder([copy, copy]);
    });

    it('copies the Week for the first request', () => {
      expect(responses[0]?.status).toBe(200);
    });

    it('refuses the second with 409 and the rota_has_shifts code', async () => {
      expect([responses[1]?.status, await responses[1]?.json()]).toEqual([409, { code: 'rota_has_shifts' }]);
    });

    it('stores each of last Week’s Shifts once this Week', async () => {
      const stored = await app.db.shift.findMany({
        where: { rota: { weekStart: new Date(`${THIS_WEEK}T00:00:00Z`) } },
        select: { staffMemberId: true },
      });
      expect(stored.map(({ staffMemberId }) => staffMemberId).toSorted()).toEqual([sam.id, jo.id].toSorted());
    });
  });
});
