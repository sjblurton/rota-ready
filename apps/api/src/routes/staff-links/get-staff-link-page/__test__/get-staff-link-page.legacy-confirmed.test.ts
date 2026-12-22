import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createRotaFor, createShift, createUser, createVenueFor, roleFor, firstDepartmentPath } from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const THURSDAY = { startsAt: '2026-11-19T09:00:00.000Z', endsAt: '2026-11-19T17:00:00.000Z', untilClose: false };

describe('GET /api/staff-links/:token', () => {
  let app: TestApp;
  let venue: { id: string };
  let thursday: { id: string };
  let shifts: { id: string; response: string }[];

  beforeEach(async () => {
    app = await startTestApp();
    await createUser(app.db, OWNER);
    venue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown', timeZone: 'Europe/London' });
    const added = await app.request('POST', `/api/venues/${venue.id}/staff-members`, {
      as: OWNER,
      body: {
        name: 'Sam Jones',
        email: 'sam@example.com',
        phone: null,
        roleId: (await roleFor(app.db, { venueId: venue.id, name: 'Kitchen' })).id,
      },
    });
    const sam = (await added.json()) as { id: string };
    const draft = await createRotaFor(app.db, { venueId: venue.id, weekStart: '2026-11-16' });
    thursday = await createShift(app.db, { rota: draft, staffMemberId: sam.id, ...THURSDAY });
    await app.request('POST', `${await firstDepartmentPath(app.db, venue.id)}/rotas/2026-11-16/publish`, {
      as: OWNER,
    });
    app.setClock('2026-11-18T12:00:00.000Z');
    await app.db.shift.update({ where: { id: thursday.id }, data: { response: 'confirmed' } });
    const link = await app.request('GET', `/api/venues/${venue.id}/staff-members/${sam.id}/staff-link`, {
      as: OWNER,
    });
    const { token } = (await link.json()) as { token: string };
    const page = await app.request('GET', `/api/staff-links/${token}`);
    ({ shifts } = (await page.json()) as { shifts: { id: string; response: string }[] });
  });

  afterEach(() => app.close());

  describe('when Sam answered a Shift as Confirmed before Seen existed', () => {
    it('shows Sam the Shift as Seen', () => {
      expect(shifts.find(({ id }) => id === thursday.id)?.response).toBe('seen');
    });
  });
});
