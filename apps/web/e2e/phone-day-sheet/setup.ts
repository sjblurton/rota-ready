import { addDays, formatLocalDate } from '@rota-ready/shared';
import { expect, type Browser, type Page, type Route } from '@playwright/test';
import { openPageIn, waitForAnimations } from '../journey-page';
import {
  addRole,
  addRotaRow,
  addShift,
  addStaffMember,
  addUnavailableDate,
  addUnavailableEveryWeek,
  createVenue,
  logIn,
  setStaffMemberHours,
  signUpOwner,
  thisWeekShownTo,
  type Owner,
} from '../seed';

export const venueName = 'The Red Lion';
export const timeZone = 'Europe/London';
export const phone = { width: 390, height: 844 };
export const computer = { width: 1280, height: 900 };

export const MONDAY = 0;
export const TUESDAY = 1;
export const WEDNESDAY = 2;
export const THURSDAY = 3;
export const FRIDAY = 4;
export const SATURDAY = 5;
export const SUNDAY = 6;

const team = [
  { name: 'Priya Shah', role: 'Head Chef', targetHours: 40, maximumHours: 48 },
  { name: 'Dan Price', role: 'Chef', targetHours: 15, maximumHours: 20 },
  { name: 'Ellie Ward', role: 'Chef', targetHours: 20, maximumHours: 30 },
  { name: 'Leo Grant', role: 'Chef', targetHours: 24, maximumHours: 30 },
  { name: 'Marek Nowak', role: 'Chef', targetHours: 6, maximumHours: 8 },
  { name: 'Tom Okafor', role: 'Chef', targetHours: 35, maximumHours: 45 },
  { name: 'Kit Morgan', role: 'Chef', targetHours: 12, maximumHours: 15 },
];

export type DaySheet = Awaited<ReturnType<typeof setUpDaySheet>>;

export async function setUpDaySheet(browser: Browser, baseURL: string | undefined) {
  const owner = await signUpOwner(baseURL);
  const venueId = (await createVenue(owner, { name: venueName, timeZone })).id;
  const roles = new Map<string, string>();
  for (const name of ['Head Chef', 'Chef']) {
    roles.set(name, (await addRole(owner, { venueId, name })).id);
  }
  const people = new Map<string, string>();
  for (const { name, role, targetHours, maximumHours } of team) {
    const { id } = await addStaffMember(owner, venueId, { name, roleId: roles.get(role) ?? '' });
    await setStaffMemberHours(owner, { venueId, staffMemberId: id, hours: { targetHours, maximumHours } });
    people.set(name, id);
  }
  const idOf = (name: string) => people.get(name) ?? '';
  const context = await browser.newContext({
    viewport: phone,
    hasTouch: true,
    isMobile: true,
    reducedMotion: 'reduce',
  });
  const page = await openPageIn(context);
  await logIn(page, owner, venueName);
  const week = addDays(await thisWeekShownTo(page, venueId), 14);
  await seedFirstWeek({ owner, venueId, week, idOf });
  return { owner, venueId, context, page, week, idOf };
}

type Team = { owner: Owner; venueId: string; idOf: (name: string) => string };

type SeedFirstWeekArguments = Team & { week: string };

async function seedFirstWeek({ owner, venueId, week, idOf }: SeedFirstWeekArguments) {
  for (const [name, day, start, end] of [
    ['Priya Shah', TUESDAY, '11:00', '19:00'],
    ['Dan Price', TUESDAY, '11:00', '16:00'],
    ['Ellie Ward', MONDAY, '08:00', '16:00'],
    ['Marek Nowak', MONDAY, '08:00', '16:00'],
    ['Tom Okafor', WEDNESDAY, '14:00', '20:00'],
    ['Kit Morgan', WEDNESDAY, '14:00', '20:00'],
  ] as const) {
    await addShiftOf({ owner, venueId, idOf }, { name, date: addDays(week, day), start, end });
  }
  await addRotaRow(owner, venueId, { departmentName: 'Main', weekStart: week, staffMemberId: idOf('Leo Grant') });
  await addUnavailableEveryWeek(owner, {
    venueId,
    staffMemberId: idOf('Tom Okafor'),
    entry: { days: 'tuesday', time: 'before', endsAt: '12:00' },
  });
  await addUnavailableEveryWeek(owner, {
    venueId,
    staffMemberId: idOf('Priya Shah'),
    entry: { days: 'tuesday', time: 'after', startsAt: '22:00' },
  });
  await addUnavailableDate(owner, {
    venueId,
    staffMemberId: idOf('Kit Morgan'),
    dates: { firstDate: addDays(week, TUESDAY), note: 'Holiday' },
  });
}

type AddShiftOfArguments = { name: string; date: string; start: string; end: string };

export async function addShiftOf({ owner, venueId, idOf }: Team, { name, date, start, end }: AddShiftOfArguments) {
  return addShift(
    owner,
    { id: venueId, timeZone },
    { staffMemberId: idOf(name), date, startTime: start, endTime: end },
  );
}

export async function closeDaySheet({ context, owner }: DaySheet) {
  await context.close();
  await owner.api.dispose();
}

type OpenDayArguments = { venueId: string; week: string; date: string; column: number };

export async function openDay(page: Page, { venueId, week, date, column }: OpenDayArguments) {
  await page.goto(`/venues/${venueId}/rota/${week}`);
  await page.getByRole('table', { name: 'Rota' }).getByRole('columnheader').nth(column).getByRole('button').click();
  const sheet = page.getByRole('dialog', { name: formatLocalDate(date) });
  await expect(sheet).toBeVisible();
  await waitForAnimations(sheet);
  return sheet;
}

type RequestLine = { method: string; pathname: string };

export function holdWhenArmed(isHeld: (request: RequestLine) => boolean) {
  const held = Promise.withResolvers<undefined>();
  let isArmed = false;
  return {
    arm: () => {
      isArmed = true;
    },
    release: () => held.resolve(undefined),
    route: async (route: Route) => {
      if (isArmed && isHeld({ method: route.request().method(), pathname: new URL(route.request().url()).pathname })) {
        await held.promise;
      }
      await route.continue();
    },
  };
}
