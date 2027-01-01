import { addDays } from '@rota-ready/shared';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { openPageIn, screenshotCloseUp } from '../journey-page';
import {
  addRole,
  addClosedSpecialDay,
  addShift,
  addStaffMember,
  addUnavailableDate,
  askForCoverAsStaffMember,
  changeShift,
  createVenue,
  deleteShift,
  giveManagerAccess,
  logIn,
  publishWeek,
  putVenueOnPlan,
  setOpeningHours,
  signUpManager,
  signUpOwner,
  staffLinkOf,
  thisWeekShownTo,
  type Owner,
} from '../seed';
import { expectFitsAtEverySize, smallAndLargerText } from './larger-text';

const rotaSizes = [
  ...smallAndLargerText,
  { width: 360, height: 740, textSize: '100%' },
  { width: 360, height: 740, textSize: '115%' },
  { width: 384, height: 824, textSize: '100%' },
  { width: 384, height: 824, textSize: '115%' },
  { width: 384, height: 824, textSize: '130%' },
];

const venueName = 'The Old Coach House';
const timeZone = 'Europe/London';
const phone = {
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
  reducedMotion: 'reduce',
} as const;
let context: BrowserContext;
let page: Page;
let owner: Owner;
let manager: Owner;
let venueId: string;
let week: string;

test.beforeAll(async ({ browser, baseURL }) => {
  owner = await signUpOwner(baseURL);
  venueId = (await createVenue(owner, { name: venueName, timeZone })).id;
  const venue = { id: venueId, timeZone };
  await setOpeningHours(owner, venueId, {
    weekdays: [1, 2, 3, 4, 5, 6, 7],
    periods: [{ opensAt: '09:00', closesAt: '23:00' }],
  });
  const chef = await addRole(owner, { venueId, name: 'Chef' });
  context = await browser.newContext(phone);
  page = await openPageIn(context);
  await logIn(page, owner, venueName);
  week = addDays(await thisWeekShownTo(page, venueId), 14);

  const ana = await addStaffMember(owner, venueId, { name: 'Ana Ash', roleId: chef.id, email: 'ana@example.com' });
  const ben = await addStaffMember(owner, venueId, { name: 'Ben Birch', roleId: chef.id, email: 'ben@example.com' });
  type ShiftForArguments = { day: number; startTime: string; endTime: string; notes?: string };
  function shiftFor(staffMemberId: string, shift: ShiftForArguments) {
    const { day, ...details } = shift;
    return addShift(owner, venue, { staffMemberId, date: addDays(week, day), ...details });
  }
  await shiftFor(ana.id, { day: 0, startTime: '09:00', endTime: '13:00' });
  await addShift(owner, venue, {
    staffMemberId: ana.id,
    date: week,
    startTime: '17:00',
    endTime: '',
    untilClose: true,
  });
  const removed = await shiftFor(ana.id, { day: 1, startTime: '10:00', endTime: '18:00' });
  const asked = await shiftFor(ben.id, {
    day: 0,
    startTime: '11:00',
    endTime: '19:00',
    notes: 'Ask about the late bus',
  });
  const moved = await shiftFor(ben.id, { day: 1, startTime: '12:00', endTime: '20:00', notes: 'Deliveries' });
  await addClosedSpecialDay(owner, { venueId, date: addDays(week, 6) });
  await publishWeek(owner, { venueId, weekStart: week });
  await deleteShift(owner, { venueId, shift: removed });
  await askForCoverAsStaffMember(owner, {
    staffLink: await staffLinkOf(owner, { venueId, staffMemberId: ben.id }),
    shiftId: asked.id,
  });
  await changeShift(owner, {
    venueId,
    shift: moved,
    changes: { endsAt: new Date(Date.parse(moved.endsAt) + 60 * 60 * 1000).toISOString() },
  });
  await addUnavailableDate(owner, { venueId, staffMemberId: ben.id, dates: { firstDate: addDays(week, 1) } });
  await addUnavailableDate(owner, { venueId, staffMemberId: ben.id, dates: { firstDate: addDays(week, 2) } });

  await putVenueOnPlan(venueId, 'pro');
  manager = await signUpManager({ baseURL, venueId });
  const [department] = (await (await owner.api.get(`/api/venues/${venueId}/departments`)).json()) as { id: string }[];
  await giveManagerAccess(manager, department?.id ?? '', 'view');
});

test.afterAll(async () => {
  await context.close();
  await owner.api.dispose();
  await manager.api.dispose();
});

test.describe.serial('when the Owner opens a Published Week with changes', () => {
  test.beforeAll(async () => {
    await openRota(page);
    await expect(page.getByRole('button', { name: 'Send Updates' })).toBeVisible();
    await expect(page.getByRole('img', { name: 'Removed Shift, 10:00–18:00' })).toBeVisible();
  });

  test('the Owner’s Rota fits', async ({ browserName }, testInfo) => {
    await screenshotCloseUp(page.getByRole('table', { name: 'Rota' }), { name: 'grid', browserName, testInfo });
    await expectFitsAtEverySize(page, { browserName, testInfo, sizes: rotaSizes });
  });
});

test.describe.serial('when a view-only Manager opens a Published Week with changes', () => {
  let managerContext: BrowserContext;
  let managerPage: Page;

  test.beforeAll(async ({ browser }) => {
    managerContext = await browser.newContext(phone);
    managerPage = await openPageIn(managerContext);
    await managerPage.goto('/login');
    await managerPage.getByLabel('Email').fill(manager.email);
    await managerPage.getByLabel('Password').fill(manager.password);
    await managerPage.getByRole('button', { name: 'Log in' }).click();
    await expect(managerPage.getByRole('heading', { level: 1 })).toHaveText(venueName, { timeout: 15_000 });
    await openRota(managerPage);
    await expect(managerPage.getByRole('button', { name: /^View Ana Ash's Shift on .*, 09:00/ })).toBeVisible();
  });

  test.afterAll(async () => {
    await managerContext.close();
  });

  test('a view-only Manager’s Rota fits', async ({ browserName }, testInfo) => {
    await screenshotCloseUp(managerPage.getByRole('table', { name: 'Rota' }), { name: 'grid', browserName, testInfo });
    await expectFitsAtEverySize(managerPage, { browserName, testInfo, sizes: rotaSizes });
  });
});

function openRota(viewer: Page) {
  return viewer.goto(`/venues/${venueId}/rota/${week}`);
}
