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

type VenueWeek = { venueId: string; weekStart: string };

async function rotaPath(db: Db, { venueId, weekStart }: VenueWeek) {
  return `${await firstDepartmentPath(db, venueId)}/rotas/${weekStart}`;
}

async function publishPath(db: Db, { venueId, weekStart }: VenueWeek) {
  return `${await rotaPath(db, { venueId, weekStart })}/publish`;
}

type StaffMemberOfVenue = { venueId: string; staffMemberId: string };

async function staffLinkTokenOf(app: TestApp, { venueId, staffMemberId }: StaffMemberOfVenue) {
  const response = await app.request('GET', `/api/venues/${venueId}/staff-members/${staffMemberId}/staff-link`, {
    as: OWNER,
  });
  const { token } = (await response.json()) as { token: string };
  return token;
}

async function staffLinkUrlOf(app: TestApp, { venueId, staffMemberId }: StaffMemberOfVenue) {
  return `${app.webUrl}/s/${await staffLinkTokenOf(app, { venueId, staffMemberId })}`;
}

function recipients(app: TestApp) {
  return app.outbox.sent.map((email) => email.to).toSorted();
}

describe('POST /api/venues/:venueId/departments/:departmentId/rotas/:weekStart/publish', () => {
  let app: TestApp;
  let response: Response;
  let ownVenue: { id: string };

  beforeEach(async () => {
    app = await startTestApp();
    await createUser(app.db, OWNER);
    ownVenue = await createVenueFor(app.db, OWNER.id, {
      name: 'The Crown',
      timeZone: 'Europe/London',
      plan: plan.free,
    });
  });

  afterEach(() => app.close());

  describe('when the Venue is on Preview and the Owner publishes a Draft Rota with a Shift for Sam, as on Pro', () => {
    let sam: { id: string };

    beforeEach(async () => {
      await moveVenueToPreview(app.db, ownVenue.id);
      const rota = await createRotaFor(app.db, { venueId: ownVenue.id, weekStart: WEEK_START });
      sam = await createActiveStaffMember(app.db, ownVenue.id, SAM);
      await createShift(app.db, {
        rota: { id: rota.id, venueId: ownVenue.id },
        staffMemberId: sam.id,
        ...MONDAY_9_TO_5,
      });
      response = await app.request('POST', await publishPath(app.db, { venueId: ownVenue.id, weekStart: WEEK_START }), {
        as: OWNER,
      });
    });

    it('responds with 200 and Sam as emailed by Rota Ready, with their Staff Link token', async () => {
      expect([response.status, await response.json()]).toEqual([
        200,
        {
          notifiedBy: 'rota_ready',
          emails: [
            {
              staffMemberId: sam.id,
              name: SAM.name,
              status: 'sent',
              phone: null,
              staffLinkToken: await staffLinkTokenOf(app, { venueId: ownVenue.id, staffMemberId: sam.id }),
            },
          ],
        },
      ]);
    });

    it('emails Sam', () => {
      expect(recipients(app)).toEqual([SAM.email]);
    });
  });

  describe('when the Venue is on Pro', () => {
    beforeEach(async () => {
      await moveVenueToPro(app.db, ownVenue.id);
    });

    describe('when the Owner publishes a Draft Rota with a Shift twice', () => {
      beforeEach(async () => {
        const rota = await createRotaFor(app.db, { venueId: ownVenue.id, weekStart: WEEK_START });
        const sam = await createActiveStaffMember(app.db, ownVenue.id, SAM);
        await createShift(app.db, {
          rota: { id: rota.id, venueId: ownVenue.id },
          staffMemberId: sam.id,
          ...MONDAY_9_TO_5,
        });
        await app.request('POST', await publishPath(app.db, { venueId: ownVenue.id, weekStart: WEEK_START }), {
          as: OWNER,
        });
        response = await app.request(
          'POST',
          await publishPath(app.db, { venueId: ownVenue.id, weekStart: WEEK_START }),
          { as: OWNER },
        );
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
        const rota = await createRotaFor(app.db, { venueId: ownVenue.id, weekStart: WEEK_START });
        const sam = await createActiveStaffMember(app.db, ownVenue.id, SAM);
        await createShift(app.db, {
          rota: { id: rota.id, venueId: ownVenue.id },
          staffMemberId: sam.id,
          ...MONDAY_9_TO_5,
        });
        const path = await publishPath(app.db, { venueId: ownVenue.id, weekStart: WEEK_START });
        responses = await Promise.all([
          app.request('POST', path, {
            as: OWNER,
          }),
          app.request('POST', path, {
            as: OWNER,
          }),
        ]);
      });

      it('accepts one and responds to the other with 409', () => {
        expect(responses.map((each) => each.status).toSorted((a, b) => a - b)).toEqual([200, 409]);
      });

      it('emails Sam once', () => {
        expect(recipients(app)).toEqual([SAM.email]);
      });
    });

    describe('when Sam and Jo have Shifts that Week, Alex has none, and Pat has one but is archived', () => {
      let sam: { id: string };
      let jo: { id: string };

      beforeEach(async () => {
        const rota = await createRotaFor(app.db, { venueId: ownVenue.id, weekStart: WEEK_START });
        const inRota = { id: rota.id, venueId: ownVenue.id };
        sam = await createActiveStaffMember(app.db, ownVenue.id, SAM);
        jo = await createActiveStaffMember(app.db, ownVenue.id, JO);
        await createActiveStaffMember(app.db, ownVenue.id, ALEX);
        const pat = await createArchivedStaffMember(app.db, ownVenue.id, PAT);
        await createShift(app.db, { rota: inRota, staffMemberId: sam.id, ...MONDAY_9_TO_5 });
        await createShift(app.db, { rota: inRota, staffMemberId: sam.id, ...TUESDAY_9_TO_5 });
        await createShift(app.db, { rota: inRota, staffMemberId: jo.id, ...TUESDAY_9_TO_5 });
        await createShift(app.db, { rota: inRota, staffMemberId: pat.id, ...MONDAY_9_TO_5 });
      });

      describe('when the Owner publishes it', () => {
        beforeEach(async () => {
          response = await app.request(
            'POST',
            await publishPath(app.db, { venueId: ownVenue.id, weekStart: WEEK_START }),
            { as: OWNER },
          );
        });

        it('responds with 200, the emails Rota Ready sent, with Jo and Sam as sent, by name', async () => {
          expect([response.status, await response.json()]).toEqual([
            200,
            {
              notifiedBy: 'rota_ready',
              emails: [
                {
                  staffMemberId: jo.id,
                  name: JO.name,
                  status: 'sent',
                  phone: null,
                  staffLinkToken: await staffLinkTokenOf(app, { venueId: ownVenue.id, staffMemberId: jo.id }),
                },
                {
                  staffMemberId: sam.id,
                  name: SAM.name,
                  status: 'sent',
                  phone: null,
                  staffLinkToken: await staffLinkTokenOf(app, { venueId: ownVenue.id, staffMemberId: sam.id }),
                },
              ],
            },
          ]);
        });

        it('emails only Jo and Sam, once each', () => {
          expect(recipients(app)).toEqual([JO.email, SAM.email]);
        });

        it('emails Sam their Staff Link', async () => {
          const email = app.outbox.sent.find(({ to }) => to === SAM.email);
          expect(email?.text).toContain(await staffLinkUrlOf(app, { venueId: ownVenue.id, staffMemberId: sam.id }));
        });

        it('emails Jo their Staff Link', async () => {
          const email = app.outbox.sent.find(({ to }) => to === JO.email);
          expect(email?.text).toContain(await staffLinkUrlOf(app, { venueId: ownVenue.id, staffMemberId: jo.id }));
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
        const rota = await createRotaFor(app.db, { venueId: ownVenue.id, weekStart: WEEK_START });
        const inRota = { id: rota.id, venueId: ownVenue.id };
        sam = await createActiveStaffMember(app.db, ownVenue.id, SAM);
        kit = await createActiveStaffMember(app.db, ownVenue.id, KIT);
        await createShift(app.db, { rota: inRota, staffMemberId: sam.id, ...MONDAY_9_TO_5 });
        await createShift(app.db, { rota: inRota, staffMemberId: kit.id, ...MONDAY_9_TO_5 });
        response = await app.request(
          'POST',
          await publishPath(app.db, { venueId: ownVenue.id, weekStart: WEEK_START }),
          { as: OWNER },
        );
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
                phone: null,
                staffLinkToken: await staffLinkTokenOf(app, { venueId: ownVenue.id, staffMemberId: kit.id }),
              },
              {
                staffMemberId: sam.id,
                name: SAM.name,
                status: 'sent',
                phone: null,
                staffLinkToken: await staffLinkTokenOf(app, { venueId: ownVenue.id, staffMemberId: sam.id }),
              },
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
