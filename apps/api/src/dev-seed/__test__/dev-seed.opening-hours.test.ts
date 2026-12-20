import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DEV_USER, startTestAppOnBusyVenue } from '#test/busy-venue-app.js';
import type { TestApp } from '#test/test-app.js';
import { allowSlowHooks } from '#test/slow-hooks.js';

const TODAY = '2026-01-07';
const NOW = '2026-01-07T12:00:00.000Z';

interface Department {
  id: string;
  name: string;
  closeDownMinutes: number;
}

interface OpeningHours {
  days: { weekday: number; periods: { opensAt: string; closesAt: string }[] }[];
}

allowSlowHooks();

describe('seeding the busy Venue for the dev User: its usual week', () => {
  let app: TestApp;

  beforeEach(async () => {
    app = await startTestAppOnBusyVenue(TODAY);
    app.setClock(NOW);
  });

  afterEach(() => app.close());

  describe('when it is seeded', () => {
    let usualWeeks: { name: string; closeDownMinutes: number; days: OpeningHours['days'] }[];

    beforeEach(async () => {
      const [venue] = (await (await app.request('GET', '/api/venues', { as: DEV_USER })).json()) as [{ id: string }];
      const getJson = async (path: string) =>
        (await app.request('GET', `/api/venues/${venue.id}${path}`, { as: DEV_USER })).json();
      const departments = (await getJson('/departments')) as Department[];
      usualWeeks = await Promise.all(
        departments.map(async ({ id, name, closeDownMinutes }) => {
          const { days } = (await getJson(`/departments/${id}/opening-hours`)) as OpeningHours;
          return { name, closeDownMinutes, days };
        }),
      );
    });

    it('gives the Kitchen a closed Monday and the Bar Friday and Saturday nights past midnight, each with its Close-down Time', () => {
      expect(
        usualWeeks.map(({ name, closeDownMinutes, days }) => ({
          name,
          closeDownMinutes,
          closedWeekdays: days.filter(({ periods }) => periods.length === 0).map(({ weekday }) => weekday),
          friday: days.find(({ weekday }) => weekday === 5)?.periods,
          saturday: days.find(({ weekday }) => weekday === 6)?.periods,
        })),
      ).toEqual([
        {
          name: 'Kitchen',
          closeDownMinutes: 30,
          closedWeekdays: [1],
          friday: [{ opensAt: '12:00', closesAt: '22:00' }],
          saturday: [{ opensAt: '12:00', closesAt: '22:00' }],
        },
        {
          name: 'Bar',
          closeDownMinutes: 45,
          closedWeekdays: [],
          friday: [{ opensAt: '12:00', closesAt: '01:00' }],
          saturday: [{ opensAt: '12:00', closesAt: '01:00' }],
        },
      ]);
    });
  });
});
