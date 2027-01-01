import {
  addDays,
  departmentHours,
  plan as venuePlan,
  shiftEndsAt,
  weekDays,
  weekdaySchema,
  weekStartOf,
  zonedTimeToUtc,
  type ShiftNeedRequest,
  type ShiftRequest,
  type StaffMemberHours,
  type UnavailableEveryWeekRequest,
  unavailableDays,
  unavailableTime,
} from '@rota-ready/shared';
import { type Shift, type StaffMember, type Venue } from '#src/generated/prisma/client.js';
import { inParallel } from './in-parallel.js';
import type { SeedDepartment, SeedOwner, Seeder } from './seeder.js';

const TIME_ZONE = 'Europe/London';
const UNTIL_CLOSE = 'close';
const FROM_OPENING = 'open';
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
  email: string | null;
  phone: string | null;
  usualRole: string;
  otherRoles?: string[];
  hours?: StaffMemberHours;
  shifts: PlannedShift[];
}

const KITCHEN_ROLES = ['Head Chef', 'Chef', 'Kitchen Porter'];
const BAR_ROLES = ['Bar Manager', 'Bar Staff', 'Glass Collector'];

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
    otherRoles: ['Head Chef'],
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
    usualRole: 'Bar Staff',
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
    usualRole: 'Bar Staff',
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
    usualRole: 'Bar Staff',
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
    usualRole: 'Bar Staff',
    hours: { targetHours: 16, maximumHours: 24 },
    shifts: [
      [MONDAY, '17:00', UNTIL_CLOSE],
      [TUESDAY, '17:00', UNTIL_CLOSE],
      [SATURDAY, '11:30', '19:30'],
    ],
  },
  {
    name: 'Kit Morgan',
    email: null,
    phone: '07700 900111',
    usualRole: 'Glass Collector',
    otherRoles: ['Kitchen Porter'],
    hours: { targetHours: 12, maximumHours: 15 },
    shifts: [
      [WEDNESDAY, '17:00', '22:30', 'Kitchen Porter'],
      [FRIDAY, '19:00', '00:00'],
      [SATURDAY, '19:00', '00:00'],
    ],
  },
];

const ARCHIVED = { name: 'Ben Carter', email: 'ben@example.com', phone: null };
const ROLE_MOVED_AWAY = { name: 'Nia Evans', email: 'nia@example.com', phone: null, role: 'Food Runner' };
const ARCHIVED_ROLE = 'Bar Staff';
const UNAVAILABLE_DATES = [
  { name: 'Aisha Khan', weeksAhead: 0, firstDay: WEDNESDAY, lastDay: THURSDAY, note: 'Holiday' },
  { name: 'Grace Lee', weeksAhead: 1, firstDay: THURSDAY, lastDay: FRIDAY, note: 'Wedding' },
];
const UNAVAILABLE_OVER_A_SHIFT_NEXT_WEEK = { name: 'Aisha Khan', day: MONDAY, note: 'Dentist' };
const CHRISTMAS_HOLIDAY = { name: 'Liam Byrne', note: 'Holiday' };
const UNAVAILABLE_EVERY_WEEK: { name: string; request: UnavailableEveryWeekRequest }[] = [
  {
    name: 'Tom Okafor',
    request: { days: unavailableDays.monday_to_friday, time: unavailableTime.before, startsAt: null, endsAt: '12:00' },
  },
  {
    name: 'Priya Shah',
    request: { days: unavailableDays.every_day, time: unavailableTime.after, startsAt: '22:00', endsAt: null },
  },
  {
    name: 'Aisha Khan',
    request: { days: unavailableDays.friday, time: unavailableTime.after, startsAt: '18:00', endsAt: null },
  },
];

interface PlannedShiftNeed {
  role: string;
  days: number[];
  startTime: string;
  endTime: string;
  headcount: number;
}

const KITCHEN_SHIFT_NEEDS: PlannedShiftNeed[] = [
  {
    role: 'Head Chef',
    days: [TUESDAY, WEDNESDAY, THURSDAY, FRIDAY, SATURDAY],
    startTime: FROM_OPENING,
    endTime: '19:00',
    headcount: 1,
  },
  {
    role: 'Chef',
    days: [TUESDAY, WEDNESDAY, THURSDAY, FRIDAY, SATURDAY, SUNDAY],
    startTime: '14:00',
    endTime: UNTIL_CLOSE,
    headcount: 1,
  },
  { role: 'Kitchen Porter', days: [FRIDAY, SATURDAY], startTime: '17:00', endTime: UNTIL_CLOSE, headcount: 2 },
];

