import { addDays } from '@rota-ready/shared';
import { expect, type Browser, type BrowserContextOptions, type Page } from '@playwright/test';
import { openPageIn } from '../journey-page';
import {
  addRole,
  addShift,
  addStaffMember,
  createVenue,
  logIn,
  setStaffMemberHours,
  signUpOwner,
  weekHeadingName,
  type Owner,
} from '../seed';

const venueName = 'The Bell';
export const timeZone = 'Europe/London';
export const phone360 = { width: 360, height: 740 };
export const longName = 'Bartholomew Featherstonehaugh-Cholmondeley';
export const SATURDAY = 5;

export const phone = { viewport: phone360, hasTouch: true, isMobile: true, reducedMotion: 'reduce' } as const;
export const computer = { viewport: { width: 1280, height: 900 } };

export async function setUpVenue(baseURL: string | undefined) {
  const owner = await signUpOwner(baseURL);
  const venueId = (await createVenue(owner, { name: venueName, timeZone })).id;
  return { owner, venueId };
}

export async function addTeam(owner: Owner, venueId: string) {
  const roleId = (await addRole(owner, { venueId, name: 'Chef' })).id;
  const add = (name: string, email: string) => addStaffMember(owner, venueId, { name, roleId, email });
  const ana = await add('Ana Ash', 'ana@example.com');
  await add('Bo Birch', 'bo@example.com');
  const long = await add(longName, 'long@example.com');
  await add('Cai Cole', 'cai@example.com');
  const cy = await add('Cy Cole', 'cy@example.com');
  for (const { id } of [ana, long]) {
    await setStaffMemberHours(owner, { venueId, staffMemberId: id, hours: { targetHours: 10, maximumHours: 20 } });
  }
  return { ana, long, cy };
}

export async function logInOn(browser: Browser, owner: Owner, device: BrowserContextOptions) {
  const context = await browser.newContext(device);
  const page = await openPageIn(context);
  await logIn(page, owner, venueName);
  await page.waitForURL(/\/rota\/\d{4}-\d{2}-\d{2}$/);
  const nextWeek = addDays(page.url().slice(-10), 7);
  return { context, page, publishedWeek: nextWeek, draftWeek: addDays(nextWeek, 7) };
}

type AddMorningShiftArguments = { venueId: string; staffMemberId: string; date: string };

export async function addMorningShift(owner: Owner, { venueId, staffMemberId, date }: AddMorningShiftArguments) {
  await addShift(owner, { id: venueId, timeZone }, { staffMemberId, date, startTime: '09:00', endTime: '13:00' });
}

type OpenWeekArguments = { venueId: string; week: string };

export async function openWeek(page: Page, { venueId, week }: OpenWeekArguments) {
  const signedIn = page.waitForResponse('**/api/me');
  await page.goto(`/venues/${venueId}/rota/${week}`);
  await signedIn;
  await expect(page.getByRole('heading', { name: weekHeadingName(week) })).toBeVisible();
}
