import { addDays, formatLocalDate, type Shift } from '@rota-ready/shared';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { fastForwardOnceApiIsIdle, openJourneyPage, phoneOptions, screenshotStep } from './journey-page';
import {
  addRole,
  addRotaRow,
  addShift,
  addStaffMember,
  askForCoverAsStaffMember,
  changeShift,
  createVenue,
  logIn,
  publishWeek,
  setStaffMemberHours,
  signUpOwner,
  staffLinkOf,
  takeBackCoverAsStaffMember,
  thisWeekShownTo,
  type Owner,
} from './seed';

const venueName = 'The Red Lion';
const timeZone = 'Europe/London';
const REFRESH_DUE_MS = 31_000;

let page: Page;
let owner: Owner;
let venueId: string;
let floorRoleId: string;
let thisWeek: string;

test.beforeAll(async ({ browser, baseURL }) => {
  owner = await signUpOwner(baseURL);
  venueId = (await createVenue(owner, { name: venueName, timeZone })).id;
  floorRoleId = (await addRole(owner, { venueId, name: 'Floor' })).id;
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

test.describe.serial('when someone else changes the hours of the Staff Member whose Shift is open', () => {
  let weekStart: string;
  let tuesdays: Shift;
  let top: number;

  test.beforeAll(async () => {
    weekStart = weeksAfterThisWeek(1);
    const kimId = await addStaff('Kim Lee');
    await setStaffMemberHours(owner, { venueId, staffMemberId: kimId, hours: { targetHours: null, maximumHours: 6 } });
    await addFourHours({ staffMemberId: kimId, date: weekStart });
    tuesdays = await addFourHours({ staffMemberId: kimId, date: addDays(weekStart, 1) });
    await openShift(page, { name: 'Kim Lee', date: weekStart });
    await expect(editDialog(page).getByText('Maximum Hours').first()).toBeAttached();
    await notesOf(editDialog(page)).fill('Mine');
    await notesOf(editDialog(page)).press('ArrowLeft');
    top = await topOfNotes(editDialog(page));
  });

  test('the warning going leaves Notes where it was', async () => {
    const endsAt = hoursAfter(tuesdays.startsAt, 1);
    tuesdays = await changeShift(owner, { venueId, shift: tuesdays, changes: { endsAt } });
    await letARefreshFallDue(page);
    await expect(editDialog(page).getByText('Maximum Hours')).toHaveCount(0);
    expect(await topOfNotes(editDialog(page))).toBe(top);
  });

  test('the warning coming back leaves Notes where it was', async () => {
    const endsAt = hoursAfter(tuesdays.startsAt, 4);
    await changeShift(owner, { venueId, shift: tuesdays, changes: { endsAt } });
    await letARefreshFallDue(page);
    await expect(editDialog(page).getByText('Maximum Hours').first()).toBeAttached();
    expect(await topOfNotes(editDialog(page))).toBe(top);
  });

  test('Notes keeps what was typed', async () => {
    await expect(notesOf(editDialog(page))).toHaveValue('Mine');
  });

  test('the cursor stays in Notes where it was', async () => {
    await expect(notesOf(editDialog(page))).toBeFocused();
    await expect(notesOf(editDialog(page))).toHaveJSProperty('selectionStart', 3);
  });
});

test.describe.serial('when the Staff Member asks for cover on the open Shift', () => {
  let weekStart: string;
  let top: number;

  test.beforeAll(async () => {
    weekStart = weeksAfterThisWeek(2);
    const samId = await addStaff('Sam Jones');
    const shift = await addFourHours({ staffMemberId: samId, date: weekStart });
    await publishWeek(owner, { venueId, weekStart });
    const staffLink = await staffLinkOf(owner, { venueId, staffMemberId: samId });
    await openShift(page, { name: 'Sam Jones', date: weekStart });
    await notesOf(editDialog(page)).fill('Mine');
    top = await topOfNotes(editDialog(page));
    await askForCoverAsStaffMember(owner, { staffLink, shiftId: shift.id });
    await addFourHours({ staffMemberId: samId, date: addDays(weekStart, 1) });
    await letARefreshFallDue(page);
  });

  test('the refresh has landed behind the box', async () => {
    await expect(page.locator(`[aria-label^="Edit Sam Jones's Shift"]`)).toHaveCount(2);
  });

  test('Notes stays where it was', async () => {
    expect(await topOfNotes(editDialog(page))).toBe(top);
  });
});

test.describe.serial('when the cover request on the open Shift is taken back', () => {
  let top: number;

  test.beforeAll(async () => {
    const weekStart = weeksAfterThisWeek(5);
    const ritaId = await addStaff('Rita Moss');
    const shift = await addFourHours({ staffMemberId: ritaId, date: weekStart });
    await publishWeek(owner, { venueId, weekStart });
    const staffLink = await staffLinkOf(owner, { venueId, staffMemberId: ritaId });
    await askForCoverAsStaffMember(owner, { staffLink, shiftId: shift.id });
    await openShift(page, { name: 'Rita Moss', date: weekStart });
    await expect(editDialog(page)).toContainText('Needs cover');
    await notesOf(editDialog(page)).fill('Mine');
    top = await topOfNotes(editDialog(page));
    await takeBackCoverAsStaffMember(owner, { staffLink, shiftId: shift.id });
    await letARefreshFallDue(page);
    await expect(editDialog(page)).not.toContainText('Needs cover');
  });

  test('Notes stays where it was', async () => {
    expect(await topOfNotes(editDialog(page))).toBe(top);
  });
});

test.describe.serial('when someone else makes the open Shift longer on a phone', () => {
  let phone: Page;
  let top: number;

  test.beforeAll(async ({ browser }) => {
    const weekStart = weeksAfterThisWeek(3);
    const joId = await addStaff('Jo Patel');
    const shift = await addFourHours({ staffMemberId: joId, date: weekStart });
    await publishWeek(owner, { venueId, weekStart });
    phone = await openJourneyPage(browser, phoneOptions(browser));
    await logIn(phone, owner, venueName);
    await openShift(phone, { name: 'Jo Patel', date: weekStart });
    await notesOf(editDialog(phone)).fill('Mine');
    top = await topOfNotes(editDialog(phone));
    const endsAt = hoursAfter(shift.endsAt, 2);
    await changeShift(owner, { venueId, shift, changes: { endsAt } });
    await addFourHours({ staffMemberId: joId, date: weekStart, startTime: '20:00', endTime: '22:00' });
    await letARefreshFallDue(phone);
    await expect(phone.locator('[aria-label*="20:00–22:00"]')).toHaveCount(1);
  });

  test.afterAll(async () => {
    await phone.close();
  });

  test('the line under the title keeps the times it opened with', async () => {
    await expect(editDialog(phone)).toContainText('12:00–16:00');
  });

  test('Notes stays where it was', async () => {
    expect(await topOfNotes(editDialog(phone))).toBe(top);
  });
});

test.describe.serial('when the recent times change while a Shift is being added', () => {
  let weekStart: string;
  let top: number;

  test.beforeAll(async () => {
    weekStart = weeksAfterThisWeek(4);
    const alexId = await addStaff('Alex Reid');
    const beaId = await addStaff('Bea Fox');
    await addFourHours({ staffMemberId: beaId, date: weekStart });
    await addRotaRow(owner, venueId, { weekStart, staffMemberId: alexId });
    await page.goto(`/venues/${venueId}/rota/${weekStart}`);
    await page.getByRole('button', { name: `Add Shift for Alex Reid, ${formatLocalDate(weekStart)}` }).click();
    await expect(addDialog(page).getByRole('group', { name: 'Usual times' })).toBeVisible();
    await notesOf(addDialog(page)).fill('Mine');
    top = await topOfNotes(addDialog(page));
    await addFourHours({ staffMemberId: alexId, date: addDays(weekStart, 1) });
    await letARefreshFallDue(page);
    await expect(page.locator(`[aria-label^="Edit Alex Reid's Shift"]`)).toHaveCount(1);
  });

  test('Notes stays where it was', async () => {
    expect(await topOfNotes(addDialog(page))).toBe(top);
  });
});

function weeksAfterThisWeek(weeks: number) {
  return addDays(thisWeek, weeks * 7);
}

function hoursAfter(time: string, hours: number) {
  return new Date(Date.parse(time) + hours * 60 * 60 * 1000).toISOString();
}

function addStaff(name: string) {
  return addStaffMember(owner, venueId, { name, roleId: floorRoleId }).then(({ id }) => id);
}

type AddFourHoursArguments = { staffMemberId: string; date: string; startTime?: string; endTime?: string };

function addFourHours({ staffMemberId, date, startTime = '12:00', endTime = '16:00' }: AddFourHoursArguments) {
  return addShift(owner, { id: venueId, timeZone }, { staffMemberId, date, startTime, endTime });
}

type OpenShiftArguments = { name: string; date: string };

async function openShift(shown: Page, { name, date }: OpenShiftArguments) {
  await shown.goto(`/venues/${venueId}/rota/${date}`);
  await shown.getByRole('button', { name: `Edit ${name}'s Shift on ${formatLocalDate(date)}, 12:00–16:00` }).click();
}

function editDialog(shown: Page) {
  return shown.getByRole('dialog', { name: 'Edit Shift' });
}

function addDialog(shown: Page) {
  return shown.getByRole('dialog', { name: 'Add a Shift' });
}

function notesOf(dialog: Locator) {
  return dialog.getByLabel('Notes (optional)');
}

async function topOfNotes(dialog: Locator) {
  const box = await notesOf(dialog).boundingBox();
  return box?.y ?? 0;
}

async function letARefreshFallDue(shown: Page) {
  await fastForwardOnceApiIsIdle(shown, REFRESH_DUE_MS);
  await shown.evaluate(() => dispatchEvent(new Event('visibilitychange')));
  await fastForwardOnceApiIsIdle(shown, 0);
}
