import { STAFF_LINK_SCREEN } from '@rota-ready/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { STAFF_LINK_REPORTS_PER_WINDOW } from '#src/modules/staff-link-reports/staff-link-report-limit.js';
import { createUser, createVenueFor, roleFor } from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const OTHER_OWNER = { id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c', email: 'other@example.com' };
const NOW = new Date('2026-12-01T09:00:00Z');

describe('POST /api/staff-links/:token/page-views', () => {
  let app: TestApp;
  let response: Response;
  let venue: { id: string };
  let sam: { id: string };
  let token: string;

  type AddStaffMemberArguments = { in_Id: string; name: string };

  async function addStaffMember(owner: typeof OWNER, { in_Id, name }: AddStaffMemberArguments) {
    const added = await app.request('POST', `/api/venues/${in_Id}/staff-members`, {
      as: owner,
      body: {
        name,
        email: `${name.replace(' ', '.').toLowerCase()}@example.com`,
        phone: null,
        roleId: (await roleFor(app.db, { venueId: in_Id, name: 'Kitchen' })).id,
      },
    });
    const member = (await added.json()) as { id: string };
    const link = await app.request('GET', `/api/venues/${in_Id}/staff-members/${member.id}/staff-link`, {
      as: owner,
    });
    return { member, token: ((await link.json()) as { token: string }).token };
  }

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock(NOW.toISOString());
    await createUser(app.db, OWNER);
    venue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown' });
    ({ member: sam, token } = await addStaffMember(OWNER, { in_Id: venue.id, name: 'Sam Jones' }));
  });

  afterEach(() => app.close());

  describe('when a Staff Member opens their page without logging in', () => {
    beforeEach(async () => {
      response = await app.request('POST', `/api/staff-links/${token}/page-views`, { body: {} });
    });

    it('responds with 204', () => {
      expect(response.status).toBe(204);
    });

    it('stores the screen, Venue, Plan and time, and no User', async () => {
      const records = await app.db.usageRecord.findMany({ omit: { id: true } });
      expect(records).toEqual([
        {
          kind: 'page_view',
          name: null,
          screen: STAFF_LINK_SCREEN,
          venueId: venue.id,
          userId: null,
          plan: 'free',
          occurredAt: NOW,
        },
      ]);
    });

    it('stores neither the token nor the Staff Member', async () => {
      const stored = JSON.stringify(await app.db.usageRecord.findMany());
      expect([stored.includes(token), stored.includes(sam.id)]).toEqual([false, false]);
    });
  });

  describe('when a Staff Member of another Venue opens their page', () => {
    let otherVenue: { id: string };

    beforeEach(async () => {
      await createUser(app.db, OTHER_OWNER);
      otherVenue = await createVenueFor(app.db, OTHER_OWNER.id, { name: 'The Anchor' });
      const { token: otherToken } = await addStaffMember(OTHER_OWNER, { in_Id: otherVenue.id, name: 'Jo Bloggs' });
      response = await app.request('POST', `/api/staff-links/${otherToken}/page-views`, { body: {} });
    });

    it("records it under that Venue and none under the first Venue's", async () => {
      const venueIds = (await app.db.usageRecord.findMany({ select: { venueId: true } })).map((r) => r.venueId);
      expect(venueIds).toEqual([otherVenue.id]);
    });
  });

  describe('when the token is not a Staff Link', () => {
    beforeEach(async () => {
      response = await app.request('POST', `/api/staff-links/${'x'.repeat(43)}/page-views`, { body: {} });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });

    it('records nothing', async () => {
      expect(await app.db.usageRecord.count()).toBe(0);
    });
  });

  describe('when the Staff Member has been archived', () => {
    beforeEach(async () => {
      await app.request('POST', `/api/venues/${venue.id}/staff-members/${sam.id}/archive`, { as: OWNER });
      response = await app.request('POST', `/api/staff-links/${token}/page-views`, { body: {} });
    });

    it('responds with 404 and records nothing', async () => {
      expect([response.status, await app.db.usageRecord.count()]).toEqual([404, 0]);
    });
  });

  describe('when a Staff Member sends more than the limit', () => {
    beforeEach(async () => {
      for (let sent = 0; sent < STAFF_LINK_REPORTS_PER_WINDOW + 5; sent += 1) {
        response = await app.request('POST', `/api/staff-links/${token}/page-views`, { body: {} });
      }
    });

    it('still answers 204', () => {
      expect(response.status).toBe(204);
    });

    it('drops the rest', async () => {
      expect(await app.db.usageRecord.count()).toBe(STAFF_LINK_REPORTS_PER_WINDOW);
    });
  });
});