const BAR_SHIFT_NEEDS: PlannedShiftNeed[] = [
  {
    role: 'Bar Manager',
    days: [MONDAY, TUESDAY, WEDNESDAY, THURSDAY],
    startTime: '11:30',
    endTime: '20:00',
    headcount: 1,
  },
  { role: 'Bar Staff', days: [FRIDAY, SATURDAY], startTime: '18:00', endTime: '01:00', headcount: 2 },
  { role: 'Glass Collector', days: [FRIDAY, SATURDAY], startTime: '19:00', endTime: '00:00', headcount: 1 },
];

interface WeekChanges {
  off: [name: string, day: number][];
  extra: [name: string, shift: PlannedShift][];
}

const BUSY_WEEKENDS_QUIET_MONDAYS: WeekChanges = {
  off: [
    ['Aisha Khan', MONDAY],
    ['Aisha Khan', TUESDAY],
  ],
  extra: [
    ['Aisha Khan', [THURSDAY, '12:00', '18:00']],
    ['Grace Lee', [FRIDAY, '19:00', UNTIL_CLOSE]],
    ['Ellie Ward', [SATURDAY, '17:00', UNTIL_CLOSE]],
  ],
};

const NO_CHANGES: WeekChanges = { off: [], extra: [] };

const ROTA_HISTORY: WeekChanges[] = [
  NO_CHANGES,
  { off: [['Priya Shah', TUESDAY]], extra: [['Priya Shah', [SUNDAY, '11:00', '19:00']]] },
  { off: [['Jo Bloggs', WEDNESDAY]], extra: [['Aisha Khan', [WEDNESDAY, '17:00', UNTIL_CLOSE]]] },
  { off: [['Dan Price', SATURDAY]], extra: [['Kit Morgan', [SATURDAY, '11:00', '16:00', 'Kitchen Porter']]] },
  {
    off: [
      ['Marek Nowak', THURSDAY],
      ['Tom Okafor', SUNDAY],
    ],
    extra: [['Dan Price', [THURSDAY, '17:00', UNTIL_CLOSE]]],
  },
  {
    off: [
      ['Liam Byrne', SATURDAY],
      ['Grace Lee', SATURDAY],
    ],
    extra: [['Grace Lee', [SATURDAY, '20:00', '02:00']]],
  },
  {
    off: [
      ['Sam Jones', SUNDAY],
      ['Jo Bloggs', SUNDAY],
    ],
    extra: [['Jo Bloggs', [SUNDAY, '14:00', UNTIL_CLOSE]]],
  },
  { off: [['Ellie Ward', TUESDAY]], extra: [['Tom Okafor', [TUESDAY, '14:00', UNTIL_CLOSE]]] },
];

const CHRISTMAS_COVER: Record<string, [startTime: string, endTime: string]> = {
  'Head Chef': ['11:00', '19:00'],
  Chef: ['14:00', UNTIL_CLOSE],
  'Kitchen Porter': ['17:00', UNTIL_CLOSE],
  'Bar Manager': ['12:00', '20:00'],
  'Bar Staff': ['18:00', UNTIL_CLOSE],
  'Glass Collector': ['19:00', UNTIL_CLOSE],
};

function isoWeekdays(days: number[]) {
  return days.map((day) => weekdaySchema.parse(day + 1));
}

type InstantAtArguments = { date: string; time: string };

function instantAt({ date, time }: InstantAtArguments) {
  return zonedTimeToUtc({ localDate: date, time, timeZone: TIME_ZONE });
}

type ShiftRequestForArguments = {
  staffMember: StaffMember;
  roleIdOf: (name: string) => string;
  weekStart: string;
  planned: PlannedShift;
};

