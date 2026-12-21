import { STAFF_LINK_SCREEN } from '@rota-ready/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { STAFF_LINK_REPORTS_PER_WINDOW } from '#src/modules/staff-link-reports/staff-link-report-limit.js';
import { createUser, createVenueFor, roleFor } from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const OTHER_OWNER = { id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c', email: 'other@example.com' };
const SAM = { name: 'Sam Jones', role: 'Kitchen', email: 'sam@example.com', phone: null };
const NOW = new Date('2026-12-01T09:00:00Z');
const TEN_MINUTES_MS = 10 * 60 * 1000;

function report(overrides: Record<string, unknown> = {}) {
  return {
    kind: 'crash',
    message: 'Cannot read properties of undefined',
    stack: 'TypeError: Cannot read properties of undefined\n    at index-abc.js:1:2',
    appVersion: 'a1b2c3d',
    browser: 'Chrome 131',
    ...overrides,
  };
}

describe('POST /api/staff-links/:token/errors', () => {
  let app: TestApp;
  let response: Response;
  let venue: { id: string };
  let otherVenue: { id: string };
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
        roleId: (await roleFor(app.db, { venueId: in_Id, name: SAM.role })).id,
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
    await createUser(app.db, OTHER_OWNER);
    venue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown' });
    otherVenue = await createVenueFor(app.db, OTHER_OWNER.id, { name: 'The Anchor' });
    ({ member: sam, token } = await addStaffMember(OWNER, { in_Id: venue.id, name: SAM.name }));
  });

  afterEach(() => app.close());

  describe('when a Staff Member reports a crash without logging in', () => {
    beforeEach(async () => {
      response = await app.request('POST', `/api/staff-links/${token}/errors`, { body: report() });
    });

    it('responds with 204', () => {
      expect(response.status).toBe(204);
    });

    it('groups it under the Staff Link source and screen', async () => {
      const groups = await app.db.errorGroup.findMany({ omit: { id: true } });
      expect(groups).toEqual([
        {
          source: 'staff_link',
          message: 'Cannot read properties of undefined',
          screen: STAFF_LINK_SCREEN,
          mutedAt: null,
          count: 1,
          firstSeenAt: NOW,
          lastSeenAt: NOW,
        },
      ]);
    });

    it("records it against the Staff Member's Venue and no User", async () => {
      const occurrences = await app.db.errorOccurrence.findMany({ select: { venueId: true, userId: true } });
      expect(occurrences).toEqual([{ venueId: venue.id, userId: null }]);
    });

    it('stores neither the token nor the Staff Member anywhere in the error records', async () => {
      const stored = JSON.stringify([await app.db.errorGroup.findMany(), await app.db.errorOccurrence.findMany()]);
      expect([stored.includes(token), stored.includes(sam.id), stored.includes(SAM.name)]).toEqual([
        false,
        false,
        false,
      ]);
    });
  });

  describe('when the message and stack carry the token', () => {
    beforeEach(async () => {
      response = await app.request('POST', `/api/staff-links/${token}/errors`, {
        body: report({
          message: `GET /s/${token} failed`,
          stack: `Error\n    at https://rota.example/s/${encodeURIComponent(token)}:1:2`,
        }),
      });
    });

    it('replaces it with :token before storing', async () => {
      const group = await app.db.errorGroup.findFirstOrThrow();
      const occurrence = await app.db.errorOccurrence.findFirstOrThrow();
      expect([group.message, occurrence.stack]).toEqual([
        'GET /s/:token failed',
        'Error\n    at https://rota.example/s/:token:1:2',
      ]);
    });
  });

  describe('when the message carries a token in a form the API cannot match whole', () => {
    beforeEach(async () => {
      response = await app.request('POST', `/api/staff-links/${token}/errors`, {
        body: report({ message: 'GET /api/staff-links/Zk3x9QpL2mVb7Rt/shifts failed at /s/Zk3x9' }),
      });
    });

    it('replaces whatever follows the path', async () => {
      const group = await app.db.errorGroup.findFirstOrThrow();
      expect(group.message).toBe('GET /api/staff-links/:token/shifts failed at /s/:token');
    });
  });

  describe("when the report claims another Venue's ID or screen", () => {
    beforeEach(async () => {
      response = await app.request('POST', `/api/staff-links/${token}/errors`, {
        body: report({ venueId: otherVenue.id, screen: `/s/${token}` }),
      });
    });

    it("records it against the token's Venue only", async () => {
      const occurrences = await app.db.errorOccurrence.findMany({
        select: { venueId: true, group: { select: { screen: true } } },
      });
      expect(occurrences).toEqual([{ venueId: venue.id, group: { screen: STAFF_LINK_SCREEN } }]);
    });
  });

  describe('when a Staff Member of another Venue reports through their own link', () => {
    beforeEach(async () => {
      const { token: otherToken } = await addStaffMember(OTHER_OWNER, { in_Id: otherVenue.id, name: 'Jo Bloggs' });
      response = await app.request('POST', `/api/staff-links/${otherToken}/errors`, { body: report() });
    });

    it("records it under that Venue and none under the first Venue's", async () => {
      const venueIds = (await app.db.errorOccurrence.findMany({ select: { venueId: true } })).map((o) => o.venueId);
      expect(venueIds).toEqual([otherVenue.id]);
    });
  });

  describe('when the token is not a Staff Link', () => {
    beforeEach(async () => {
      response = await app.request('POST', `/api/staff-links/${'x'.repeat(43)}/errors`, { body: report() });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });

    it('records nothing', async () => {
      expect(await app.db.errorGroup.count()).toBe(0);
    });
  });

  describe('when the Staff Member has been archived', () => {
    beforeEach(async () => {
      await app.request('POST', `/api/venues/${venue.id}/staff-members/${sam.id}/archive`, { as: OWNER });
      response = await app.request('POST', `/api/staff-links/${token}/errors`, { body: report() });
    });

    it('responds with 404 and records nothing', async () => {
      expect([response.status, await app.db.errorGroup.count()]).toEqual([404, 0]);
    });
  });

  describe('when the report is too long', () => {
    beforeEach(async () => {
      response = await app.request('POST', `/api/staff-links/${token}/errors`, {
        body: report({ message: 'm'.repeat(5000), stack: 's'.repeat(50_000) }),
      });
    });

    it('stores it capped', async () => {
      const group = await app.db.errorGroup.findFirstOrThrow();
      const occurrence = await app.db.errorOccurrence.findFirstOrThrow();
      expect([group.message.length, occurrence.stack.length]).toEqual([300, 8000]);
    });
  });

  describe('when the report is not valid', () => {
    beforeEach(async () => {
      response = await app.request('POST', `/api/staff-links/${token}/errors`, { body: { kind: 'other' } });
    });

    it('responds with 400 and records nothing', async () => {
      expect([response.status, await app.db.errorGroup.count()]).toEqual([400, 0]);
    });
  });

  describe('when a Staff Member sends more than the limit', () => {
    beforeEach(async () => {
      for (let sent = 0; sent < STAFF_LINK_REPORTS_PER_WINDOW + 5; sent += 1) {
        response = await app.request('POST', `/api/staff-links/${token}/errors`, { body: report() });
      }
    });

    it('still answers 204', () => {
      expect(response.status).toBe(204);
    });

    it('drops the rest', async () => {
      expect(await app.db.errorOccurrence.count()).toBe(STAFF_LINK_REPORTS_PER_WINDOW);
    });

    describe('when the same Staff Member then opens the page', () => {
      beforeEach(async () => {
        await app.request('POST', `/api/staff-links/${token}/page-views`, { body: {} });
      });

      it('still records the page view', async () => {
        expect(await app.db.usageRecord.count()).toBe(1);
      });
    });

    describe('when the window has passed', () => {
      beforeEach(async () => {
        app.setClock(new Date(NOW.getTime() + TEN_MINUTES_MS + 1000).toISOString());
        await app.request('POST', `/api/staff-links/${token}/errors`, { body: report() });
      });

      it('records again', async () => {
        expect(await app.db.errorOccurrence.count()).toBe(STAFF_LINK_REPORTS_PER_WINDOW + 1);
      });
    });
  });
});
