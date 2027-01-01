import { expect, test, type Page } from '@playwright/test';
import { addDays, formatLocalDate } from '@rota-ready/shared';
import { fastForwardOnceApiIsIdle, openJourneyPage, phoneOptions, screenshotStep } from './journey-page';
import {
  addRole,
  addShift,
  addStaffMember,
  changeShift,
  createVenue,
  logIn,
  signUpOwner,
  thisWeekShownTo,
  type Owner,
} from './seed';

const venueName = 'The Red Lion';
const timeZone = 'Europe/London';
const REFRESH_DUE_MS = 31_000;
const HEALTH_CHECK_DUE_MS = 5000;

let page: Page;
let owner: Owner;
let venueId: string;
let samId: string;
let joId: string;
let thisWeek: string;

test.beforeAll(async ({ browser, baseURL }) => {
  owner = await signUpOwner(baseURL);
  venueId = (await createVenue(owner, { name: venueName, timeZone })).id;
  const roleId = (await addRole(owner, { venueId, name: 'Floor' })).id;
  samId = (await addStaffMember(owner, venueId, { name: 'Sam Jones', roleId })).id;
  joId = (await addStaffMember(owner, venueId, { name: 'Jo Patel', roleId })).id;
  page = await openJourneyPage(browser);
  await logIn(page, owner, venueName);
  thisWeek = await thisWeekShownTo(page, venueId);
});

test.afterEach(async ({ browserName }, testInfo) => {
  await screenshotStep(page, { browserName, testInfo });
});

test.afterAll(async () => {
  await page.close();
  await owner.api.dispose();
});

test.describe.serial('when the signal drops and returns before someone else moves the open Shift', () => {
  let tuesday: string;

  test.beforeAll(async () => {
    const weekStart = addDays(thisWeek, 14);
    const shift = await addFourHours({ staffMemberId: samId, date: weekStart });
    await typeANoteOnSamsShift(page, weekStart);
    await dropAndRestoreTheSignal(page);
    tuesday = await moveToJoAndMarkTuesday({ shift, weekStart });
  });

  test('a refresh leaves Edit Shift open with the note', async () => {
    await letARefreshFallDue(page);
    const marker = `[aria-label*="Jo Patel"][aria-label*="${formatLocalDate(tuesday)}, 12:00"]`;
    await expect(page.locator(marker)).toHaveCount(1);
    await expect(page.getByRole('dialog', { name: 'Edit Shift' }).getByLabel('Notes (optional)')).toHaveValue('Mine');
  });
});

test.describe.serial('when a Save loses the network before someone else moves the open Shift', () => {
  let tuesday: string;

  test.beforeAll(async () => {
    const weekStart = addDays(thisWeek, 21);
    const shift = await addFourHours({ staffMemberId: samId, date: weekStart });
    await typeANoteOnSamsShift(page, weekStart);
    await page.route('**/shifts/**', (route) => route.abort('connectionfailed'), { times: 1 });
    await page.getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByRole('button', { name: 'Save changes' })).toBeEnabled();
    await fastForwardOnceApiIsIdle(page, HEALTH_CHECK_DUE_MS);
    await expect(page.getByText('Back online')).toBeVisible();
    tuesday = await moveToJoAndMarkTuesday({ shift, weekStart });
  });

  test('a refresh leaves Edit Shift open with the note', async () => {
    await letARefreshFallDue(page);
    const marker = `[aria-label*="Jo Patel"][aria-label*="${formatLocalDate(tuesday)}, 12:00"]`;
    await expect(page.locator(marker)).toHaveCount(1);
    await expect(page.getByRole('dialog', { name: 'Edit Shift' }).getByLabel('Notes (optional)')).toHaveValue('Mine');
  });
});

test.describe.serial('when a phone loses signal before someone else moves the open Shift', () => {
  let tuesday: string;
  let phone: Page;

  test.beforeAll(async ({ browser }) => {
    const weekStart = addDays(thisWeek, 28);
    const shift = await addFourHours({ staffMemberId: samId, date: weekStart });
    phone = await openJourneyPage(browser, phoneOptions(browser));
    await logIn(phone, owner, venueName);
    await typeANoteOnSamsShift(phone, weekStart);
    await dropAndRestoreTheSignal(phone);
    tuesday = await moveToJoAndMarkTuesday({ shift, weekStart });
  });

  test.afterAll(async () => {
    await phone.close();
  });

  test('a refresh leaves Edit Shift open with the note', async () => {
    await letARefreshFallDue(phone);
    const marker = `[aria-label*="Jo Patel"][aria-label*="${formatLocalDate(tuesday)}, 12:00"]`;
    await expect(phone.locator(marker)).toHaveCount(1);
    await expect(phone.getByRole('dialog', { name: 'Edit Shift' }).getByLabel('Notes (optional)')).toHaveValue('Mine');
  });
});

type AddFourHoursArguments = { staffMemberId: string; date: string };

function addFourHours({ staffMemberId, date }: AddFourHoursArguments) {
  return addShift(owner, { id: venueId, timeZone }, { staffMemberId, date, startTime: '12:00', endTime: '16:00' });
}

async function typeANoteOnSamsShift(shown: Page, weekStart: string) {
  await shown.goto(`/venues/${venueId}/rota/${weekStart}`);
  await shown
    .getByRole('button', { name: `Edit Sam Jones's Shift on ${formatLocalDate(weekStart)}, 12:00–16:00` })
    .click();
  await shown.getByRole('dialog', { name: 'Edit Shift' }).getByLabel('Notes (optional)').fill('Mine');
}

async function dropAndRestoreTheSignal(shown: Page) {
  await shown.context().setOffline(true);
  await expect(shown.getByText('offline', { exact: false }).first()).toBeAttached();
  await shown.context().setOffline(false);
  await expect(shown.getByText('Back online')).toBeVisible();
}

type MoveToJoAndMarkTuesdayArguments = { shift: Awaited<ReturnType<typeof addShift>>; weekStart: string };

async function moveToJoAndMarkTuesday({ shift, weekStart }: MoveToJoAndMarkTuesdayArguments) {
  await changeShift(owner, { venueId, shift, changes: { staffMemberId: joId } });
  const tuesday = addDays(weekStart, 1);
  await addFourHours({ staffMemberId: joId, date: tuesday });
  return tuesday;
}

async function letARefreshFallDue(shown: Page) {
  await fastForwardOnceApiIsIdle(shown, REFRESH_DUE_MS);
  await shown.evaluate(() => dispatchEvent(new Event('visibilitychange')));
}