function shiftRequestFor({ staffMember, roleIdOf, weekStart, planned }: ShiftRequestForArguments): ShiftRequest {
  const [day, startTime, endTime, role] = planned;
  const date = addDays(weekStart, day);
  const times =
    endTime === UNTIL_CLOSE
      ? { untilClose: true as const }
      : {
          untilClose: false as const,
          endsAt: shiftEndsAt({ localDate: date, startTime, endTime, timeZone: TIME_ZONE }).toISOString(),
        };
  return {
    staffMemberId: staffMember.id,
    startsAt: instantAt({ date, time: startTime }).toISOString(),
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

type ShiftsOfWeek = (plan: PlannedStaffMember) => PlannedShift[];

const usualShifts: ShiftsOfWeek = (plan) => plan.shifts;

type WeekToSeed = { seeder: Seeder; world: World; weekStart: string; shiftsOf?: ShiftsOfWeek | undefined };

async function addShiftsOfWeek({
  seeder,
  world: { venue, roleIdOf, staff },
  weekStart,
  shiftsOf = usualShifts,
}: WeekToSeed) {
  seeder.setClock(instantAt({ date: addDays(weekStart, -5), time: '10:00' }));
  const shiftsByStaffMember = await inParallel(
    staff.map(({ staffMember, plan }) => async () => {
      const shifts: Shift[] = [];
      for (const planned of shiftsOf(plan)) {
        const [day] = planned;
        if (isChristmasDay(addDays(weekStart, day))) {
          continue;
        }
        shifts.push(
          await seeder.addShift(venue, weekStart, shiftRequestFor({ staffMember, roleIdOf, weekStart, planned })),
        );
      }
      return shifts;
    }),
  );
  return shiftsByStaffMember.flat();
}

async function publishWeek(seeder: Seeder, { venue, departments }: World, weekStart: string) {
  seeder.setClock(instantAt({ date: addDays(weekStart, -4), time: '18:00' }));
  for (const department of departments) {
    await seeder.publish(venue, department, weekStart);
  }
}

function answerAt(seeder: Seeder, weekStart: string) {
  seeder.setClock(instantAt({ date: addDays(weekStart, -2), time: '12:00' }));
}

const COVER_REASON = "Can't make it, sorry";

async function seedLastWeek(seeder: Seeder, world: World, weekStart: string) {
  const shifts = await addShiftsOfWeek({ seeder, world, weekStart });
  await publishWeek(seeder, world, weekStart);
  answerAt(seeder, weekStart);
  await inParallel(shifts.map((shift) => () => seeder.markSeen(shift)));
}

async function seedThisWeek(seeder: Seeder, world: World, weekStart: string) {
  const shifts = await addShiftsOfWeek({ seeder, world, weekStart });
  await publishWeek(seeder, world, weekStart);
  answerAt(seeder, weekStart);
  const confirmed = shifts.filter((_, index) => index % 3 === 0);
  const askedForCover = shifts.filter((_, index) => index % 3 !== 0 && index % 5 === 1);
  const unanswered = shifts.filter((shift) => !confirmed.includes(shift) && !askedForCover.includes(shift));
  await inParallel([
    ...confirmed.map((shift) => () => seeder.markSeen(shift)),
    ...askedForCover.map((shift) => () => seeder.askForCover(shift, COVER_REASON)),
  ]);
  const [changed, removed] = unanswered.filter(({ untilClose }) => !untilClose);
  if (!changed || !removed) {
    throw new Error('This Week needs two unanswered Shifts with an end time');
  }
  seeder.setClock(instantAt({ date: addDays(weekStart, -1), time: '15:00' }));
  const oneHour = 60 * 60 * 1000;
  await seeder.editShift({
    venue: world.venue,
    weekStart,
    shift: changed,
    request: {
      staffMemberId: changed.staffMemberId,
      startsAt: new Date(changed.startsAt.getTime() + oneHour).toISOString(),
      endsAt: new Date(changed.endsAt.getTime() + oneHour).toISOString(),
      untilClose: false,
      roleId: changed.roleId,
      notes: 'Starts an hour later for the delivery',
    },
  });
  await seeder.deleteShift(weekStart, removed);
  await seeder.addShift(world.venue, weekStart, {
    staffMemberId: removed.staffMemberId,
    startsAt: new Date(removed.startsAt.getTime() + oneHour).toISOString(),
    endsAt: removed.endsAt.toISOString(),
    untilClose: false,
    roleId: removed.roleId,
    notes: null,
  });
}

async function seedPublishedWeek({ seeder, world, weekStart, shiftsOf }: WeekToSeed) {
  await addShiftsOfWeek({ seeder, world, weekStart, shiftsOf });
  await publishWeek(seeder, world, weekStart);
}

function withChanges(name: string, shifts: PlannedShift[], { off, extra }: WeekChanges): PlannedShift[] {
  const daysOff = new Set(off.filter(([offName]) => offName === name).map(([, day]) => day));
  const extras = extra.filter(([extraName]) => extraName === name).map(([, shift]) => shift);
  return [...shifts.filter(([day]) => !daysOff.has(day)), ...extras];
}

function historyShifts(changes: WeekChanges): ShiftsOfWeek {
  return (plan) => withChanges(plan.name, withChanges(plan.name, plan.shifts, BUSY_WEEKENDS_QUIET_MONDAYS), changes);
}

function christmasCover(plan: PlannedStaffMember, day: number): PlannedShift[] {
  const cover = CHRISTMAS_COVER[plan.usualRole];
  if (!cover || (day === MONDAY && KITCHEN_ROLES.includes(plan.usualRole))) {
    return [];
  }
  return [[day, ...cover]];
}

type WithChristmasArguments = { weekStart: string; christmasDay: string };

function withChristmas(shiftsOf: ShiftsOfWeek, { weekStart, christmasDay }: WithChristmasArguments): ShiftsOfWeek {
  const dayOf = (date: string) => weekDays(weekStart).indexOf(date);
  const busyDays = [addDays(christmasDay, -1), addDays(christmasDay, 1)].map(dayOf).filter((day) => day >= 0);
  return (plan) => {
    const shifts = shiftsOf(plan);
    const cover = busyDays
      .filter((busyDay) => shifts.every(([day]) => day !== busyDay))
      .flatMap((busyDay) => christmasCover(plan, busyDay));
    return [...shifts, ...cover];
  };
}

function weekOf(date: string) {
  return weekStartOf(instantAt({ date, time: '12:00' }), TIME_ZONE);
}

function isChristmasDay(date: string) {
  return date.endsWith('-12-25');
}

function christmasDayIn(year: number) {
  return `${year}-12-25`;
}

function firstChristmasDayAfter(weekStart: string) {
  let year = Number(weekStart.slice(0, 4));
  while (weekOf(christmasDayIn(year)) <= weekStart) {
    year += 1;
  }
  return christmasDayIn(year);
}

function lastChristmasDayBefore(weekStart: string) {
  let year = Number(weekStart.slice(0, 4));
  while (weekOf(addDays(christmasDayIn(year), 1)) >= weekStart) {
    year -= 1;
  }
  return christmasDayIn(year);
}

interface RotaHistory {
  weeks: { weekStart: string; shiftsOf: ShiftsOfWeek }[];
  firstWeek: string;
}

type RotaHistoryBeforeArguments = { lastWeek: string; lastChristmasDay: string };

function rotaHistoryBefore({ lastWeek, lastChristmasDay }: RotaHistoryBeforeArguments): RotaHistory {
  const varied = ROTA_HISTORY.map((changes, index) => ({
    weekStart: addDays(lastWeek, -7 * (ROTA_HISTORY.length - index)),
    shiftsOf: historyShifts(changes),
  }));
  const christmasWeeks = [
    ...new Set([addDays(lastChristmasDay, -1), lastChristmasDay, addDays(lastChristmasDay, 1)].map(weekOf)),
  ];
  const weekStarts = [...new Set([...varied.map(({ weekStart }) => weekStart), ...christmasWeeks])].toSorted();
  const weeks = weekStarts.map((weekStart) => {
    const shiftsOf = varied.find((week) => week.weekStart === weekStart)?.shiftsOf ?? historyShifts(NO_CHANGES);
    return {
      weekStart,
      shiftsOf: christmasWeeks.includes(weekStart)
        ? withChristmas(shiftsOf, { weekStart, christmasDay: lastChristmasDay })
        : shiftsOf,
    };
  });
  return { weeks, firstWeek: weekStarts[0] ?? lastWeek };
}

async function seedDraftWeek(seeder: Seeder, { venue, departments }: World, weekStart: string) {
  seeder.setClock(instantAt({ date: addDays(weekStart, -5), time: '10:00' }));
  await seeder.addSpecialDay(venue, {
    date: addDays(weekStart, WEDNESDAY),
    note: 'Quiz night',
    periods: [{ opensAt: '12:00', closesAt: '00:00' }],
    departments: [],
    repeatsEveryYear: false,
    followsBankHoliday: false,
  });
  for (const department of departments) {
    await seeder.copyLastWeek(venue, department, weekStart);
  }
}

async function seedBoxingDay(seeder: Seeder, { venue, departments }: World, boxingDay: string) {
  const [kitchen] = departments;
  if (!kitchen) {
    throw new Error('The seed needs a Kitchen');
  }
  await seeder.addSpecialDay(venue, {
    date: boxingDay,
    note: 'Boxing Day',
    periods: [{ opensAt: '12:00', closesAt: '01:00' }],
    departments: [
      { departmentId: kitchen.id, hours: departmentHours.open, periods: [{ opensAt: '12:00', closesAt: '20:00' }] },
    ],
    repeatsEveryYear: false,
    followsBankHoliday: false,
  });
}

async function setUpVenue(seeder: Seeder, owner: SeedOwner, venueSetUpDate: string): Promise<World> {
  seeder.setClock(instantAt({ date: venueSetUpDate, time: '10:00' }));
  const created = await seeder.createVenue(owner, { name: 'The Red Lion', timeZone: TIME_ZONE });
  const venue = await seeder.putOnPlan(created, venuePlan.preview);
  const bar = await seeder.addDepartment(venue, { name: 'Bar', currentDepartmentName: 'Kitchen' });
  const kitchen = await seeder.firstDepartmentOf(venue);

  await seeder.setOpeningHours(kitchen, {
    weekdays: isoWeekdays([TUESDAY, WEDNESDAY, THURSDAY, FRIDAY, SATURDAY, SUNDAY]),
    periods: [{ opensAt: '12:00', closesAt: '22:00' }],
  });
  await seeder.updateDepartment(kitchen, { closeDownMinutes: 30 });
  await seeder.setOpeningHours(bar, {
    weekdays: isoWeekdays([MONDAY, TUESDAY, WEDNESDAY, THURSDAY]),
    periods: [{ opensAt: '12:00', closesAt: '23:00' }],
  });
  await seeder.setOpeningHours(bar, {
    weekdays: isoWeekdays([FRIDAY, SATURDAY]),
    periods: [{ opensAt: '12:00', closesAt: '01:00' }],
  });
  await seeder.setOpeningHours(bar, {
    weekdays: isoWeekdays([SUNDAY]),
    periods: [{ opensAt: '12:00', closesAt: '22:30' }],
  });
  await seeder.updateDepartment(bar, { closeDownMinutes: 45 });

  const roleIds = new Map<string, string>();
  for (const [department, names] of [
    [kitchen, KITCHEN_ROLES],
    [bar, BAR_ROLES],
  ] as const) {
    for (const name of names) {
      const role = await seeder.addRole(venue, { name, departmentId: department.id });
      roleIds.set(name, role.id);
    }
  }
  const roleIdOf = (name: string) => {
    const id = roleIds.get(name);
    if (!id) {
      throw new Error(`The seed has no ${name} Role`);
    }
    return id;
  };

  for (const [department, plannedNeeds] of [
    [kitchen, KITCHEN_SHIFT_NEEDS],
    [bar, BAR_SHIFT_NEEDS],
  ] as const) {
    for (const { role, days, startTime, endTime, headcount } of plannedNeeds) {
      for (const weekday of isoWeekdays(days)) {
        const request: ShiftNeedRequest = {
          weekday,
          roleId: roleIdOf(role),
          startTime: startTime === FROM_OPENING ? null : startTime,
          endTime: endTime === UNTIL_CLOSE ? null : endTime,
          headcount,
        };
        await seeder.addShiftNeed(department, request);
      }
    }
  }

  const staff: World['staff'] = [];
  for (const plan of STAFF) {
    const staffMember = await seeder.addStaffMember(venue, {
      name: plan.name,
      email: plan.email,
      phone: plan.phone,
      roleId: roleIdOf(plan.usualRole),
    });
    if (plan.hours) {
      await seeder.setHours(staffMember, plan.hours);
    }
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
  if (!kitchen || !bar) {
    throw new Error('The seed needs a Kitchen and a Bar');
  }
  const { role: roleName, ...details } = ROLE_MOVED_AWAY;
  const role = await seeder.addRole(venue, { name: roleName, departmentId: bar.id });
  const staffMember = await seeder.addStaffMember(venue, { ...details, roleId: role.id });
  await seeder.addRow({ venue, department: bar, weekStart, row: { staffMemberId: staffMember.id } });
  await seeder.moveRole(role, kitchen);
}

type FirstWeekNotStartedArguments = { weekStart: string; firstDay: number; today: string };

function firstWeekNotStarted({ weekStart, firstDay, today }: FirstWeekNotStartedArguments) {
  return addDays(weekStart, firstDay) < today ? addDays(weekStart, 7) : weekStart;
}

function staffMemberNamed(world: World, name: string) {
  const found = world.staff.find(({ plan }) => plan.name === name);
  if (!found) {
    throw new Error(`The seed has no ${name}`);
  }
  return found.staffMember;
}

type SeedRedLionArguments = { owner: SeedOwner; today: string };

export async function seedRedLion(seeder: Seeder, { owner, today }: SeedRedLionArguments): Promise<Venue> {
  const thisWeek = weekOf(today);
  const lastWeek = addDays(thisWeek, -7);
  const nextWeek = addDays(thisWeek, 7);
  const draftWeek = addDays(thisWeek, 14);
  const christmasDay = firstChristmasDayAfter(draftWeek);
  const lastChristmasDay = lastChristmasDayBefore(lastWeek);
  const history = rotaHistoryBefore({ lastWeek, lastChristmasDay });
  const world = await setUpVenue(seeder, owner, addDays(history.firstWeek, -7));

  await seeder.addSpecialDayOnBankHoliday(
    world.venue,
    {
      date: lastChristmasDay,
      note: 'Closed for Christmas',
      periods: [],
      departments: [],
      repeatsEveryYear: true,
      followsBankHoliday: true,
    },
    { title: 'Christmas Day', date: lastChristmasDay },
  );
  await seedBoxingDay(seeder, world, addDays(christmasDay, 1));
  await seeder.addUnavailableDate(world.venue, staffMemberNamed(world, CHRISTMAS_HOLIDAY.name), {
    firstDate: weekOf(christmasDay),
    lastDate: addDays(weekOf(christmasDay), 6),
    note: CHRISTMAS_HOLIDAY.note,
  });

  for (const { name, weeksAhead, firstDay, lastDay, note } of UNAVAILABLE_DATES) {
    const weekStart = firstWeekNotStarted({ weekStart: addDays(thisWeek, 7 * weeksAhead), firstDay, today });
    await seeder.addUnavailableDate(world.venue, staffMemberNamed(world, name), {
      firstDate: addDays(weekStart, firstDay),
      lastDate: addDays(weekStart, lastDay),
      note,
    });
  }
  for (const { name, request } of UNAVAILABLE_EVERY_WEEK) {
    await seeder.addUnavailableEveryWeek(world.venue, staffMemberNamed(world, name), request);
  }

  for (const { weekStart, shiftsOf } of history.weeks) {
    await seedPublishedWeek({ seeder, world, weekStart, shiftsOf });
  }
  await seedLastWeek(seeder, world, lastWeek);
  await seedThisWeek(seeder, world, thisWeek);
  await seedPublishedWeek({ seeder, world, weekStart: nextWeek });
  const overAShift = addDays(nextWeek, UNAVAILABLE_OVER_A_SHIFT_NEXT_WEEK.day);
  await seeder.addUnavailableDate(world.venue, staffMemberNamed(world, UNAVAILABLE_OVER_A_SHIFT_NEXT_WEEK.name), {
    firstDate: overAShift,
    lastDate: overAShift,
    note: UNAVAILABLE_OVER_A_SHIFT_NEXT_WEEK.note,
  });
  await seedDraftWeek(seeder, world, draftWeek);
  await seedRoleMovedAwayFromBar(seeder, world, draftWeek);
  return world.venue;
}
