import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createRotaFor,
  createShift,
  createUser,
  createVenueFor,
  firstDepartmentPath,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const EARLIER_WEEK = '2026-11-02';
const LATER_WEEK = '2026-11-23';
const WEEK_START = '2026-11-16';
const SAM = { name: 'Sam Jones', role: 'Kitchen', email: 'sam@example.com', phone: null };

describe("GET a Rota's hasEarlierShifts", () => {
  let app: TestApp;
  let venue: { id: string };

  async function hasEarlierShifts() {
    const path = `${await firstDepartmentPath(app.db, venue.id)}/rotas/${WEEK_START}`;
    const response = await app.request('GET', path, { as: OWNER });
    const body = (await response.json()) as { hasEarlierShifts: boolean };
    return body.hasEarlierShifts;
  }

  beforeEach(async () => {
    app = await startTestApp();
    await createUser(app.db, OWNER);
    venue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown', timeZone: 'Europe/London' });
  });

  afterEach(() => app.close());

  describe.each([
    { scenario: 'an earlier Week, not the last one, has a Shift', weekStart: EARLIER_WEEK, expected: true },
    { scenario: 'only this Week has a Shift', weekStart: WEEK_START, expected: false },
    { scenario: 'only a later Week has a Shift', weekStart: LATER_WEEK, expected: false },
  ])('when $scenario', ({ weekStart, expected }) => {
    beforeEach(async () => {
      const sam = await createActiveStaffMember(app.db, venue.id, SAM);
      const rota = await createRotaFor(app.db, { venueId: venue.id, weekStart });
      const times = { startsAt: `${weekStart}T09:00:00.000Z`, endsAt: `${weekStart}T17:00:00.000Z` };
      await createShift(app.db, { rota, staffMemberId: sam.id, ...times });
    });

    it(`is ${String(expected)}`, async () => {
      expect(await hasEarlierShifts()).toBe(expected);
    });
  });
});
