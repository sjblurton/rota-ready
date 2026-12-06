import {
  addDays,
  shiftEndsAt,
  weekdaySchema,
  weekStartOf,
  zonedTimeToUtc,
  type ShiftRequest,
  type StaffMemberHours,
  type UnavailableEveryWeekRequest,
} from '@rota-ready/shared';
import { ShiftResponse, type Shift, type StaffMember, type Venue } from '#src/generated/prisma/client.js';
import type { SeedDepartment, Seeder, VenueSeed } from './seeder.js';

const TIME_ZONE = 'Europe/London';
const UNTIL_CLOSE = 'close';
const MONDAY = 0;
const TUESDAY = 1;
const WEDNESDAY = 2;
const THURSDAY = 3;
const FRIDAY = 4;
const SATURDAY = 5;
const SUNDAY = 6;

type PlannedShift = [day: number, startTime: string, endTime: string, role?: string];

interface PlannedStaffMember {
  name: string;
  email: string;
  phone: string | null;
  usualRole: string;
  otherRoles?: string[];
  hours?: StaffMemberHours;
  shifts: PlannedShift[];
}

const KITCHEN_ROLES = ['Head Chef', 'Chef', 'Kitchen Porter'];
const BAR_ROLES = ['Bar Manager', 'Bartender', 'Glass Collector'];

const STAFF: PlannedStaffMember[] = [
  {
    name: 'Priya Shah',
    email: 'priya@example.com',
    phone: '07700 900101',
    usualRole: 'Head Chef',
    hours: { targetHours: 40, maximumHours: 48 },
    shifts: [TUESDAY, WEDNESDAY, THURSDAY, FRIDAY, SATURDAY].map((day) => [day, '11:00', '19:00']),
  },
  {
    name: 'Tom Okafor',
    email: 'tom@example.com',
    phone: '07700 900102',
    usualRole: 'Chef',
    hours: { targetHours: 35, maximumHours: 45 },
    shifts: [WEDNESDAY, THURSDAY, FRIDAY, SATURDAY, SUNDAY].map((day) => [day, '14:00', UNTIL_CLOSE]),
  },
  {
    name: 'Ellie Ward',
    email: 'ellie@example.com',
    phone: null,
    usualRole: 'Chef',
    hours: { targetHours: 20, maximumHours: 30 },
    shifts: [
      [TUESDAY, '14:00', UNTIL_CLOSE],
      [FRIDAY, '11:00', '17:00'],
      [SUNDAY, '11:00', '19:00'],
    ],
  },
  {
    name: 'Marek Nowak',
    email: 'marek@example.com',
    phone: '07700 900104',
    usualRole: 'Kitchen Porter',
    hours: { targetHours: 30, maximumHours: 40 },
    shifts: [TUESDAY, WEDNESDAY, THURSDAY, FRIDAY, SATURDAY].map((day) => [day, '17:00', UNTIL_CLOSE]),
  },
  {
    name: 'Dan Price',
    email: 'dan@example.com',
    phone: null,
    usualRole: 'Kitchen Porter',
    hours: { targetHours: 15, maximumHours: 20 },
    shifts: [
      [FRIDAY, '11:00', '16:00'],
      [SATURDAY, '11:00', '16:00'],
      [SUNDAY, '12:00', UNTIL_CLOSE],
    ],
  },
  {
    name: 'Sam Jones',
    email: 'sam@example.com',
    phone: '07700 900106',
    usualRole: 'Bar Manager',
    hours: { targetHours: 40, maximumHours: 45 },
    shifts: [
      ...[MONDAY, TUESDAY, WEDNESDAY, THURSDAY].map((day): PlannedShift => [day, '11:30', '20:00']),
      [FRIDAY, '16:00', UNTIL_CLOSE],
      [SATURDAY, '16:00', UNTIL_CLOSE],
      [SUNDAY, '14:00', '20:00'],
    ],
  },
  {
    name: 'Jo Bloggs',
    email: 'jo@example.com',
    phone: '07700 900107',
    usualRole: 'Bartender',
    hours: { targetHours: 20, maximumHours: 30 },
    shifts: [
      [WEDNESDAY, '17:00', UNTIL_CLOSE],
      [FRIDAY, '18:00', UNTIL_CLOSE],
      [SATURDAY, '18:00', UNTIL_CLOSE],
      [SUNDAY, '12:00', '18:00'],
    ],
  },
  {
    name: 'Aisha Khan',
    email: 'aisha@example.com',
    phone: '07700 900108',
    usualRole: 'Bartender',
    hours: { targetHours: 16, maximumHours: 24 },
    shifts: [
      [MONDAY, '12:00', '18:00'],
      [TUESDAY, '12:00', '18:00'],
      [SATURDAY, '12:00', '18:00'],
    ],
  },
  {
    name: 'Liam Byrne',
    email: 'liam@example.com',
    phone: null,
    usualRole: 'Bartender',
    hours: { targetHours: 24, maximumHours: 32 },
    shifts: [
      [THURSDAY, '17:00', UNTIL_CLOSE],
      [FRIDAY, '20:00', '02:00'],
      [SATURDAY, '20:00', '02:00'],
      [SUNDAY, '12:00', '18:00'],
    ],
  },
  {
    name: 'Grace Lee',
    email: 'grace@example.com',
    phone: '07700 900110',
    usualRole: 'Bartender',
    hours: { targetHours: 16, maximumHours: 24 },
    shifts: [
      [MONDAY, '17:00', UNTIL_CLOSE],
      [TUESDAY, '17:00', UNTIL_CLOSE],
      [SATURDAY, '11:30', '19:30'],
    ],
  },
  {
    name: 'Kit Morgan',
    email: 'kit@example.com',
    phone: '07700 900111',
    usualRole: 'Glass Collector',
    otherRoles: ['Kitchen Porter'],
    shifts: [
      [WEDNESDAY, '17:00', '22:30', 'Kitchen Porter'],
      [FRIDAY, '19:00', '00:00'],
      [SATURDAY, '19:00', '00:00'],
    ],
  },
];

