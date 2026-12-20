import type { Plan } from '@rota-ready/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DEV_USER, startTestAppOnBusyVenue } from '#test/busy-venue-app.js';
import type { TestApp } from '#test/test-app.js';
import { allowSlowHooks } from '#test/slow-hooks.js';

const TODAY = '2026-01-07';
const NOW = '2026-01-07T12:00:00.000Z';

interface ShiftNeed {
  weekday: number;
  roleId: string;
  startTime: string | null;
  endTime: string | null;
  headcount: number;
}

allowSlowHooks();

describe('seeding the busy Venue for the dev User: Shift Needs', () => {
  let app: TestApp;

  beforeEach(async () => {
    app = await startTestAppOnBusyVenue(TODAY);
    app.setClock(NOW);
  });

  afterEach(() => app.close());

  describe('when the Owner opens the usual week of each Department', () => {
    let shiftNeedsByDepartment: Map<string, ShiftNeed[]>;
    let roleNames: Map<string, string>;
    let venuePlan: Plan | undefined;
    let staffMembers: { name: string; usualRole: { name: string }; roles: { name: string }[] }[];

    beforeEach(async () => {
      const [venue] = (await (await app.request('GET', '/api/venues', { as: DEV_USER })).json()) as [
        {
          id: string;
          plan: Plan;
        },
      ];
      venuePlan = venue.plan;
      const getJson = async (path: string) =>
        (await app.request('GET', `/api/venues/${venue.id}${path}`, { as: DEV_USER })).json();
      const departments = (await getJson('/departments')) as { id: string; name: string }[];
      const roles = (await getJson('/roles')) as { id: string; name: string }[];
      roleNames = new Map(roles.map(({ id, name }) => [id, name]));
      staffMembers = (await getJson('/staff-members')) as typeof staffMembers;
      shiftNeedsByDepartment = new Map(
        await Promise.all(
          departments.map(
            async ({ id, name }) => [name, (await getJson(`/departments/${id}/shift-needs`)) as ShiftNeed[]] as const,
          ),
        ),
      );
    });

    type NeedsOfArguments = { department: string; role: string };

    function needsOf({ department, role }: NeedsOfArguments) {
      return (shiftNeedsByDepartment.get(department) ?? [])
        .filter(({ roleId }) => roleNames.get(roleId) === role)
        .map(({ weekday, startTime, endTime, headcount }) => ({ weekday, startTime, endTime, headcount }));
    }

    function whoCanWorkHeadChef() {
      return staffMembers
        .filter(({ roles }) => roles.some(({ name }) => name === 'Head Chef'))
        .map(({ name, usualRole }) => ({ name, usualRole: usualRole.name }));
    }

    it('shows The Red Lion on Preview, a Head Chef from opening to 19:00 Tuesday to Saturday, a Chef Until Close every day the Kitchen opens, two Bartenders on Friday and Saturday evenings, and Tom Okafor, a Chef, able to cover Head Chef', () => {
      expect({
        venuePlan,
        headChefs: whoCanWorkHeadChef(),
        kitchenNeeds: shiftNeedsByDepartment.get('Kitchen')?.length,
        barNeeds: shiftNeedsByDepartment.get('Bar')?.length,
        headChef: needsOf({ department: 'Kitchen', role: 'Head Chef' }),
        chefDays: needsOf({ department: 'Kitchen', role: 'Chef' }).map(({ weekday }) => weekday),
        chefUntilClose: needsOf({ department: 'Kitchen', role: 'Chef' }).every(({ endTime }) => endTime === null),
        bartenders: needsOf({ department: 'Bar', role: 'Bartender' }),
      }).toEqual({
        venuePlan: 'preview',
        headChefs: [
          { name: 'Priya Shah', usualRole: 'Head Chef' },
          { name: 'Tom Okafor', usualRole: 'Chef' },
        ],
        kitchenNeeds: 13,
        barNeeds: 8,
        headChef: [2, 3, 4, 5, 6].map((weekday) => ({ weekday, startTime: null, endTime: '19:00', headcount: 1 })),
        chefDays: [2, 3, 4, 5, 6, 7],
        chefUntilClose: true,
        bartenders: [
          { weekday: 5, startTime: '18:00', endTime: '01:00', headcount: 2 },
          { weekday: 6, startTime: '18:00', endTime: '01:00', headcount: 2 },
        ],
      });
    });
  });
});
