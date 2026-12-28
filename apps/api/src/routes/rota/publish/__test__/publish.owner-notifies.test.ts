import { plan, type PublishResult } from '@rota-ready/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createArchivedStaffMember,
  createRotaFor,
  createShift,
  createUser,
  createVenueFor,
  firstDepartmentPath,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';
import type { Db } from '#src/lib/db.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const WEEK_START = '2026-11-16';
const SAM = { name: 'Sam Jones', role: 'Kitchen', email: 'sam@example.com', phone: '07700 900101' };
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

type VenueWeek = { venueId: string; weekStart: string };

async function rotaPath(db: Db, { venueId, weekStart }: VenueWeek) {
  return `${await firstDepartmentPath(db, venueId)}/rotas/${weekStart}`;
}

async function publishPath(db: Db, { venueId, weekStart }: VenueWeek) {
  return `${await rotaPath(db, { venueId, weekStart })}/publish`;
}

type OwnerNotifiesPublishResult = Extract<PublishResult, { notifiedBy: 'owner' }>;

type StaffLinkTokenOfArguments = { venueId: string; staffMemberId: string };

async function staffLinkTokenOf(app: TestApp, { venueId, staffMemberId }: StaffLinkTokenOfArguments) {
  const response = await app.request('GET', `/api/venues/${venueId}/staff-members/${staffMemberId}/staff-link`, {
    as: OWNER,
  });
  const { token } = (await response.json()) as { token: string };
  return token;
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
      let result: OwnerNotifiesPublishResult;

      beforeEach(async () => {
        response = await app.request(
          'POST',
          await publishPath(app.db, { venueId: ownVenue.id, weekStart: WEEK_START }),
          { as: OWNER },
        );
        result = (await response.json()) as OwnerNotifiesPublishResult;
      });

      it('responds with 200 and the Staff Members for the Owner to notify', () => {
        expect([response.status, result.notifiedBy]).toEqual([200, 'owner']);
      });

      it('lists only Jo and Sam to notify, by name', () => {
        expect(result.staffMembers.map(({ staffMemberId, name }) => ({ staffMemberId, name }))).toEqual([
          { staffMemberId: jo.id, name: JO.name },
          { staffMemberId: sam.id, name: SAM.name },
        ]);
      });

      it('gives each phone number as it was saved, for WhatsApp', () => {
        expect(result.staffMembers.map(({ name, phone }) => ({ name, phone }))).toEqual([
          { name: JO.name, phone: null },
          { name: SAM.name, phone: SAM.phone },
        ]);
      });

      it("gives Sam's Staff Link token", async () => {
        expect(result.staffMembers.find(({ name }) => name === SAM.name)?.staffLinkToken).toBe(
          await staffLinkTokenOf(app, { venueId: ownVenue.id, staffMemberId: sam.id }),
        );
      });

      it("gives Jo's Staff Link token", async () => {
        expect(result.staffMembers.find(({ name }) => name === JO.name)?.staffLinkToken).toBe(
          await staffLinkTokenOf(app, { venueId: ownVenue.id, staffMemberId: jo.id }),
        );
      });

      it('sends no email', () => {
        expect(app.outbox.sent).toEqual([]);
      });

      it('keeps the Staff Link tokens out of the log', () => {
        expect(result.staffMembers.filter(({ staffLinkToken }) => app.logs().includes(staffLinkToken))).toEqual([]);
      });
    });
  });
});
