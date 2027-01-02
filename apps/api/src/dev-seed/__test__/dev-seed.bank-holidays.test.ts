import { randomBytes } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createUser, createVenueFor } from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';
import { seedSmallVenue } from '#test/small-venue-seed.js';
import { reseedVenueOf } from '#src/dev-seed/reseed.js';

const DEV_USER = { id: '3b8f2c1a-5d6e-4f70-8a9b-0c1d2e3f4a5b', email: 'dev@seeded.com' };
const OTHER_OWNER = { id: '9e8d7c6b-5a4f-4e3d-8c2b-1a0f9e8d7c6b', email: 'other@example.com' };
const TODAY = '2026-01-07';
const NOW = '2026-01-07T12:00:00.000Z';

type GovUkWithArguments = { title: string; date: string };

function govUkWith(bankHoliday: GovUkWithArguments) {
  const division = (name: string) => ({ division: name, events: [{ ...bankHoliday, notes: '', bunting: true }] });
  return {
    'england-and-wales': division('england-and-wales'),
    scotland: division('scotland'),
    'northern-ireland': division('northern-ireland'),
  };
}

describe('reseeding a Venue for the dev User: its Bank Holidays', () => {
  let app: TestApp;

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock(NOW);
  });

  afterEach(() => app.close());

  describe('when a copy of the Bank Holidays is saved and then it is seeded', () => {
    let developmentBankHolidays: unknown;

    beforeEach(async () => {
      await createUser(app.db, OTHER_OWNER);
      const otherVenue = await createVenueFor(app.db, OTHER_OWNER.id, {
        name: 'The Anchor',
        timeZone: 'Europe/London',
      });
      app.govUk.answerWith(govUkWith({ title: 'Earlier copy', date: '2026-01-12' }));
      await app.request('GET', `/api/venues/${otherVenue.id}/bank-holidays`, { as: OTHER_OWNER });
      app.govUk.answerWith(govUkWith({ title: 'Fresh from gov.uk', date: '2026-01-14' }));
      await reseedVenueOf(
        { db: app.db, staffLinkKey: randomBytes(32) },
        { owner: DEV_USER, seedVenue: seedSmallVenue, today: TODAY },
      );
      const [venue] = (await (await app.request('GET', '/api/venues', { as: DEV_USER })).json()) as [{ id: string }];
      developmentBankHolidays = await (
        await app.request('GET', `/api/venues/${venue.id}/bank-holidays`, { as: DEV_USER })
      ).json();
    });

    it("asks gov.uk again the first time the dev Venue's Bank Holidays are needed", () => {
      expect(developmentBankHolidays).toEqual({
        area: 'england_and_wales',
        upcoming: [{ title: 'Fresh from gov.uk', date: '2026-01-14' }],
        later: [],
      });
    });
  });
});
