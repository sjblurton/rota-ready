import { addDays, plan as venuePlan, shiftEndsAt, zonedTimeToUtc } from '@rota-ready/shared';
import { seedRedLion } from '#src/ready-made-venue/red-lion.js';
import { createSeeder, type SeedOwner } from '#src/ready-made-venue/seeder.js';
import type { Db } from '#src/lib/db.js';
import { saveBankHolidayCopy } from '#src/modules/bank-holidays/bank-holiday-data.js';
import type { BigDay } from './figures.js';

const TIME_ZONE = 'Europe/London';
const DEPARTMENT_NAME = 'Kitchen';

export const FAIRNESS_OWNER: SeedOwner = {
  id: '00000000-0000-4000-8000-000000001257',
  email: 'fairness@example.com',
};

export const FAIRNESS_WEEKS = {
  ordinary: { title: 'Ordinary Week', weekStart: '2027-03-08' },
  'bank-holiday': { title: 'Bank Holiday Week', weekStart: '2027-03-22' },
} as const;

export type FairnessWeek = keyof typeof FAIRNESS_WEEKS;

const BANK_HOLIDAYS: BigDay[] = [
  { date: '2026-12-25', title: 'Christmas Day' },
  { date: '2026-12-28', title: 'Boxing Day (substitute day)' },
  { date: '2027-01-01', title: "New Year's Day" },
  { date: '2027-03-26', title: 'Good Friday' },
  { date: '2027-03-29', title: 'Easter Monday' },
];

export const BIG_DAYS: BigDay[] = [
  ...BANK_HOLIDAYS,
  { date: '2026-12-24', title: 'Christmas Eve' },
  { date: '2026-12-31', title: "New Year's Eve" },
];

const ONLY_TOM_WORKED = '2027-01-01';
const WEEKS_FROM_SEED_TO_DRAFT = 11;
const WEEKS_FROM_SEED_TO_ITS_DRAFT_WEEK = 2;
const MON_TO_SUN = { tue: 1, wed: 2, thu: 3, fri: 4, sat: 5, sun: 6 } as const;

type Day = keyof typeof MON_TO_SUN;
type Shifts = { days: Day[]; start: string; end: string; role?: string };
type Week = Record<string, Shifts[]>;

const priya = (days: Day[]): Shifts[] => [{ days, start: '11:00', end: '19:00' }];
const chef = (days: Day[], start = '14:00', end = 'close'): Shifts => ({ days, start, end });
const porter = (days: Day[]): Shifts => ({ days, start: '17:00', end: 'close', role: 'Kitchen Porter' });

const PRIYA_WORKS_SATURDAY: Week = {
  'Priya Shah': priya(['tue', 'wed', 'thu', 'fri', 'sat']),
  'Tom Okafor': [chef(['wed', 'thu', 'fri', 'sat', 'sun'])],
  'Ellie Ward': [chef(['tue']), chef(['fri'], '11:00', '17:00')],
  'Marek Nowak': [porter(['tue', 'wed', 'thu', 'fri', 'sat'])],
  'Dan Price': [porter(['sat'])],
  'Kit Morgan': [porter(['fri'])],
};

const PRIYA_HAS_SATURDAY_OFF: Week = {
  'Priya Shah': priya(['tue', 'wed', 'thu', 'fri', 'sun']),
  'Tom Okafor': [
    chef(['wed', 'thu', 'fri', 'sun']),
    { days: ['sat'], start: '12:00', end: '19:00', role: 'Head Chef' },
  ],
  'Ellie Ward': [chef(['tue', 'sat'])],
  'Marek Nowak': [porter(['tue', 'wed', 'thu', 'fri'])],
  'Dan Price': [porter(['sat'])],
  'Kit Morgan': [porter(['sat'])],
};

const MAREK_IS_AWAY: Week = {
  ...PRIYA_WORKS_SATURDAY,
  'Ellie Ward': [chef(['tue'])],
  'Marek Nowak': [],
  'Kit Morgan': [porter(['wed', 'fri', 'sat'])],
};

const THE_HEAVY_LAST_WEEK: Week = {
  ...PRIYA_WORKS_SATURDAY,
  'Priya Shah': priya(['tue', 'wed', 'thu', 'fri', 'sat', 'sun']),
  'Tom Okafor': [chef(['wed', 'thu', 'fri', 'sat', 'sun'], '13:00', '22:00')],
  'Ellie Ward': [chef(['tue'])],
};

