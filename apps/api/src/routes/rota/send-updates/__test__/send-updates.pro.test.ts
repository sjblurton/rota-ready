import { plan } from '@rota-ready/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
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
const KIM = { name: 'Kim Lee', role: 'Bar', email: 'kim@example.com', phone: null };
const MONDAY_9_TO_5 = { startsAt: '2026-11-16T09:00:00.000Z', endsAt: '2026-11-16T17:00:00.000Z' };
const MONDAY_10_TO_5 = { startsAt: '2026-11-16T10:00:00.000Z', endsAt: '2026-11-16T17:00:00.000Z' };
const TUESDAY_9_TO_5 = { startsAt: '2026-11-17T09:00:00.000Z', endsAt: '2026-11-17T17:00:00.000Z' };
const WEDNESDAY_9_TO_5 = {
  startsAt: '2026-11-18T09:00:00.000Z',
  endsAt: '2026-11-18T17:00:00.000Z',
};
const THURSDAY_9_TO_5 = {
  startsAt: '2026-11-19T09:00:00.000Z',
  endsAt: '2026-11-19T17:00:00.000Z',
};

async function rotaPath(db: Db, venueId: string) {
  return `${await firstDepartmentPath(db, venueId)}/rotas/${WEEK_START}`;
}

type SendUpdatesPathArguments = { venueId: string; weekStart?: string };

async function sendUpdatesPath(db: Db, { venueId, weekStart = WEEK_START }: SendUpdatesPathArguments) {
  return `${await firstDepartmentPath(db, venueId)}/rotas/${weekStart}/send-updates`;
}

function recipients(app: TestApp) {
  return app.outbox.sent.map((email) => email.to).toSorted();
}

function emailTo(app: TestApp, address: string) {
  return app.outbox.sent.find((email) => email.to === address);
}

