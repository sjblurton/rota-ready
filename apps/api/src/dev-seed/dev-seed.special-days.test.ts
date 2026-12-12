import { randomBytes } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { startTestApp, type TestApp } from '#test/test-app.js';
import { seedBusyVenue } from './busy-venue.js';
import { reseedVenueOf } from './reseed.js';

const DEV_USER = { id: '3b8f2c1a-5d6e-4f70-8a9b-0c1d2e3f4a5b', email: 'dev@seeded.com' };
const TODAY = '2026-12-02';
const BOXING_DAY = '2026-12-26';

interface Department {
  id: string;
  name: string;
}

describe('seeding the busy Venue for the dev User: its Special Days', () => {
  let app: TestApp;
  let venuePath: string;
  let departments: Department[];

  async function getJson(path: string) {
    return (await app.request('GET', `${venuePath}${path}`, { as: DEV_USER })).json();
  }

  function departmentNamed(name: string) {
    const found = departments.find((department) => department.name === name);
    if (!found) throw new Error(`The seed has no ${name}`);
    return found;
  }

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock(`${TODAY}T12:00:00.000Z`);
    await reseedVenueOf({ db: app.db, staffLinkKey: randomBytes(32) }, DEV_USER, seedBusyVenue, TODAY);
    const [venue] = (await (await app.request('GET', '/api/venues', { as: DEV_USER })).json()) as [{ id: string }];
    venuePath = `/api/venues/${venue.id}`;
    departments = (await getJson('/departments')) as Department[];
  });

  afterEach(() => app.close());

  describe('when the Owner opens the Special Days', () => {
    let specialDays: unknown;

    beforeEach(async () => {
      specialDays = await getJson('/special-days');
    });

    it('opens Boxing Day late, with the Kitchen closing earlier than the Bar, and has a Quiz night a week after another, to show the same-note warning', () => {
      expect(specialDays).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            date: BOXING_DAY,
            note: 'Boxing Day',
            periods: [{ opensAt: '12:00', closesAt: '01:00' }],
            departments: [
              {
                departmentId: departmentNamed('Kitchen').id,
                hours: 'open',
                periods: [{ opensAt: '12:00', closesAt: '20:00' }],
              },
            ],
          }),
          expect.objectContaining({ date: '2026-12-16', note: 'Quiz night' }),
          expect.objectContaining({ date: '2026-12-23', note: 'Quiz night' }),
        ]),
      );
    });
  });
});
