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
const WEEK_START = '2026-11-16';
const SAM = { name: 'Sam Jones', role: 'Kitchen', email: 'sam@example.com', phone: null };

describe('POST /api/venues/:venueId/departments/:departmentId/rotas/:weekStart/publish history', () => {
  let app: TestApp;
  let response: Response;
  let venue: { id: string };
  let rota: { id: string; venueId: string };

  async function publish() {
    response = await app.request('POST', `${await firstDepartmentPath(app.db, venue.id)}/rotas/${WEEK_START}/publish`, {
      as: OWNER,
    });
  }

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock('2026-11-14T10:30:00.000Z');
    await createUser(app.db, OWNER);
    venue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown', timeZone: 'Europe/London' });
    const sam = await createActiveStaffMember(app.db, venue.id, SAM);
    rota = await createRotaFor(app.db, { venueId: venue.id, weekStart: WEEK_START });
    await createShift(app.db, {
      rota,
      staffMemberId: sam.id,
      startsAt: '2026-11-16T09:00:00.000Z',
      endsAt: '2026-11-16T17:00:00.000Z',
    });
  });

  afterEach(() => app.close());

  describe('when the Owner publishes the Rota', () => {
    beforeEach(publish);

    it('saves one entry with the User, the time and the Rota', async () => {
      expect(await app.db.rotaHistoryEntry.findMany()).toMatchObject([
        {
          venueId: venue.id,
          rotaId: rota.id,
          userId: OWNER.id,
          kind: 'published',
          occurredAt: new Date('2026-11-14T10:30:00.000Z'),
        },
      ]);
    });

    describe('when the Owner publishes it again', () => {
      beforeEach(publish);

      it('responds with 409', () => {
        expect(response.status).toBe(409);
      });

      it('saves no second entry', async () => {
        expect(await app.db.rotaHistoryEntry.count()).toBe(1);
      });
    });
  });
});