const ARCHIVED = { name: 'Ben Carter', email: 'ben@example.com', phone: null };
const ROLE_MOVED_AWAY = { name: 'Nia Evans', email: 'nia@example.com', phone: null, role: 'Food Runner' };
const ARCHIVED_ROLE = 'Bartender';
const UNAVAILABLE_DATES = [
  { name: 'Aisha Khan', weeksAhead: 0, firstDay: WEDNESDAY, lastDay: THURSDAY, note: 'Holiday' },
  { name: 'Grace Lee', weeksAhead: 1, firstDay: THURSDAY, lastDay: FRIDAY, note: 'Wedding' },
];
const UNAVAILABLE_OVER_A_SHIFT_NEXT_WEEK = { name: 'Aisha Khan', day: MONDAY, note: 'Dentist' };
const UNAVAILABLE_EVERY_WEEK: { name: string; request: UnavailableEveryWeekRequest }[] = [
  { name: 'Tom Okafor', request: { days: 'monday_to_friday', time: 'before', startsAt: null, endsAt: '12:00' } },
  { name: 'Priya Shah', request: { days: 'every_day', time: 'after', startsAt: '22:00', endsAt: null } },
];

function isoWeekdays(days: number[]) {
  return days.map((day) => weekdaySchema.parse(day + 1));
}

function instantAt(date: string, time: string) {
  return zonedTimeToUtc(date, time, TIME_ZONE);
}

function shiftRequestFor(
  staffMember: StaffMember,
  roleIdOf: (name: string) => string,
  weekStart: string,
  [day, startTime, endTime, role]: PlannedShift,
): ShiftRequest {
  const date = addDays(weekStart, day);
  const times =
    endTime === UNTIL_CLOSE
      ? { untilClose: true as const }
      : { untilClose: false as const, endsAt: shiftEndsAt(date, startTime, endTime, TIME_ZONE).toISOString() };
  return {
    staffMemberId: staffMember.id,
    startsAt: instantAt(date, startTime).toISOString(),
    roleId: role ? roleIdOf(role) : null,
    notes: null,
    ...times,
  };
}

interface World {
  venue: Venue;
  departments: SeedDepartment[];
  roleIdOf: (name: string) => string;
  staff: { staffMember: StaffMember; plan: PlannedStaffMember }[];
}

async function addShiftsOfWeek(seeder: Seeder, { venue, roleIdOf, staff }: World, weekStart: string) {
  seeder.setClock(instantAt(addDays(weekStart, -5), '10:00'));
  const shiftsByStaffMember = await Promise.all(
    staff.map(async ({ staffMember, plan }) => {
      const shifts: Shift[] = [];
      for (const planned of plan.shifts) {
        shifts.push(await seeder.addShift(venue, weekStart, shiftRequestFor(staffMember, roleIdOf, weekStart, planned)));
      }
      return shifts;
    }),
  );
  return shiftsByStaffMember.flat();
}

