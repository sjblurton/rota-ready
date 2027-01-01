import { expect, test, type Page } from '@playwright/test';
import { addDays, formatLocalDate } from '@rota-ready/shared';
import { STUB_DRAFT_SHIFT, STUB_HOLD_AFTER_ONE_SHIFT } from './anthropic-stub';
import { fastForwardOnceApiIsIdle, openJourneyPage, pickTime, screenshotStep } from './journey-page';
import {
  addRole,
  addShift,
  addShiftNeed,
  addStaffMember,
  createVenue,
  logIn,
  putVenueOnPlan,
  signUpOwner,
  thisWeekShownTo,
  type Owner,
} from './seed';

const venueName = 'The Rose & Crown';
const timeZone = 'Europe/London';
const REFRESH_DUE_MS = 31_000;
const STALE_DUE_MS = 3000;

let page: Page;
let otherPage: Page;
let owner: Owner;
let venueId: string;
let floorRoleId: string;
let samId: string;
let joId: string;
let thisWeek: string;

test.beforeAll(async ({ browser, baseURL }) => {
  owner = await signUpOwner(baseURL);
  venueId = (await createVenue(owner, { name: venueName, timeZone })).id;
  floorRoleId = (await addRole(owner, { venueId, name: 'Floor' })).id;
  samId = (await addStaffMember(owner, venueId, { name: 'Sam Jones', roleId: floorRoleId })).id;
  joId = (await addStaffMember(owner, venueId, { name: 'Jo Patel', roleId: floorRoleId })).id;
  page = await openJourneyPage(browser);
  await logIn(page, owner, venueName);
  otherPage = await openJourneyPage(browser);
  await logIn(otherPage, owner, venueName);
  thisWeek = await thisWeekShownTo(page, venueId);
});

test.afterEach(async ({ browserName }, testInfo) => {
  await screenshotStep(page, { browserName, testInfo });
});

test.afterAll(async () => {
  await page.close();
  await otherPage.close();
  await owner.api.dispose();
});

test.describe.serial('when someone else moves a Shift the Owner is typing in', () => {
  let weekStart: string;

  test.beforeAll(async () => {
    weekStart = addDays(thisWeek, 7);
    await addSamsShift(weekStart);
    await openWeekIn(page, weekStart);
    await openWeekIn(otherPage, weekStart);
    await samsShiftIn(page, weekStart).click();
    await page.getByLabel('Notes (optional)').fill('Mine');
    await samsShiftIn(otherPage, weekStart).click();
    const theirs = otherPage.getByRole('dialog', { name: 'Edit Shift' });
    await theirs.getByLabel('Staff Member').selectOption({ label: 'Jo Patel' });
    await theirs.getByRole('button', { name: 'Save changes' }).click();
    await expect(theirs).toBeHidden();
  });

  test('a refresh leaves Edit Shift open with what was typed', async () => {
    await letARefreshFallDue(page);
    await expect(page.getByRole('dialog', { name: 'Edit Shift' }).getByLabel('Notes (optional)')).toHaveValue('Mine');
  });

  test('the Shift in the box is still the one that was opened', async () => {
    await expect(page.getByRole('dialog', { name: 'Edit Shift' })).toContainText('Sam Jones');
  });

  test('Save says someone else moved it', async () => {
    await page.getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByRole('alertdialog', { name: 'Someone else changed this Shift' })).toContainText('Jo Patel');
  });

  test('OK shows the Shift where they put it', async () => {
    await page.getByRole('alertdialog').getByRole('button', { name: 'OK' }).click();
    await expect(rowIn(page, 'Jo Patel')).toContainText('12:00–16:00');
  });
});

