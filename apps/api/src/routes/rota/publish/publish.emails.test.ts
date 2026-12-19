import { plan } from '@rota-ready/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createArchivedStaffMember,
  createRotaFor,
  createShift,
  createUser,
  createVenueFor,
  moveVenueToPreview,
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
const KIT = { name: 'Kit Quiet', role: 'Bar', email: null, phone: null };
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

async function staffLinkTokenOf(app: TestApp, venue: { id: string }, staffMember: { id: string }) {
  const response = await app.request('GET', `/api/venues/${venue.id}/staff-members/${staffMember.id}/staff-link`, {
    as: OWNER,
  });
  const { token } = (await response.json()) as { token: string };
  return token;
}

async function staffLinkUrlOf(app: TestApp, venue: { id: string }, staffMember: { id: string }) {
  return `${app.webUrl}/s/${await staffLinkTokenOf(app, venue, staffMember)}`;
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

  describe('when the Venue is on Preview and the Owner publishes a Draft Rota with a Shift for Sam, as on Pro', () => {
    let sam: { id: string };

    beforeEach(async () => {
      await moveVenueToPreview(app.db, ownVenue);
      const rota = await createRotaFor(app.db, { venue: ownVenue, weekStart: WEEK_START });
      sam = await createActiveStaffMember(app.db, ownVenue, SAM);
      await createShift(app.db, { rota: { id: rota.id, venueId: ownVenue.id }, staffMember: sam, ...MONDAY_9_TO_5 });
      response = await app.request('POST', await publishPath(app.db, ownVenue, WEEK_START), { as: OWNER });
    });

    it('responds with 200 and Sam as emailed by Rota Ready, with no Staff Link token', async () => {
      expect([response.status, await response.json()]).toEqual([
        200,
        {
          notifiedBy: 'rota_ready',
          emails: [{ staffMemberId: sam.id, name: SAM.name, status: 'sent', staffLinkToken: null }],
        },
      ]);
    });

    it('emails Sam', () => {
      expect(recipients(app)).toEqual([SAM.email]);
    });
  });

  describe('when the Venue is on Pro', () => {
    beforeEach(async () => {
      await moveVenueToPro(app.db, ownVenue);
    });

    describe('when the Owner publishes a Week that has not been opened', () => {
      beforeEach(async () => {
        response = await app.request('POST', await publishPath(app.db, ownVenue, WEEK_START), { as: OWNER });
      });

      it('responds with 200 and nobody emailed by Rota Ready', async () => {
        expect([response.status, await response.json()]).toEqual([200, { notifiedBy: 'rota_ready', emails: [] }]);
      });
    });

    describe('when the Owner publishes a Draft Rota with a Shift twice', () => {
      beforeEach(async () => {
        const rota = await createRotaFor(app.db, { venue: ownVenue, weekStart: WEEK_START });
        const sam = await createActiveStaffMember(app.db, ownVenue, SAM);
        await createShift(app.db, { rota: { id: rota.id, venueId: ownVenue.id }, staffMember: sam, ...MONDAY_9_TO_5 });
        await app.request('POST', await publishPath(app.db, ownVenue, WEEK_START), { as: OWNER });
        response = await app.request('POST', await publishPath(app.db, ownVenue, WEEK_START), { as: OWNER });
      });

      it('responds to the second with 409', () => {
        expect(response.status).toBe(409);
      });

      it('emails Sam once', () => {
        expect(recipients(app)).toEqual([SAM.email]);
      });
    });

    describe('when the Owner publishes the same Draft Rota from two tabs at once', () => {
      let responses: Response[];

      beforeEach(async () => {
        const rota = await createRotaFor(app.db, { venue: ownVenue, weekStart: WEEK_START });
        const sam = await createActiveStaffMember(app.db, ownVenue, SAM);
        await createShift(app.db, { rota: { id: rota.id, venueId: ownVenue.id }, staffMember: sam, ...MONDAY_9_TO_5 });
        responses = await Promise.all([
          app.request('POST', await publishPath(app.db, ownVenue, WEEK_START), { as: OWNER }),
          app.request('POST', await publishPath(app.db, ownVenue, WEEK_START), { as: OWNER }),
        ]);
      });

      it('accepts one and responds to the other with 409', () => {
        expect(responses.map((each) => each.status).sort()).toEqual([200, 409]);
      });

      it('emails Sam once', () => {
        expect(recipients(app)).toEqual([SAM.email]);
      });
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

      describe('when the Owner publishes it', () => {
        beforeEach(async () => {
          response = await app.request('POST', await publishPath(app.db, ownVenue, WEEK_START), { as: OWNER });
        });

        it('responds with 200, the emails Rota Ready sent, with Jo and Sam as sent, by name', async () => {
          expect([response.status, await response.json()]).toEqual([
            200,
            {
              notifiedBy: 'rota_ready',
              emails: [
                { staffMemberId: jo.id, name: JO.name, status: 'sent', staffLinkToken: null },
                { staffMemberId: sam.id, name: SAM.name, status: 'sent', staffLinkToken: null },
              ],
            },
          ]);
        });

        it('emails only Jo and Sam, once each', () => {
          expect(recipients(app)).toEqual([JO.email, SAM.email]);
        });

        it('emails Sam their Staff Link', async () => {
          const email = app.outbox.sent.find(({ to }) => to === SAM.email);
          expect(email?.text).toContain(await staffLinkUrlOf(app, ownVenue, sam));
        });

        it('emails Jo their Staff Link', async () => {
          const email = app.outbox.sent.find(({ to }) => to === JO.email);
          expect(email?.text).toContain(await staffLinkUrlOf(app, ownVenue, jo));
        });

        it('names the Venue and the Week in the subject', () => {
          expect(app.outbox.sent.find(({ to }) => to === SAM.email)?.subject).toBe(
            'Your Shifts at The Crown for the Week of Mon, 16 Nov 2026',
          );
        });
      });
    });

    describe('when Sam has a Shift and Kit has one but no email address', () => {
      let sam: { id: string };
      let kit: { id: string };

      beforeEach(async () => {
        const rota = await createRotaFor(app.db, { venue: ownVenue, weekStart: WEEK_START });
        const inRota = { id: rota.id, venueId: ownVenue.id };
        sam = await createActiveStaffMember(app.db, ownVenue, SAM);
        kit = await createActiveStaffMember(app.db, ownVenue, KIT);
        await createShift(app.db, { rota: inRota, staffMember: sam, ...MONDAY_9_TO_5 });
        await createShift(app.db, { rota: inRota, staffMember: kit, ...MONDAY_9_TO_5 });
        response = await app.request('POST', await publishPath(app.db, ownVenue, WEEK_START), { as: OWNER });
      });

      it('responds with 200, Kit as No email with their Staff Link and Sam as sent', async () => {
        expect([response.status, await response.json()]).toEqual([
          200,
          {
            notifiedBy: 'rota_ready',
            emails: [
              {
                staffMemberId: kit.id,
                name: KIT.name,
                status: 'no_email',
                staffLinkToken: await staffLinkTokenOf(app, ownVenue, kit),
              },
              { staffMemberId: sam.id, name: SAM.name, status: 'sent', staffLinkToken: null },
            ],
          },
        ]);
      });

      it('emails only Sam', () => {
        expect(recipients(app)).toEqual([SAM.email]);
      });
    });
  });
});