async function publishWeek(seeder: Seeder, { venue, departments }: World, weekStart: string) {
  seeder.setClock(instantAt(addDays(weekStart, -4), '18:00'));
  for (const department of departments) await seeder.publish(venue, department, weekStart);
}

function answerAt(seeder: Seeder, weekStart: string) {
  seeder.setClock(instantAt(addDays(weekStart, -2), '12:00'));
}

const DECLINED = { response: ShiftResponse.declined, declineReason: "Can't make it, sorry" } as const;
const CONFIRMED = { response: ShiftResponse.confirmed } as const;

async function seedLastWeek(seeder: Seeder, world: World, weekStart: string) {
  const shifts = await addShiftsOfWeek(seeder, world, weekStart);
  await publishWeek(seeder, world, weekStart);
  answerAt(seeder, weekStart);
  await Promise.all(shifts.map((shift, index) => seeder.respond(shift, index % 8 === 3 ? DECLINED : CONFIRMED)));
}

async function seedThisWeek(seeder: Seeder, world: World, weekStart: string) {
  const shifts = await addShiftsOfWeek(seeder, world, weekStart);
  await publishWeek(seeder, world, weekStart);
  answerAt(seeder, weekStart);
  const confirmed = shifts.filter((_, index) => index % 3 === 0);
  const declined = shifts.filter((_, index) => index % 3 !== 0 && index % 5 === 1);
  const unanswered = shifts.filter((shift) => !confirmed.includes(shift) && !declined.includes(shift));
  await Promise.all([
    ...confirmed.map((shift) => seeder.respond(shift, CONFIRMED)),
    ...declined.map((shift) => seeder.respond(shift, DECLINED)),
  ]);
  const [changed, removed] = unanswered.filter(({ untilClose }) => !untilClose);
  if (!changed || !removed) throw new Error('This Week needs two unanswered Shifts with an end time');
  seeder.setClock(instantAt(addDays(weekStart, -1), '15:00'));
  const oneHour = 60 * 60 * 1000;
  await seeder.editShift(world.venue, weekStart, changed, {
    staffMemberId: changed.staffMemberId,
    startsAt: new Date(changed.startsAt.getTime() + oneHour).toISOString(),
    endsAt: new Date(changed.endsAt.getTime() + oneHour).toISOString(),
    untilClose: false,
    roleId: changed.roleId,
    notes: 'Starts an hour later for the delivery',
  });
  await seeder.deleteShift(weekStart, removed);
}

async function seedNextWeek(seeder: Seeder, world: World, weekStart: string) {
  await addShiftsOfWeek(seeder, world, weekStart);
  await publishWeek(seeder, world, weekStart);
}

async function seedDraftWeek(seeder: Seeder, { venue, departments }: World, weekStart: string) {
  seeder.setClock(instantAt(addDays(weekStart, -5), '10:00'));
  await seeder.addSpecialDay(venue, {
    date: addDays(weekStart, WEDNESDAY),
    note: 'Quiz night',
    periods: [{ opensAt: '12:00', closesAt: '00:00' }],
    repeatsEveryYear: false,
    followsBankHoliday: false,
  });
  for (const department of departments) await seeder.copyLastWeek(venue, department, weekStart);
}

