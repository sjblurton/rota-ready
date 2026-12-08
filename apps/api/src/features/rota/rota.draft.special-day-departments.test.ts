import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createDepartment,
  createRole,
  createUser,
  createVenueFor,
  firstDepartmentOf,
  moveVenueToPreview,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const NOW = '2026-12-06T12:00:00.000Z';
const NEXT_WEEK = '2026-12-14';
const QUIZ_NIGHT = '2026-12-16';
const EVERY_DAY = [1, 2, 3, 4, 5, 6, 7];
const SAM = { name: 'Sam Jones', role: 'Chef', email: 'sam@example.com', phone: null };
const ALEX = { name: 'Alex Smith', role: 'Bartender', email: 'alex@example.com', phone: null };

describe('POST /api/venues/:venueId/departments/:departmentId/rotas/:weekStart/draft, a Special Day with its own hours per Department', () => {
  let app: TestApp;
  let venue: { id: string };
  let kitchen: { id: string };
  let bar: { id: string };
  let restaurant: { id: string };

  async function promptOf(department: { id: string }) {
    app.answerModel.callToolWith([[]]);
    const response = await app.request('POST', `/api/venues/${venue.id}/departments/${department.id}/rotas/${NEXT_WEEK}/draft`, {
      as: OWNER,
      body: {},
    });
    await response.text();
    return app.answerModel.toolCallRequests.at(-1)?.prompt ?? '';
  }

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock(NOW);
    await createUser(app.db, OWNER);
    venue = await createVenueFor(app.db, OWNER, { name: 'The Crown', timeZone: 'Europe/London', firstDepartment: 'Kitchen' });
    await moveVenueToPreview(app.db, venue);
    kitchen = await firstDepartmentOf(app.db, venue);
    bar = await createDepartment(app.db, venue, 'Bar');
    restaurant = await createDepartment(app.db, venue, 'Restaurant');
    await createRole(app.db, venue, 'Chef', { department: kitchen });
    await createRole(app.db, venue, 'Bartender', { department: bar });
    await createRole(app.db, venue, 'Waiter', { department: restaurant });
    await createActiveStaffMember(app.db, venue, SAM);
    await createActiveStaffMember(app.db, venue, ALEX);
    for (const department of [kitchen, bar, restaurant]) {
      await app.request('PUT', `/api/venues/${venue.id}/departments/${department.id}/opening-hours`, {
        as: OWNER,
        body: { weekdays: EVERY_DAY, periods: [{ opensAt: '12:00', closesAt: '22:00' }] },
      });
    }
    await app.request('POST', `/api/venues/${venue.id}/special-days`, {
      as: OWNER,
      body: {
        date: QUIZ_NIGHT,
        note: 'Quiz night',
        periods: [{ opensAt: '12:00', closesAt: '00:00' }],
        departments: [
          { departmentId: kitchen.id, hours: 'open', periods: [{ opensAt: '17:00', closesAt: '21:00' }] },
          { departmentId: bar.id, hours: 'closed' },
          { departmentId: restaurant.id, hours: 'usual' },
        ],
      },
    });
  });

  afterEach(() => app.close());

  describe('when the Owner drafts the Kitchen, the Bar and the Restaurant', () => {
    let prompts: { kitchen: string; bar: string; restaurant: string };

    beforeEach(async () => {
      prompts = { kitchen: await promptOf(kitchen), bar: await promptOf(bar), restaurant: await promptOf(restaurant) };
    });

    it('gives the Kitchen its own hours on the Special Day', () => {
      expect(prompts.kitchen).toContain('- Wed 16 Dec (2026-12-16): open 17:00–21:00; Special Day: Quiz night');
    });

    it('closes the Bar on the Special Day', () => {
      expect(prompts.bar).toContain('- Wed 16 Dec (2026-12-16): closed for a Special Day; Special Day: Quiz night');
    });

    it('keeps the Restaurant on its usual Opening Hours on the Special Day', () => {
      expect(prompts.restaurant).toContain('- Wed 16 Dec (2026-12-16): open 12:00–22:00; Special Day: Quiz night');
    });
  });
});
