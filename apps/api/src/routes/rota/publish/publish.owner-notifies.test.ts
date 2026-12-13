import { plan, type PublishResult } from '@rota-ready/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createArchivedStaffMember,
  createRotaFor,
  createShift,
  createUser,
  createVenueFor,
  moveVenueToPreview,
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

type OwnerNotifiesPublishResult = Extract<PublishResult, { notifiedBy: 'owner' }>;

async function staffLinkTokenOf(app: TestApp, venue: { id: string }, staffMember: { id: string }) {
  const response = await app.request('GET', `/api/venues/${venue.id}/staff-members/${staffMember.id}/staff-link`, {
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
    ownVenue = await createVenueFor(app.db, OWNER, {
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
      const rota = await createRotaFor(app.db, ownVenue, WEEK_START);
      const inRota = { id: rota.id, venueId: ownVenue.id };
      sam = await createActiveStaffMember(app.db, ownVenue, SAM);
      jo = await createActiveStaffMember(app.db, ownVenue, JO);
      await createActiveStaffMember(app.db, ownVenue, ALEX);
      const pat = await createArchivedStaffMember(app.db, ownVenue, PAT);
      await createShift(app.db, inRota, sam, MONDAY_9_TO_5);
      await createShift(app.db, inRota, sam, TUESDAY_9_TO_5);
      await createShift(app.db, inRota, jo, TUESDAY_9_TO_5);
      await createShift(app.db, inRota, pat, MONDAY_9_TO_5);
    });

    describe('when the Owner publishes it', () => {
      let result: OwnerNotifiesPublishResult;

      beforeEach(async () => {
        response = await app.request('POST', await publishPath(app.db, ownVenue, WEEK_START), { as: OWNER });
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

      it("gives Sam's Staff Link token", async () => {
        expect(result.staffMembers.find(({ name }) => name === SAM.name)?.staffLinkToken).toBe(
          await staffLinkTokenOf(app, ownVenue, sam),
        );
      });

      it("gives Jo's Staff Link token", async () => {
        expect(result.staffMembers.find(({ name }) => name === JO.name)?.staffLinkToken).toBe(
          await staffLinkTokenOf(app, ownVenue, jo),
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

  describe('when the Venue is on Preview and the Owner publishes a Draft Rota with a Shift for Sam', () => {
    let sam: { id: string };
    let result: OwnerNotifiesPublishResult;

    beforeEach(async () => {
      await moveVenueToPreview(app.db, ownVenue);
      const rota = await createRotaFor(app.db, ownVenue, WEEK_START);
      sam = await createActiveStaffMember(app.db, ownVenue, SAM);
      await createShift(app.db, { id: rota.id, venueId: ownVenue.id }, sam, MONDAY_9_TO_5);
      response = await app.request('POST', await publishPath(app.db, ownVenue, WEEK_START), { as: OWNER });
      result = (await response.json()) as OwnerNotifiesPublishResult;
    });

    it('responds with 200 and Sam for the Owner to notify, with his Staff Link token, as on Free', async () => {
      expect([response.status, result]).toEqual([
        200,
        {
          notifiedBy: 'owner',
          staffMembers: [
            { staffMemberId: sam.id, name: SAM.name, staffLinkToken: await staffLinkTokenOf(app, ownVenue, sam) },
          ],
        },
      ]);
    });

    it('sends no email', () => {
      expect(app.outbox.sent).toEqual([]);
    });
  });
});