async function setUpVenue(seeder: Seeder, owner: Parameters<VenueSeed>[1], setUpAt: string): Promise<World> {
  seeder.setClock(instantAt(setUpAt, '10:00'));
  const venue = await seeder.createVenue(owner, { name: 'The Red Lion', timeZone: TIME_ZONE });
  const bar = await seeder.addDepartment(venue, { name: 'Bar', currentDepartmentName: 'Kitchen' });
  const kitchen = await seeder.firstDepartmentOf(venue);

  await seeder.setOpeningHours(kitchen, {
    weekdays: isoWeekdays([TUESDAY, WEDNESDAY, THURSDAY, FRIDAY, SATURDAY, SUNDAY]),
    periods: [{ opensAt: '12:00', closesAt: '22:00' }],
  });
  await seeder.updateDepartment(kitchen, { closeDownMinutes: 30 });
  await seeder.setOpeningHours(bar, { weekdays: isoWeekdays([MONDAY, TUESDAY, WEDNESDAY, THURSDAY]), periods: [{ opensAt: '12:00', closesAt: '23:00' }] });
  await seeder.setOpeningHours(bar, { weekdays: isoWeekdays([FRIDAY, SATURDAY]), periods: [{ opensAt: '12:00', closesAt: '01:00' }] });
  await seeder.setOpeningHours(bar, { weekdays: isoWeekdays([SUNDAY]), periods: [{ opensAt: '12:00', closesAt: '22:30' }] });
  await seeder.updateDepartment(bar, { closeDownMinutes: 45 });

  const roleIds = new Map<string, string>();
  for (const [department, names] of [
    [kitchen, KITCHEN_ROLES],
    [bar, BAR_ROLES],
  ] as const) {
    for (const name of names) roleIds.set(name, (await seeder.addRole(venue, { name, departmentId: department.id })).id);
  }
  const roleIdOf = (name: string) => {
    const id = roleIds.get(name);
    if (!id) throw new Error(`The seed has no ${name} Role`);
    return id;
  };

  const staff: World['staff'] = [];
  for (const plan of STAFF) {
    const staffMember = await seeder.addStaffMember(venue, {
      name: plan.name,
      email: plan.email,
      phone: plan.phone,
      roleId: roleIdOf(plan.usualRole),
    });
    if (plan.hours) await seeder.setHours(staffMember, plan.hours);
    if (plan.otherRoles) {
      const usualRoleId = roleIdOf(plan.usualRole);
      await seeder.setRoles(staffMember, { usualRoleId, roleIds: [usualRoleId, ...plan.otherRoles.map(roleIdOf)] });
    }
    staff.push({ staffMember, plan });
  }
  const archived = await seeder.addStaffMember(venue, { ...ARCHIVED, roleId: roleIdOf(ARCHIVED_ROLE) });
  await seeder.archive(archived);

  return { venue, departments: [kitchen, bar], roleIdOf, staff };
}

async function seedRoleMovedAwayFromBar(seeder: Seeder, { venue, departments }: World, weekStart: string) {
  const [kitchen, bar] = departments;
  if (!kitchen || !bar) throw new Error('The seed needs a Kitchen and a Bar');
  const { role: roleName, ...details } = ROLE_MOVED_AWAY;
  const role = await seeder.addRole(venue, { name: roleName, departmentId: bar.id });
  const staffMember = await seeder.addStaffMember(venue, { ...details, roleId: role.id });
  await seeder.addRow(venue, bar, weekStart, { staffMemberId: staffMember.id });
  await seeder.moveRole(role, kitchen);
}

function staffMemberNamed(world: World, name: string) {
  const found = world.staff.find(({ plan }) => plan.name === name);
  if (!found) throw new Error(`The seed has no ${name}`);
  return found.staffMember;
}

export const seedBusyVenue: VenueSeed = async (seeder, owner, today) => {
  const thisWeek = weekStartOf(instantAt(today, '12:00'), TIME_ZONE);
  const lastWeek = addDays(thisWeek, -7);
  const world = await setUpVenue(seeder, owner, addDays(lastWeek, -7));

  for (const { name, weeksAhead, firstDay, lastDay, note } of UNAVAILABLE_DATES) {
    const weekStart = addDays(thisWeek, 7 * weeksAhead);
    await seeder.addUnavailableDate(world.venue, staffMemberNamed(world, name), {
      firstDate: addDays(weekStart, firstDay),
      lastDate: addDays(weekStart, lastDay),
      note,
    });
  }
  for (const { name, request } of UNAVAILABLE_EVERY_WEEK) {
    await seeder.addUnavailableEveryWeek(world.venue, staffMemberNamed(world, name), request);
  }

  await seedLastWeek(seeder, world, lastWeek);
  await seedThisWeek(seeder, world, thisWeek);
  await seedNextWeek(seeder, world, addDays(thisWeek, 7));
  const overAShift = addDays(thisWeek, 7 + UNAVAILABLE_OVER_A_SHIFT_NEXT_WEEK.day);
  await seeder.addUnavailableDate(world.venue, staffMemberNamed(world, UNAVAILABLE_OVER_A_SHIFT_NEXT_WEEK.name), {
    firstDate: overAShift,
    lastDate: overAShift,
    note: UNAVAILABLE_OVER_A_SHIFT_NEXT_WEEK.note,
  });
  await seedDraftWeek(seeder, world, addDays(thisWeek, 14));
  await seedRoleMovedAwayFromBar(seeder, world, addDays(thisWeek, 14));
};
