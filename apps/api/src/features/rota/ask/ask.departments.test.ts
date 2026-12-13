import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createDepartment,
  createPublishedRotaFor,
  createRole,
  createRotaFor,
  createShift,
  createUser,
  createVenueFor,
  moveVenueToPreview,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const WEEK_START = '2026-11-16';
const SAM = { name: 'Sam Jones', role: 'Chef', email: 'sam@example.com', phone: null };
const ALEX = { name: 'Alex Smith', role: 'Bartender', email: 'alex@example.com', phone: null };
const FRIDAY_9_TO_5 = { startsAt: '2026-11-20T09:00:00.000Z', endsAt: '2026-11-20T17:00:00.000Z' };
const THURSDAY_9_TO_5 = { startsAt: '2026-11-19T09:00:00.000Z', endsAt: '2026-11-19T17:00:00.000Z' };

describe('POST /api/venues/:venueId/rotas/:weekStart/ask across Departments', () => {
  let app: TestApp;
  let venue: { id: string };
  let prompt: string;

  beforeEach(async () => {
    app = await startTestApp();
    await createUser(app.db, OWNER);
    venue = await createVenueFor(app.db, OWNER, { name: 'The Crown', firstDepartment: 'Kitchen' });
    await moveVenueToPreview(app.db, venue);
    const bar = await createDepartment(app.db, venue, 'Bar');
    await createRole(app.db, venue, 'Bartender', { department: bar });
    const sam = await createActiveStaffMember(app.db, venue, SAM);
    const alex = await createActiveStaffMember(app.db, venue, ALEX);
    await createShift(app.db, await createPublishedRotaFor(app.db, venue, WEEK_START), sam, FRIDAY_9_TO_5);
    await createShift(
      app.db,
      await createRotaFor(app.db, venue, WEEK_START, { department: bar }),
      alex,
      THURSDAY_9_TO_5,
    );
  });

  afterEach(() => app.close());

  describe('when the Owner asks about a Week with a Published Kitchen Rota and a Draft Bar Rota', () => {
    beforeEach(async () => {
      app.answerModel.answerWith(['Alex and Sam.']);
      const response = await app.request('POST', `/api/venues/${venue.id}/rotas/${WEEK_START}/ask`, {
        as: OWNER,
        body: { question: "Who's working this week?" },
      });
      await response.text();
      prompt = app.answerModel.requests[0]?.prompt ?? '';
    });

    it("gives the model every Department's Shifts in time order", () => {
      expect(prompt).toContain(
        '- Thu 19 Nov, 09:00–17:00: Alex Smith (Bartender)\n- Fri 20 Nov, 09:00–17:00: Sam Jones (Chef)',
      );
    });

    it("calls the Week a Draft while Bar's Rota is one", () => {
      expect(prompt).toContain('Status: Draft');
    });
  });
});
