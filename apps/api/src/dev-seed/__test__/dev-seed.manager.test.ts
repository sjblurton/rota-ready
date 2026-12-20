import { randomBytes } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DEV_USER, startTestAppOnBusyVenue } from '#test/busy-venue-app.js';
import type { TestApp } from '#test/test-app.js';
import { allowSlowHooks } from '#test/slow-hooks.js';
import { seedManagerOfVenueOwnedBy } from '#src/dev-seed/accounts/seed-manager.js';

const TODAY = '2026-01-07';
const MANAGER = { id: '5d9c7e1b-3a4f-4c28-b7d6-1e0f9a8b7c6d', email: 'manager@seeded.com' };

allowSlowHooks();

describe('seeding a Manager of the busy Venue', () => {
  let app: TestApp;

  beforeEach(async () => {
    app = await startTestAppOnBusyVenue(TODAY);
    await seedManagerOfVenueOwnedBy({ db: app.db, staffLinkKey: randomBytes(32) }, DEV_USER, MANAGER);
  });

  afterEach(() => app.close());

  describe('when the Manager logs in', () => {
    let venues: [
      { id: string; name: string; memberRole: string },
      ...{ id: string; name: string; memberRole: string }[],
    ];
    let rotaStatus: number;
    let departments: { id: string; name: string }[];
    let allDepartments: string[];

    beforeEach(async () => {
      venues = (await (await app.request('GET', '/api/venues', { as: MANAGER })).json()) as typeof venues;
      rotaStatus = (await app.request('GET', `/api/venues/${venues[0].id}/roles`, { as: MANAGER })).status;
      await app.db.venue.update({ where: { id: venues[0].id }, data: { plan: 'pro' } });
      departments = (await (
        await app.request('GET', `/api/venues/${venues[0].id}/departments`, { as: MANAGER })
      ).json()) as typeof departments;
      allDepartments = (await app.db.department.findMany({ where: { venueId: venues[0].id } })).map(({ name }) => name);
    });

    it('is a Manager of The Red Lion who can change nothing in it', () => {
      expect([venues.map(({ name, memberRole }) => [name, memberRole]), rotaStatus]).toEqual([
        [['The Red Lion', 'manager']],
        404,
      ]);
    });

    it('can view the first Department only, once the Venue is on Pro', () => {
      expect([departments.length, allDepartments.length > 1]).toEqual([1, true]);
    });
  });
});
