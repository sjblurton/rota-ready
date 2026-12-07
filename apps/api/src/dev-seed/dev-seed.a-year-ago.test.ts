import { randomBytes } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { startTestApp, type TestApp } from '#test/test-app.js';
import { seedBusyVenue } from './busy-venue.js';
import { reseedVenueOf } from './reseed.js';

const DEV_USER = { id: '3b8f2c1a-5d6e-4f70-8a9b-0c1d2e3f4a5b', email: 'dev@seeded.com' };
const TODAY = '2026-07-01';
const BUSY_SPELL_WEEKS = ['2025-07-14', '2025-07-21', '2025-07-28'];
const WEEK_BEFORE_THE_SPELL = '2025-07-07';

interface Rota {
  status: string;
  shifts: { staffMemberId: string; startsAt: string }[];
}

describe('seeding the busy Venue for the dev User: a busy spell a year ago', () => {
  let app: TestApp;

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock(`${TODAY}T12:00:00.000Z`);
  });

  afterEach(() => app.close());

  describe('when it is seeded on Wednesday 1 July 2026, so the first empty Week starts on 20 July', () => {
    let kitchenWeeks: Map<string, Rota>;
    let priyaId: string | undefined;

    beforeEach(async () => {
      await reseedVenueOf({ db: app.db, staffLinkKey: randomBytes(32) }, DEV_USER, seedBusyVenue, TODAY);
      const [venue] = (await (await app.request('GET', '/api/venues', { as: DEV_USER })).json()) as { id: string }[];
      const getJson = async (path: string) =>
        (await app.request('GET', `/api/venues/${venue?.id}${path}`, { as: DEV_USER })).json();
      const departments = (await getJson('/departments')) as { id: string; name: string }[];
      const kitchen = departments.find(({ name }) => name === 'Kitchen');
      const staffMembers = (await getJson('/staff-members')) as { id: string; name: string }[];
      priyaId = staffMembers.find(({ name }) => name === 'Priya Shah')?.id;
      kitchenWeeks = new Map(
        await Promise.all(
          [WEEK_BEFORE_THE_SPELL, ...BUSY_SPELL_WEEKS].map(
            async (weekStart) => [weekStart, (await getJson(`/departments/${kitchen?.id}/rotas/${weekStart}`)) as Rota] as const,
          ),
        ),
      );
    });

    it("publishes the Kitchen's three Weeks around the same Week last year, and not the Week before them", () => {
      expect([...kitchenWeeks].map(([weekStart, { status, shifts }]) => [weekStart, status, shifts.length > 0])).toEqual([
        [WEEK_BEFORE_THE_SPELL, 'draft', false],
        ...BUSY_SPELL_WEEKS.map((weekStart) => [weekStart, 'published', true]),
      ]);
    });

    it('makes them busier than usual, with the Head Chef on Sunday too', () => {
      expect(
        BUSY_SPELL_WEEKS.map((weekStart) =>
          kitchenWeeks.get(weekStart)?.shifts.some(({ staffMemberId, startsAt }) => staffMemberId === priyaId && new Date(startsAt).getUTCDay() === 0),
        ),
      ).toEqual([true, true, true]);
    });
  });
});
