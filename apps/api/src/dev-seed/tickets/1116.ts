import {
  addDays,
  plan,
  shiftEndsAt,
  weekStartOf,
  zonedTimeToUtc,
  type StaffMemberHours,
  type UnavailableEveryWeekRequest,
} from '@rota-ready/shared';
import type { VenueSeed } from '#src/dev-seed/seeder/dev-seeder.js';

const TIME_ZONE = 'Europe/London';
const WEDNESDAY = 2;
const THURSDAY = 3;
const FRIDAY = 4;
const SATURDAY = 5;
const TUESDAY = 1;

interface PlannedStaffMember {
  name: string;
  email: string | null;
  hours?: StaffMemberHours;
  unavailable: UnavailableEveryWeekRequest;
  shifts: [day: number, startTime: string, endTime: string][];
}

const STAFF: PlannedStaffMember[] = [
  {
    name: 'Dan Price',
    email: 'dan@example.com',
    hours: { targetHours: 8, maximumHours: 10 },
    unavailable: { days: 'wednesday', time: 'all_day', startsAt: null, endsAt: null },
    shifts: [
      [WEDNESDAY, '10:00', '18:00'],
      [FRIDAY, '10:00', '18:00'],
    ],
  },
  {
    name: 'Ellie Ward',
    email: 'ellie@example.com',
    unavailable: { days: 'every_day', time: 'after', startsAt: '22:00', endsAt: null },
    shifts: [
      [TUESDAY, '14:00', '23:30'],
      [WEDNESDAY, '07:00', '15:00'],
      [SATURDAY, '14:00', '23:00'],
    ],
  },
  {
    name: 'Kit Morgan',
    email: null,
    hours: { targetHours: 12, maximumHours: 15 },
    unavailable: { days: 'every_day', time: 'before', startsAt: null, endsAt: '12:00' },
    shifts: [
      [WEDNESDAY, '09:00', '15:00'],
      [FRIDAY, '17:00', '23:30'],
      [SATURDAY, '08:00', '15:00'],
    ],
  },
  {
    name: 'Priya Shah',
    email: 'priya@example.com',
    hours: { targetHours: 16, maximumHours: 20 },
    unavailable: { days: 'thursday', time: 'after', startsAt: '22:00', endsAt: null },
    shifts: [
      [THURSDAY, '15:00', '23:30'],
      [FRIDAY, '08:00', '18:00'],
      [SATURDAY, '09:00', '19:00'],
    ],
  },
];

export const seedVenue: VenueSeed = async (seeder, owner, today) => {
  const now = zonedTimeToUtc({ localDate: today, time: '10:00', timeZone: TIME_ZONE });
  const nextWeek = addDays(weekStartOf(now, TIME_ZONE), 7);
  seeder.setClock(now);
  const created = await seeder.createVenue(owner, { name: 'The Long List', timeZone: TIME_ZONE });
  const venue = await seeder.putOnPlan(created, plan.preview);
  const department = await seeder.firstDepartmentOf(venue);
  const role = await seeder.addRole(venue, { name: 'Chef', departmentId: department.id });

  for (const { name, email, hours, unavailable, shifts } of STAFF) {
    const staffMember = await seeder.addStaffMember(venue, { name, email, phone: null, roleId: role.id });
    if (hours) {
      await seeder.setHours(staffMember, hours);
    }
    await seeder.addUnavailableEveryWeek(venue, staffMember, unavailable);
    for (const [day, startTime, endTime] of shifts) {
      const date = addDays(nextWeek, day);
      await seeder.addShift(venue, nextWeek, {
        staffMemberId: staffMember.id,
        startsAt: zonedTimeToUtc({ localDate: date, time: startTime, timeZone: TIME_ZONE }).toISOString(),
        endsAt: shiftEndsAt({ localDate: date, startTime, endTime, timeZone: TIME_ZONE }).toISOString(),
        untilClose: false,
        roleId: null,
        notes: null,
      });
    }
  }
};
