import { randomBytes } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { saveBankHolidayCopy } from '#src/modules/bank-holidays/bank-holiday-data.js';
import { allowSlowHooks } from '#test/slow-hooks.js';
import { startTestApp, type TestApp } from '#test/test-app.js';
import { buildReadyMadeVenue } from './build-ready-made-venue.js';

const FIRST_OWNER = { id: '5c1d9e7a-2b3f-4a60-9d8e-7f6a5b4c3d2e', email: 'first@example.com' };
const SECOND_OWNER = { id: '9e8d7c6b-5a4f-4e3d-8c2b-1a0f9e8d7c6b', email: 'second@example.com' };
const TODAY = '2026-01-07';
const NOW = '2026-01-07T12:00:00.000Z';
const REAL_COPY = {
  england_and_wales: [{ date: '2026-12-25', title: 'Christmas Day' }],
  scotland: [],
  northern_ireland: [],
};
const REAL_COPY_REFRESH_AFTER = new Date('2026-01-08T09:00:00.000Z');

interface Venue {
  id: string;
  name: string;
}

allowSlowHooks();

describe('building the ready-made Venue for two Owners at once', () => {
  let app: TestApp;

  async function build(owner: { id: string; email: string }) {
    return buildReadyMadeVenue({ db: app.db, staffLinkKey: randomBytes(32), owner, today: TODAY });
  }

  async function venuesOf(owner: { id: string; email: string }) {
    return (await (await app.request('GET', '/api/venues', { as: owner })).json()) as Venue[];
  }

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock(NOW);
    await saveBankHolidayCopy(app.db, REAL_COPY, REAL_COPY_REFRESH_AFTER);
  });

  afterEach(() => app.close());

  describe('when two Owners are given one at the same time', () => {
    let built: Venue[];

    beforeEach(async () => {
      built = await Promise.all([build(FIRST_OWNER), build(SECOND_OWNER)]);
    });

    it('gives each Owner their own whole Venue, and puts back the copy of the Bank Holidays that was there', async () => {
      const seen = await Promise.all([venuesOf(FIRST_OWNER), venuesOf(SECOND_OWNER)]);
      const staff = await Promise.all(built.map(({ id }) => app.db.staffMember.count({ where: { venueId: id } })));
      const copy = await app.db.bankHolidayCopy.findFirstOrThrow();
      expect({
        seen: seen.map((venues) => venues.map(({ id }) => id)),
        sameStaff: new Set(staff).size,
        copy: [copy.bankHolidays, copy.refreshAfter],
      }).toEqual({
        seen: built.map(({ id }) => [id]),
        sameStaff: 1,
        copy: [REAL_COPY, REAL_COPY_REFRESH_AFTER],
      });
    });
  });
});