test.describe.serial('when both have a Shift open and the other person saves a note', () => {
  let weekStart: string;

  test.beforeAll(async () => {
    weekStart = addDays(thisWeek, 14);
    await addSamsShift(weekStart);
    await openWeekIn(page, weekStart);
    await openWeekIn(otherPage, weekStart);
    await samsShiftIn(page, weekStart).click();
    await samsShiftIn(otherPage, weekStart).click();
    const theirs = otherPage.getByRole('dialog', { name: 'Edit Shift' });
    await theirs.getByLabel('Notes (optional)').fill('Bring the float');
    await theirs.getByRole('button', { name: 'Save changes' }).click();
    await expect(theirs).toBeHidden();
  });

  test('the second person closes the Shift', async () => {
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('their Rota shows the note within 30 seconds', async () => {
    await fastForwardOnceApiIsIdle(page, REFRESH_DUE_MS);
    await expect(rowIn(page, 'Sam Jones')).toContainText('Bring the float');
  });
});

test.describe.serial('when someone else adds Shifts to a Draft the Owner is looking at', () => {
  let weekStart: string;

  test.beforeAll(async () => {
    weekStart = addDays(thisWeek, 21);
    await openWeekIn(page, weekStart);
  });

  test('the Shift shows within 30 seconds', async () => {
    await addSamsShift(weekStart);
    await fastForwardOnceApiIsIdle(page, REFRESH_DUE_MS);
    await expect(rowIn(page, 'Sam Jones')).toContainText('12:00–16:00');
  });

  test('another shows on returning to the tab', async () => {
    await addShift(owner, { id: venueId, timeZone }, shiftOn(joId, weekStart));
    await fastForwardOnceApiIsIdle(page, STALE_DUE_MS);
    await returnToTheTab(page);
    await expect(rowIn(page, 'Jo Patel')).toContainText('12:00–16:00');
  });

  test('a Shift for a new Staff Member shows with their row', async () => {
    const kim = await addStaffMember(owner, venueId, { name: 'Kim Lee', roleId: floorRoleId });
    await addShift(owner, { id: venueId, timeZone }, shiftOn(kim.id, weekStart));
    await fastForwardOnceApiIsIdle(page, REFRESH_DUE_MS);
    await expect(rowIn(page, 'Kim Lee')).toContainText('12:00–16:00');
  });
});

test.describe.serial('when someone else fills the day the Owner is adding a Shift to', () => {
  let weekStart: string;

  test.beforeAll(async () => {
    weekStart = addDays(thisWeek, 28);
    await addShift(owner, { id: venueId, timeZone }, shiftOn(joId, weekStart));
    await openWeekIn(page, weekStart);
    await page
      .getByRole('button', { name: `Add Shift for Jo Patel, ${formatLocalDate(addDays(weekStart, 1))}` })
      .click();
    await pickTime(page.getByRole('dialog', { name: 'Add a Shift' }), 'Start', '18:00');
    await addShift(owner, { id: venueId, timeZone }, shiftOn(joId, addDays(weekStart, 1)));
  });

  test('a refresh leaves the box open with the time picked', async () => {
    await letARefreshFallDue(page);
    await expect(page.getByRole('dialog', { name: 'Add a Shift' }).getByLabel('Start hour')).toHaveValue('18');
  });

  test('the Owner discards the box', async () => {
    await page.getByRole('dialog', { name: 'Add a Shift' }).getByRole('button', { name: 'Cancel' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Discard changes' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('their Shift shows within 30 seconds of closing it', async () => {
    await fastForwardOnceApiIsIdle(page, REFRESH_DUE_MS);
    await expect(rowIn(page, 'Jo Patel').getByRole('button', { name: /^Edit / })).toHaveCount(2);
  });
});

test.describe.serial('when a refresh lands while Draft with AI is running', () => {
  let weekStart: string;

  test.beforeAll(async () => {
    weekStart = addDays(thisWeek, 35);
    await putVenueOnPlan(venueId, 'preview');
    await addShiftNeed(owner, venueId, {
      roleId: floorRoleId,
      weekday: 1,
      startTime: '09:00',
      endTime: '17:00',
      headcount: 1,
    });
    await openWeekIn(page, weekStart);
    await page.getByRole('button', { name: 'Draft with AI' }).click();
    await draftPanel().getByLabel('Instructions for this Week (optional)').fill(STUB_HOLD_AFTER_ONE_SHIFT);
    await draftPanel().getByRole('button', { name: 'Draft', exact: true }).click();
    await expect(draftedTimes()).toHaveCount(1);
    await addShift(owner, { id: venueId, timeZone }, shiftOn(joId, addDays(weekStart, 5)));
    await page.clock.fastForward(REFRESH_DUE_MS);
  });

  test("the other person's Shift shows", async () => {
    await expect(rowIn(page, 'Jo Patel')).toContainText('12:00–16:00');
  });

  test('the drafted Shift shows once', async () => {
    await expect(draftedTimes()).toHaveCount(1);
  });

  test('the count is of drafted Shifts only', async () => {
    await expect(draftPanel().getByText('1 Shift added')).toBeVisible();
  });

  test('Stop still counts one', async () => {
    await draftPanel().getByRole('button', { name: 'Stop' }).click();
    await expect(draftPanel().locator('[aria-live="polite"]')).toContainText('1 Shift added');
  });
});

function draftPanel() {
  return page.getByRole('region', { name: 'Draft with AI' });
}

function draftedTimes() {
  const times = `${STUB_DRAFT_SHIFT.startTime}–${STUB_DRAFT_SHIFT.endTime}`;
  return page.getByRole('table').getByRole('button', { name: new RegExp(times) });
}

function rowIn(shown: Page, name: string) {
  return shown.getByRole('table').getByRole('row', { name: new RegExp(name) });
}

function samsShiftIn(shown: Page, day: string) {
  return shown.getByRole('button', { name: `Edit Sam Jones's Shift on ${formatLocalDate(day)}, 12:00–16:00` });
}

function shiftOn(staffMemberId: string, date: string) {
  return { staffMemberId, date, startTime: '12:00', endTime: '16:00' };
}

async function addSamsShift(weekStart: string) {
  await addShift(owner, { id: venueId, timeZone }, shiftOn(samId, weekStart));
}

async function openWeekIn(shown: Page, weekStart: string) {
  await shown.goto(`/venues/${venueId}/rota/${weekStart}`);
  await expect(shown.getByRole('button', { name: 'Publish', exact: true })).toBeVisible();
}

async function letARefreshFallDue(shown: Page) {
  await fastForwardOnceApiIsIdle(shown, REFRESH_DUE_MS);
  await returnToTheTab(shown);
  await fastForwardOnceApiIsIdle(shown, 0);
}

async function returnToTheTab(shown: Page) {
  await shown.evaluate(() => dispatchEvent(new Event('visibilitychange')));
}
