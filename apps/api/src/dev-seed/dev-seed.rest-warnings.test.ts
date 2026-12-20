import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DEV_USER, startTestAppOnBusyVenue } from '#test/busy-venue-app.js';
import type { TestApp } from '#test/test-app.js';
import { allowSlowHooks } from '#test/slow-hooks.js';

const TODAY = '2026-01-07';
const NOW = '2026-01-07T12:00:00.000Z';
const THIS_WEEK = '2026-01-05';

type RestWarning = { rule: 'daily_rest'; shiftId: string } | { rule: 'weekly_rest'; staffMemberId: string };

interface Rota {
  shifts: { id: string; staffMemberId: string }[];
  restWarnings: RestWarning[];
}

allowSlowHooks();

describe('seeding the busy Venue for the dev User: its Rest Warnings', () => {
  let app: TestApp;

  beforeEach(async () => {
    app = await startTestAppOnBusyVenue(TODAY);
    app.setClock(NOW);
  });

  afterEach(() => app.close());

  describe('when it is seeded', () => {
    let warnings: { rule: string; staffMember: string | undefined }[];

    beforeEach(async () => {
      const [venue] = (await (await app.request('GET', '/api/venues', { as: DEV_USER })).json()) as [{ id: string }];
      const venuePath = `/api/venues/${venue.id}`;
      const getJson = async (path: string) =>
        (await app.request('GET', `${venuePath}${path}`, { as: DEV_USER })).json();
      const staffMembers = (await getJson('/staff-members')) as { id: string; name: string }[];
      const departments = (await getJson('/departments')) as { id: string }[];
      const rotas = (await Promise.all(
        departments.map(({ id }) => getJson(`/departments/${id}/rotas/${THIS_WEEK}`)),
      )) as Rota[];
      const shifts = rotas.flatMap((rota) => rota.shifts);
      const nameOf = (staffMemberId: string | undefined) => staffMembers.find(({ id }) => id === staffMemberId)?.name;
      warnings = rotas
        .flatMap((rota) => rota.restWarnings)
        .map((warning) => ({
          rule: warning.rule,
          staffMember: nameOf(
            warning.rule === 'daily_rest'
              ? shifts.find(({ id }) => id === warning.shiftId)?.staffMemberId
              : warning.staffMemberId,
          ),
        }));
    });

    it("warns about Liam's daily rest and Sam's weekly rest this Week", () => {
      expect(warnings).toEqual(
        expect.arrayContaining([
          { rule: 'daily_rest', staffMember: 'Liam Byrne' },
          { rule: 'weekly_rest', staffMember: 'Sam Jones' },
        ]),
      );
    });
  });
});