describe('POST /api/venues/:venueId/departments/:departmentId/rotas/:weekStart/send-updates', () => {
  let app: TestApp;
  let response: Response;
  let ownVenue: { id: string };

  async function shiftPath(shiftId: string) {
    return `${await rotaPath(app.db, ownVenue.id)}/shifts/${shiftId}`;
  }

  async function moveShift(shiftId: string, body: object) {
    return app.request('PATCH', await shiftPath(shiftId), { as: OWNER, body });
  }

  async function publish(venueId: string) {
    await app.request('POST', `${await rotaPath(app.db, venueId)}/publish`, { as: OWNER });
    app.outbox.sent.length = 0;
  }

  async function staffLinkTokenOf(staffMemberId: string) {
    const link = await app.request('GET', `/api/venues/${ownVenue.id}/staff-members/${staffMemberId}/staff-link`, {
      as: OWNER,
    });
    const { token } = (await link.json()) as { token: string };
    return token;
  }

  async function staffLinkUrlOf(staffMemberId: string) {
    return `${app.webUrl}/s/${await staffLinkTokenOf(staffMemberId)}`;
  }

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock('2026-11-14T10:00:00.000Z');
    await createUser(app.db, OWNER);
    ownVenue = await createVenueFor(app.db, OWNER.id, {
      name: 'The Crown',
      timeZone: 'Europe/London',
      plan: plan.free,
    });
  });

  afterEach(() => app.close());

  describe('when the Venue is on Pro and Sam, Jo, Alex and Kim were notified about their Shifts', () => {
    let sam: { id: string };
    let jo: { id: string };
    let alex: { id: string };
    let kim: { id: string };
    let samsMonday: { id: string };
    let josTuesday: { id: string };

    beforeEach(async () => {
      await moveVenueToPro(app.db, ownVenue.id);
      sam = await createActiveStaffMember(app.db, ownVenue.id, SAM);
      jo = await createActiveStaffMember(app.db, ownVenue.id, JO);
      alex = await createActiveStaffMember(app.db, ownVenue.id, ALEX);
      kim = await createActiveStaffMember(app.db, ownVenue.id, KIM);
      const rota = await createRotaFor(app.db, { venueId: ownVenue.id, weekStart: WEEK_START });
      samsMonday = await createShift(app.db, { rota, staffMemberId: sam.id, ...MONDAY_9_TO_5 });
      josTuesday = await createShift(app.db, { rota, staffMemberId: jo.id, ...TUESDAY_9_TO_5 });
      await createShift(app.db, { rota, staffMemberId: alex.id, ...WEDNESDAY_9_TO_5 });
      await createShift(app.db, { rota, staffMemberId: kim.id, ...THURSDAY_9_TO_5 });
      await publish(ownVenue.id);
    });

    describe("when the Owner moves Sam's Monday Shift an hour later and reassigns Jo's Tuesday Shift to Alex", () => {
      beforeEach(async () => {
        await moveShift(samsMonday.id, { staffMemberId: sam.id, ...MONDAY_10_TO_5 });
        await moveShift(josTuesday.id, { staffMemberId: alex.id, ...TUESDAY_9_TO_5 });
      });

      describe('when the Owner sends updates', () => {
        beforeEach(async () => {
          response = await app.request('POST', await sendUpdatesPath(app.db, { venueId: ownVenue.id }), { as: OWNER });
        });

        it('responds with 200, the emails Rota Ready sent, with Alex, Jo and Sam as sent, by name', async () => {
          expect([response.status, await response.json()]).toEqual([
            200,
            {
              notifiedBy: 'rota_ready',
              emails: [
                {
                  staffMemberId: alex.id,
                  name: 'Alex Smith',
                  status: 'sent',
                  phone: null,
                  staffLinkToken: expect.any(String),
                  updates: [],
                },
                {
                  staffMemberId: jo.id,
                  name: 'Jo Bloggs',
                  status: 'sent',
                  phone: null,
                  staffLinkToken: expect.any(String),
                  updates: [],
                },
                {
                  staffMemberId: sam.id,
                  name: 'Sam Jones',
                  status: 'sent',
                  phone: null,
                  staffLinkToken: expect.any(String),
                  updates: [],
                },
              ],
            },
          ]);
        });

        it('emails Alex, Jo and Sam once each', () => {
          expect(recipients(app)).toEqual(['alex@example.com', 'jo@example.com', 'sam@example.com']);
        });

        it('does not email Kim, whose Shift is unchanged', () => {
          expect(emailTo(app, 'kim@example.com')).toBeUndefined();
        });

        it('names the Venue and the Week in the subject', () => {
          expect(emailTo(app, 'sam@example.com')?.subject).toBe(
            'Changes to your Shifts at The Crown for the Week of Mon, 16 Nov 2026',
          );
        });

        describe("when Sam's Staff Link is looked up", () => {
          let samsStaffLinkUrl: string;

          beforeEach(async () => {
            samsStaffLinkUrl = await staffLinkUrlOf(sam.id);
          });

          it('emails Sam that Staff Link', () => {
            expect(emailTo(app, 'sam@example.com')?.text).toContain(samsStaffLinkUrl);
          });
        });

        it("tells Sam the Monday Shift's new times and what it was", () => {
          expect(emailTo(app, 'sam@example.com')?.text).toContain('- Mon 16 Nov, 10:00–17:00: was 09:00–17:00');
        });

        it('tells Jo the Tuesday Shift was removed', () => {
          expect(emailTo(app, 'jo@example.com')?.text).toContain(
            "- Tue 17 Nov, 09:00–17:00: removed, so you don't need to work it",
          );
        });

        it('tells Alex about the new Tuesday Shift only, not the unchanged Wednesday one', () => {
          expect(
            emailTo(app, 'alex@example.com')
              ?.text.split('\n')
              .filter((line) => line.startsWith('- ')),
          ).toEqual(['- Tue 17 Nov, 09:00–17:00: new']);
        });
      });
    });
  });
});
