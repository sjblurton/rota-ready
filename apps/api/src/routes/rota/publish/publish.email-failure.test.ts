import { plan } from '@rota-ready/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createArchivedStaffMember,
  createRotaFor,
  createShift,
  createUser,
  createVenueFor,
  moveVenueToPro,
  firstDepartmentPath,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';
import type { Db } from '#src/lib/db.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const WEEK_START = '2026-11-16';
const SAM = { name: 'Sam Jones', role: 'Kitchen', email: 'sam@example.com', phone: null };
const JO = { name: 'Jo Bloggs', role: 'Floor', email: 'jo@example.com', phone: null };
const ALEX = { name: 'Alex Smith', role: 'Bar', email: 'alex@example.com', phone: null };
const PAT = { name: 'Pat Gone', role: 'Bar', phone: null };
const MONDAY_9_TO_5 = {
  startsAt: '2026-11-16T09:00:00.000Z',
  endsAt: '2026-11-16T17:00:00.000Z',
};
const TUESDAY_9_TO_5 = {
  startsAt: '2026-11-17T09:00:00.000Z',
  endsAt: '2026-11-17T17:00:00.000Z',
};

async function rotaPath(db: Db, venue: { id: string }, weekStart: string) {
  return `${await firstDepartmentPath(db, venue)}/rotas/${weekStart}`;
}

async function publishPath(db: Db, venue: { id: string }, weekStart: string) {
  return `${await rotaPath(db, venue, weekStart)}/publish`;
}

function recipients(app: TestApp) {
  return app.outbox.sent.map((email) => email.to).sort();
}

describe('POST /api/venues/:venueId/departments/:departmentId/rotas/:weekStart/publish', () => {
  let app: TestApp;
  let response: Response;
  let ownVenue: { id: string };

  beforeEach(async () => {
    app = await startTestApp();
    await createUser(app.db, OWNER);
    ownVenue = await createVenueFor(app.db, OWNER, {
      name: 'The Crown',
      timeZone: 'Europe/London',
      plan: plan.free,
    });
  });

  afterEach(() => app.close());

  describe('when the Venue is on Pro', () => {
    beforeEach(async () => {
      await moveVenueToPro(app.db, ownVenue);
    });

    describe('when Sam and Jo have Shifts that Week, Alex has none, and Pat has one but is archived', () => {
      let sam: { id: string };
      let jo: { id: string };

      beforeEach(async () => {
        const rota = await createRotaFor(app.db, { venue: ownVenue, weekStart: WEEK_START });
        const inRota = { id: rota.id, venueId: ownVenue.id };
        sam = await createActiveStaffMember(app.db, ownVenue, SAM);
        jo = await createActiveStaffMember(app.db, ownVenue, JO);
        await createActiveStaffMember(app.db, ownVenue, ALEX);
        const pat = await createArchivedStaffMember(app.db, ownVenue, PAT);
        await createShift(app.db, { rota: inRota, staffMember: sam, ...MONDAY_9_TO_5 });
        await createShift(app.db, { rota: inRota, staffMember: sam, ...TUESDAY_9_TO_5 });
        await createShift(app.db, { rota: inRota, staffMember: jo, ...TUESDAY_9_TO_5 });
        await createShift(app.db, { rota: inRota, staffMember: pat, ...MONDAY_9_TO_5 });
      });

      describe('when the email to Jo fails', () => {
        beforeEach(async () => {
          app.outbox.failFor(JO.email);
          response = await app.request('POST', await publishPath(app.db, ownVenue, WEEK_START), { as: OWNER });
        });

        it('responds with 200, Jo as failed and Sam as sent', async () => {
          expect([response.status, await response.json()]).toEqual([
            200,
            {
              notifiedBy: 'rota_ready',
              emails: [
                { staffMemberId: jo.id, name: JO.name, status: 'failed', staffLinkToken: expect.any(String) },
                { staffMemberId: sam.id, name: SAM.name, status: 'sent', staffLinkToken: null },
              ],
            },
          ]);
        });

        it('still emails Sam', () => {
          expect(recipients(app)).toEqual([SAM.email]);
        });

        it('keeps the Rota Published', async () => {
          expect(await app.db.rota.findMany({ select: { status: true } })).toEqual([{ status: 'published' }]);
        });

        it('logs the failure', () => {
          expect(app.logs()).toContain('Staff Link email failed');
        });

        it('keeps the Staff Link out of the log', () => {
          expect(app.logs()).not.toContain(`${app.webUrl}/s/`);
        });
      });
    });
  });
});