const HISTORY: Week[] = [
  PRIYA_WORKS_SATURDAY,
  PRIYA_HAS_SATURDAY_OFF,
  PRIYA_WORKS_SATURDAY,
  PRIYA_HAS_SATURDAY_OFF,
  PRIYA_WORKS_SATURDAY,
  PRIYA_HAS_SATURDAY_OFF,
  MAREK_IS_AWAY,
  THE_HEAVY_LAST_WEEK,
];

export const HISTORY_WEEKS = HISTORY.length;

const at = (date: string, time: string) => zonedTimeToUtc({ localDate: date, time, timeZone: TIME_ZONE });

export function todayBefore(weekStart: string) {
  return at(addDays(weekStart, -1), '23:00');
}

function named<Item extends { name: string }>(items: Item[], name: string) {
  const item = items.find((each) => each.name === name);
  if (!item) {
    throw new Error(`The seeded Venue has no ${name}`);
  }
  return item;
}

type BuildFairnessVenueArguments = { db: Db; staffLinkKey: Buffer; weekStart: string };

export async function buildFairnessVenue({ db, staffLinkKey, weekStart }: BuildFairnessVenueArguments) {
  const seeder = createSeeder({ db, staffLinkKey });
  const seedToday = addDays(weekStart, -7 * WEEKS_FROM_SEED_TO_DRAFT);
  const seeded = await seedRedLion(seeder, { owner: FAIRNESS_OWNER, today: seedToday });
  const venue = await seeder.putOnPlan(seeded, venuePlan.preview);
  const departments = await db.department.findMany({ where: { venueId: venue.id } });
  const staff = await db.staffMember.findMany({ where: { venueId: venue.id } });
  const roles = await db.role.findMany({ where: { venueId: venue.id } });
  const seededDraftWeek = addDays(seedToday, 7 * WEEKS_FROM_SEED_TO_ITS_DRAFT_WEEK);
  seeder.setClock(at(addDays(seededDraftWeek, -4), '18:00'));
  for (const department of departments) {
    await seeder.publish(venue, department, seededDraftWeek);
  }

  const kitchen = named(departments, DEPARTMENT_NAME);
  const tom = named(staff, 'Tom Okafor');
  await db.shift.deleteMany({
    where: {
      venueId: venue.id,
      staffMemberId: { not: tom.id },
      startsAt: { gte: at(ONLY_TOM_WORKED, '00:00'), lt: at(addDays(ONLY_TOM_WORKED, 1), '00:00') },
    },
  });
  for (const [index, week] of HISTORY.entries()) {
    const monday = addDays(weekStart, -7 * (HISTORY.length - index));
    seeder.setClock(at(addDays(monday, -5), '10:00'));
    for (const [name, groups] of Object.entries(week)) {
      for (const { days, start, end, role } of groups) {
        for (const day of days) {
          const date = addDays(monday, MON_TO_SUN[day]);
          await seeder.addShift(venue, monday, {
            staffMemberId: named(staff, name).id,
            startsAt: at(date, start).toISOString(),
            roleId: role ? named(roles, role).id : null,
            notes: null,
            ...(end === 'close'
              ? { untilClose: true }
              : {
                  untilClose: false,
                  endsAt: shiftEndsAt({
                    localDate: date,
                    startTime: start,
                    endTime: end,
                    timeZone: TIME_ZONE,
                  }).toISOString(),
                }),
          });
        }
      }
    }
    seeder.setClock(at(addDays(monday, -4), '18:00'));
    await seeder.publish(venue, kitchen, monday);
  }

  const awayWeek = addDays(weekStart, -7 * (HISTORY.length - HISTORY.indexOf(MAREK_IS_AWAY)));
  seeder.setClock(todayBefore(weekStart));
  await seeder.addUnavailableDate(venue, named(staff, 'Marek Nowak'), {
    firstDate: awayWeek,
    lastDate: addDays(awayWeek, 6),
    note: 'Holiday',
  });
  for (const days of ['monday_to_friday', 'sunday'] as const) {
    await seeder.addUnavailableEveryWeek(venue, named(staff, 'Dan Price'), {
      days,
      time: 'all_day',
      startsAt: null,
      endsAt: null,
    });
  }
  await saveBankHolidayCopy(
    db,
    { england_and_wales: BANK_HOLIDAYS, scotland: BANK_HOLIDAYS, northern_ireland: BANK_HOLIDAYS },
    new Date('2100-01-01T00:00:00Z'),
  );
  return { venueId: venue.id, departmentId: kitchen.id };
}
