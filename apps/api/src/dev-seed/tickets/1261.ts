import { addDays, plan, weekStartOf, zonedTimeToUtc } from '@rota-ready/shared';
import type { VenueSeed } from '#src/dev-seed/seeder/dev-seeder.js';

const TIME_ZONE = 'Europe/London';
const SATURDAY = 6;
const MONDAY_TO_FRIDAY = [0, 1, 2, 3, 4];
const MONDAY_TO_SATURDAY = [0, 1, 2, 3, 4, 5];

type AtArguments = { date: string; time: string };

export const seedVenue: VenueSeed = async (seeder, owner, today) => {
  const at = ({ date, time }: AtArguments) => zonedTimeToUtc({ localDate: date, time, timeZone: TIME_ZONE });
  const thisWeek = weekStartOf(at({ date: today, time: '10:00' }), TIME_ZONE);
  const nextWeek = addDays(thisWeek, 7);
  seeder.setClock(at({ date: addDays(thisWeek, -7), time: '00:00' }));
  const created = await seeder.createVenue(owner, { name: 'The Long Week', timeZone: TIME_ZONE });
  const venue = await seeder.putOnPlan(created, plan.preview);
  const department = await seeder.firstDepartmentOf(venue);
  const role = await seeder.addRole(venue, { name: 'Chef', departmentId: department.id });
  await seeder.addShiftNeed(department, {
    weekday: SATURDAY,
    roleId: role.id,
    startTime: '12:00',
    endTime: '18:00',
    headcount: 2,
  });
  const add = (name: string) => seeder.addStaffMember(venue, { name, email: null, phone: null, roleId: role.id });
  const alex = await add('Alex Long');
  await add('Sam Free');

  const addAlexsWeek = async (weekStart: string, days: number[]) => {
    for (const day of days) {
      const date = addDays(weekStart, day);
      await seeder.addShift(venue, weekStart, {
        staffMemberId: alex.id,
        startsAt: at({ date, time: '12:00' }).toISOString(),
        endsAt: at({ date, time: '18:00' }).toISOString(),
        untilClose: false,
        roleId: null,
        notes: null,
      });
    }
  };
  await addAlexsWeek(thisWeek, MONDAY_TO_SATURDAY);
  await addAlexsWeek(nextWeek, MONDAY_TO_FRIDAY);
};
