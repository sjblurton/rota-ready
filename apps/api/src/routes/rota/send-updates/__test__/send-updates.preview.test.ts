import { plan } from '@rota-ready/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createRotaFor,
  createShift,
  createUser,
  createVenueFor,
  firstDepartmentPath,
  moveVenueToPreview,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const WEEK_START = '2026-11-16';
const SAM = { name: 'Sam Jones', role: 'Kitchen', email: 'sam@example.com', phone: null };
const MONDAY_9_TO_5 = { startsAt: '2026-11-16T09:00:00.000Z', endsAt: '2026-11-16T17:00:00.000Z' };
const MONDAY_10_TO_5 = { startsAt: '2026-11-16T10:00:00.000Z', endsAt: '2026-11-16T17:00:00.000Z' };

describe('POST /api/venues/:venueId/departments/:departmentId/rotas/:weekStart/send-updates', () => {
  let app: TestApp;
  let response: Response;

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock('2026-11-14T10:00:00.000Z');
    await createUser(app.db, OWNER);
  });

  afterEach(() => app.close());

  describe("when the Venue is on Preview and Sam's Published Monday Shift moves an hour later", () => {
    let sam: { id: string };

    beforeEach(async () => {
      const venue = await createVenueFor(app.db, OWNER.id, {
        name: 'The Crown',
        timeZone: 'Europe/London',
        plan: plan.free,
      });
      await moveVenueToPreview(app.db, venue.id);
      const rotaPath = `${await firstDepartmentPath(app.db, venue.id)}/rotas/${WEEK_START}`;
      sam = await createActiveStaffMember(app.db, venue.id, SAM);
      const rota = await createRotaFor(app.db, { venueId: venue.id, weekStart: WEEK_START });
      const samsMonday = await createShift(app.db, { rota, staffMemberId: sam.id, ...MONDAY_9_TO_5 });
      await app.request('POST', `${rotaPath}/publish`, { as: OWNER });
      app.outbox.sent.length = 0;
      await app.request('PATCH', `${rotaPath}/shifts/${samsMonday.id}`, {
        as: OWNER,
        body: { staffMemberId: sam.id, ...MONDAY_10_TO_5 },
      });
      response = await app.request('POST', `${rotaPath}/send-updates`, { as: OWNER });
    });

    it('responds with 200 and Sam as emailed by Rota Ready, as on Pro', async () => {
      const body = (await response.json()) as { notifiedBy: string; emails: { name: string; status: string }[] };
      expect([response.status, body.notifiedBy, body.emails.map(({ name, status }) => [name, status])]).toEqual([
        200,
        'rota_ready',
        [[SAM.name, 'sent']],
      ]);
    });

    it('emails Sam', () => {
      expect(app.outbox.sent.map((email) => email.to)).toEqual([SAM.email]);
    });
  });
});
