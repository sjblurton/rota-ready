import { randomBytes } from 'node:crypto';
import {
  unavailableOn,
  unavailableOfStaffMember,
  weekDays,
  type MaximumHoursWarning,
  type UnavailableDate,
  type UnavailableEveryWeek,
} from '@rota-ready/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { startTestApp, type TestApp } from '#test/test-app.js';
import { seedBusyVenue } from '#src/dev-seed/seed-busy-venue.js';
import { reseedVenueOf } from '#src/dev-seed/reseed.js';
import { allowSlowHooks } from '#test/slow-hooks.js';

const DEV_USER = { id: '3b8f2c1a-5d6e-4f70-8a9b-0c1d2e3f4a5b', email: 'dev@seeded.com' };
const TODAY = '2026-01-05';
const NOW = '2026-01-05T08:00:00.000Z';
const THIS_WEEK = '2026-01-05';

allowSlowHooks();

describe('seeding the busy Venue for the dev User: Unavailable days on the Rota and Maximum Hours', () => {
  let app: TestApp;

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock(NOW);
  });

  afterEach(() => app.close());

  describe('when it is seeded', () => {
    let aishasDays: ('all day' | 'part day' | null)[];
    let warnings: { name: string | undefined; department: string; warning: MaximumHoursWarning }[];

    beforeEach(async () => {
      await reseedVenueOf(
        { db: app.db, staffLinkKey: randomBytes(32) },
        { owner: DEV_USER, seedVenue: seedBusyVenue, today: TODAY },
      );
      const [venue] = (await (await app.request('GET', '/api/venues', { as: DEV_USER })).json()) as [{ id: string }];
      const venuePath = `/api/venues/${venue.id}`;
      const getJson = async (path: string) =>
        (await app.request('GET', `${venuePath}${path}`, { as: DEV_USER })).json();
      const staffMembers = (await getJson('/staff-members')) as { id: string; name: string }[];
      const aisha = staffMembers.find(({ name }) => name === 'Aisha Khan')?.id;
      const dates = (await getJson('/unavailable-dates')) as UnavailableDate[];
      const everyWeek = (await getJson('/unavailable-every-week')) as UnavailableEveryWeek[];
      aishasDays = weekDays(THIS_WEEK).map((date) => {
        const onDay = unavailableOn(date, unavailableOfStaffMember(aisha ?? '', { dates, everyWeek }));
        if (!onDay) {
          return null;
        }
        return onDay.allDay ? 'all day' : 'part day';
      });
      const departments = (await getJson('/departments')) as { id: string; name: string }[];
      const rotas = await Promise.all(
        departments.map(async ({ id, name }) => ({
          department: name,
          rota: (await getJson(`/departments/${id}/rotas/${THIS_WEEK}`)) as {
            maximumHoursWarnings: MaximumHoursWarning[];
          },
        })),
      );
      warnings = rotas.flatMap(({ department, rota }) =>
        rota.maximumHoursWarnings.map((warning) => ({
          name: staffMembers.find(({ id }) => id === warning.staffMemberId)?.name,
          department,
          warning,
        })),
      );
    });

    it('marks Aisha all day on her Wednesday and Thursday Holiday and part day on Friday, and puts Kit over Maximum Hours with Kitchen hours', () => {
      expect({ aishasDays, warnings }).toEqual({
        aishasDays: [null, null, 'all day', 'all day', 'part day', null, null],
        warnings: expect.arrayContaining([
          {
            name: 'Kit Morgan',
            department: 'Bar',
            warning: expect.objectContaining({
              maximumMinutes: 900,
              otherDepartments: [{ department: 'Kitchen', minutes: 330 }],
            }),
          },
        ]),
      });
    });
  });
});
