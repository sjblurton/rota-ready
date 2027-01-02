import { addDays } from '@rota-ready/shared';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { openJourneyPage, phoneOptions, screenshotStep } from '../journey-page';
import {
  addRole,
  addShift,
  addStaffMember,
  changeShift,
  createVenue,
  logIn,
  publishWeek,
  signUpOwner,
  thisWeekShownTo,
  type Owner,
} from '../seed';
import {
  addShiftOf,
  closeDaySheet,
  holdWhenArmed,
  openDay,
  setUpDaySheet,
  THURSDAY,
  timeZone,
  venueName,
  type DaySheet,
} from './setup';

let daySheet: DaySheet;

test.beforeAll(async ({ browser, baseURL }) => {
  daySheet = await setUpDaySheet(browser, baseURL);
});

test.afterAll(async () => {
  await closeDaySheet(daySheet);
});

test.describe.serial('when someone else changes the Shift before the Owner saves', () => {
  const slowSave = holdWhenArmed(({ method, pathname }) => method === 'PATCH' && pathname.includes('/shifts/'));
  let edit: Locator;

  test.beforeAll(async () => {
    const { owner, venueId, page, week } = daySheet;
    const shift = await addShiftOf(daySheet, {
      name: 'Leo Grant',
      date: addDays(week, THURSDAY),
      start: '12:00',
      end: '16:00',
    });
    const sheet = await openDay(daySheet.page, {
      venueId: daySheet.venueId,
      week: week,
      date: addDays(week, THURSDAY),
      column: THURSDAY,
    });
    edit = page.getByRole('dialog', { name: 'Edit Shift' });
    await sheet.getByRole('button', { name: /^Edit Leo Grant/ }).click();
    await edit.getByLabel('Notes (optional)').fill('Mine');
    await changeShift(owner, { venueId, shift, changes: { notes: 'Theirs' } });
    await page.route(() => true, slowSave.route);
    slowSave.arm();
  });

  test.afterAll(async () => {
    await daySheet.page.unrouteAll({ behavior: 'ignoreErrors' });
  });

  test('Save changes leaves Edit Shift open until the answer', async () => {
    await edit.getByRole('button', { name: 'Save changes' }).click();
    await expect(edit).toHaveAttribute('data-state', 'open');
  });

  test('Escape does not close it', async () => {
    await daySheet.page.keyboard.press('Escape');
    await expect(edit).toHaveAttribute('data-state', 'open');
  });

  test('the refusal says they saved it while the Owner had it open', async () => {
    slowSave.release();
    await expect(daySheet.page.getByRole('alertdialog')).toContainText('They saved it while you had it open.');
  });

  test('the refusal says this is what is different now', async () => {
    await expect(daySheet.page.getByRole('alertdialog')).toContainText('This is what is different now.');
  });

  test('the refusal says the change was not saved', async () => {
    await expect(daySheet.page.getByRole('alertdialog')).toContainText("Your change wasn't saved.");
  });

  test('OK leaves the note in Edit Shift', async () => {
    await daySheet.page.getByRole('alertdialog').getByRole('button', { name: 'OK' }).click();
    await expect(edit.getByLabel('Notes (optional)')).toHaveValue('Mine');
  });
});

test.describe.serial('when the open Shift leaves the day while its save waits', () => {
  let page: Page;
  let owner: Owner;
  let slowSave: ReturnType<typeof holdWhenArmed>;

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venueId = (await createVenue(owner, { name: venueName, timeZone })).id;
    const roleId = (await addRole(owner, { venueId, name: 'Floor' })).id;
    const kit = await addStaffMember(owner, venueId, { name: 'Kit Morgan', roleId });
    const leo = await addStaffMember(owner, venueId, { name: 'Leo Grant', roleId });
    page = await openJourneyPage(browser, phoneOptions(browser));
    await logIn(page, owner, venueName);
    const week = addDays(await thisWeekShownTo(page, venueId), 14);
    const thursday = addDays(week, 3);
    const friday = addDays(week, 4);
    const venueRef = { id: venueId, timeZone };
    const times = { date: thursday, startTime: '12:00', endTime: '16:00' };
    const shift = await addShift(owner, venueRef, { staffMemberId: kit.id, ...times });
    await publishWeek(owner, { venueId, weekStart: week });
    await page.goto(`/venues/${venueId}/rota/${week}`);
    await page.getByRole('table', { name: 'Rota' }).getByRole('columnheader').nth(3).getByRole('button').click();
    await page.getByRole('button', { name: /^Edit Kit Morgan/ }).click();
    await page.getByRole('dialog', { name: 'Edit Shift' }).getByLabel('Notes (optional)').fill('Mine');
    await changeShift(owner, {
      venueId,
      shift,
      changes: { startsAt: `${friday}T12:00:00.000Z`, endsAt: `${friday}T16:00:00.000Z` },
    });
    await addShift(owner, venueRef, { staffMemberId: leo.id, ...times });
    slowSave = holdWhenArmed(({ method, pathname }) => method === 'PATCH' && pathname.includes('/shifts/'));
    await page.route(() => true, slowSave.route);
    slowSave.arm();
    await page.getByRole('button', { name: 'Save changes' }).click();
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo });
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test('a refresh brings in what changed while the save waits', async () => {
    await page.clock.fastForward(31_000);
    await page.evaluate(() => dispatchEvent(new Event('visibilitychange')));
    await expect(page.locator('[aria-label^="Edit Leo Grant"]').first()).toBeAttached();
  });

  test('Edit Shift stays open with what was typed', async () => {
    await expect(page.getByRole('dialog', { name: 'Edit Shift' }).getByLabel('Notes (optional)')).toHaveValue('Mine');
  });

  test('the refusal says the change was not saved', async () => {
    slowSave.release();
    await expect(page.getByRole('alertdialog')).toContainText("Your change wasn't saved.");
  });

  test('OK leaves the note in Edit Shift', async () => {
    await page.getByRole('alertdialog').getByRole('button', { name: 'OK' }).click();
    await expect(page.getByRole('dialog', { name: 'Edit Shift' }).getByLabel('Notes (optional)')).toHaveValue('Mine');
  });

  test('saving again closes Edit Shift', async () => {
    await page.getByRole('button', { name: 'Save changes' }).click();
    await expect(page.locator('[role="dialog"]')).toHaveCount(1);
  });

  test('the day sheet shows who is on Thursday now', async () => {
    await expect(page.getByRole('dialog').getByRole('button', { name: /^Edit Leo Grant/ })).toHaveCount(1);
  });

  test('the moved Shift is gone from Thursday', async () => {
    await expect(page.getByRole('dialog').getByRole('button', { name: /^Edit Kit Morgan/ })).toHaveCount(0);
  });
});
