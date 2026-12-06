import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createPublishedRotaFor,
  createShift,
  createUser,
  createVenueFor,
  moveVenueToPreview,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const NOW = '2026-12-06T12:00:00.000Z';
const LAST_DECEMBER = '2025-12-01T12:00:00.000Z';
const CHRISTMAS_WEEK = '2026-12-21';
const SAM = { name: 'Sam Jones', role: 'Chef', email: 'sam@example.com', phone: null };

function division(name: string) {
  const events = [
    { title: 'Christmas Day', date: '2025-12-25' },
    { title: 'Christmas Day', date: '2026-12-25' },
  ];
  return { division: name, events: events.map((event) => ({ ...event, notes: '', bunting: true })) };
}

const GOV_UK = {
  'england-and-wales': division('england-and-wales'),
  scotland: division('scotland'),
  'northern-ireland': division('northern-ireland'),
};

describe('POST /api/venues/:venueId/rotas/:weekStart/draft, the prompt for a Week with a Bank Holiday and a repeating Special Day', () => {
  let app: TestApp;
  let prompt: string;

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock(LAST_DECEMBER);
    app.govUk.answerWith(GOV_UK);
    await createUser(app.db, OWNER);
    const venue = await createVenueFor(app.db, OWNER, { name: 'The Crown', timeZone: 'Europe/London' });
    await moveVenueToPreview(app.db, venue);
    const sam = await createActiveStaffMember(app.db, venue, SAM);
    await app.request('POST', `/api/venues/${venue.id}/special-days`, {
      as: OWNER,
      body: { date: '2025-12-24', note: 'Christmas Eve', periods: [{ opensAt: '12:00', closesAt: '18:00' }], repeatsEveryYear: true },
    });
    app.setClock(NOW);
    const lastChristmasWeek = await createPublishedRotaFor(app.db, venue, '2025-12-22');
    await createShift(app.db, lastChristmasWeek, sam, { startsAt: '2025-12-21T12:00:00.000Z', endsAt: '2025-12-21T18:00:00.000Z' });
    await createShift(app.db, lastChristmasWeek, sam, { startsAt: '2025-12-24T12:00:00.000Z', endsAt: '2025-12-24T18:00:00.000Z' });
    app.answerModel.callToolWith([[]]);
    const response = await app.request('POST', `/api/venues/${venue.id}/rotas/${CHRISTMAS_WEEK}/draft`, { as: OWNER, body: {} });
    await response.text();
    prompt = app.answerModel.toolCallRequests[0]?.prompt ?? '';
  });

  afterEach(() => app.close());

  it('marks Christmas Day as a Bank Holiday', () => {
    expect(prompt).toContain('- Fri 25 Dec (2026-12-25): open (no Opening Hours set); Bank Holiday: Christmas Day');
  });

  it("gives last year's Published Shifts for Christmas weekend, and not the Sunday before it", () => {
    expect(prompt).toContain(
      [
        '<bank_holiday_weekends>',
        "Christmas Day Fri, 25 Dec 2026: last year's weekend, Mon, 22 Dec 2025 to Thu, 25 Dec 2025, had these Published Shifts:",
        '- Wed 24 Dec, 12:00–18:00: s1, Chef',
        '</bank_holiday_weekends>',
      ].join('\n'),
    );
  });

  it("gives Christmas Eve's Published Shifts from last year", () => {
    expect(prompt).toContain(
      [
        '<special_days_last_time>',
        'Christmas Eve on Thu, 24 Dec 2026 was last on Wed, 24 Dec 2025, with these Published Shifts:',
        '- Wed 24 Dec, 12:00–18:00: s1, Chef',
        '</special_days_last_time>',
      ].join('\n'),
    );
  });
});
