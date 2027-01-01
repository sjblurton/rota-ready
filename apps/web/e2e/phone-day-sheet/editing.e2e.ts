import { addDays, formatLocalDate } from '@rota-ready/shared';
import { expect, test, type Locator } from '@playwright/test';
import { pickTime } from '../journey-page';
import {
  addShiftOf,
  closeDaySheet,
  holdWhenArmed,
  MONDAY,
  openDay,
  SATURDAY,
  setUpDaySheet,
  TUESDAY,
  WEDNESDAY,
  type DaySheet,
} from './setup';

let daySheet: DaySheet;

test.beforeAll(async ({ browser, baseURL }) => {
  daySheet = await setUpDaySheet(browser, baseURL);
});

test.afterAll(async () => {
  await closeDaySheet(daySheet);
});

test.describe.serial('when the Owner edits a Shift from the day sheet', () => {
  let row: Locator;
  let edit: Locator;

  test.beforeAll(async () => {
    const sheet = await openDay(daySheet.page, {
      venueId: daySheet.venueId,
      week: daySheet.week,
      date: addDays(daySheet.week, TUESDAY),
      column: TUESDAY,
    });
    row = sheet
      .getByRole('list', { name: 'Working', exact: true })
      .getByRole('listitem')
      .filter({ hasText: 'Dan Price' });
    edit = daySheet.page.getByRole('dialog', { name: 'Edit Shift' });
  });

  test('Edit opens Edit Shift', async () => {
    await row.getByRole('button', { name: /^Edit Dan Price/ }).click();
    await expect(edit).toBeVisible();
  });

  test('Save changes closes Edit Shift', async () => {
    await pickTime(edit, 'Start', '11:00');
    await pickTime(edit, 'End', '17:00');
    await edit.getByRole('button', { name: 'Save changes' }).click();
    await expect(daySheet.page.locator('[role="dialog"]')).toHaveCount(1);
  });

  test('their row shows the new time', async () => {
    await expect(row).toContainText('11:00–17:00');
  });
});

test.describe.serial('when the Owner moves a Shift to another day from the day sheet', () => {
  let sheet: Locator;
  let edit: Locator;

  test.beforeAll(async () => {
    const week = addDays(daySheet.week, 7);
    await addShiftOf(daySheet, { name: 'Dan Price', date: addDays(week, TUESDAY), start: '11:00', end: '16:00' });
    sheet = await openDay(daySheet.page, {
      venueId: daySheet.venueId,
      week: week,
      date: addDays(week, TUESDAY),
      column: TUESDAY,
    });
    edit = daySheet.page.getByRole('dialog', { name: 'Edit Shift' });
    await sheet.getByRole('button', { name: /^Edit Dan Price/ }).click();
    await edit.getByLabel('Day').selectOption({ label: formatLocalDate(addDays(week, WEDNESDAY)) });
  });

  test('Save changes closes Edit Shift', async () => {
    await edit.getByRole('button', { name: 'Save changes' }).click();
    await expect(daySheet.page.locator('[role="dialog"]')).toHaveCount(1);
  });

  test('they leave Working', async () => {
    await expect(
      sheet.getByRole('list', { name: 'Working', exact: true }).getByRole('listitem').filter({ hasText: 'Dan Price' }),
    ).toHaveCount(0);
  });

  test('focus lands on the Working heading', async () => {
    await expect(sheet.getByRole('heading', { name: 'Working', exact: true })).toBeFocused();
  });

  test('the day sheet still takes a press', async () => {
    await expect.poll(() => sheet.evaluate((element) => getComputedStyle(element).pointerEvents)).not.toBe('none');
  });

  test('Next day opens the day they moved to', async () => {
    await sheet.getByRole('button', { name: /^Next day/ }).click();
    const wednesday = addDays(daySheet.week, 7 + WEDNESDAY);
    await expect(daySheet.page.getByRole('dialog', { name: formatLocalDate(wednesday) })).toBeVisible();
  });
});

test.describe.serial('when the Owner deletes a Shift with animations on', () => {
  let sheet: Locator;
  let edit: Locator;

  test.beforeAll(async () => {
    const week = addDays(daySheet.week, 14);
    await addShiftOf(daySheet, { name: 'Leo Grant', date: addDays(week, SATURDAY), start: '12:00', end: '16:00' });
    await daySheet.page.emulateMedia({ reducedMotion: 'no-preference' });
    sheet = await openDay(daySheet.page, {
      venueId: daySheet.venueId,
      week: week,
      date: addDays(week, SATURDAY),
      column: SATURDAY,
    });
    edit = daySheet.page.getByRole('dialog', { name: 'Edit Shift' });
    await sheet.getByRole('button', { name: /^Edit Leo Grant/ }).click();
  });

  test.afterAll(async () => {
    await daySheet.page.emulateMedia({ reducedMotion: 'reduce' });
  });

  test('Delete Shift asks first', async () => {
    await edit.getByRole('button', { name: 'Delete Shift' }).click();
    await expect(daySheet.page.getByRole('alertdialog')).toBeVisible();
  });

  test('Delete closes Edit Shift', async () => {
    await daySheet.page.getByRole('alertdialog').getByRole('button', { name: 'Delete', exact: true }).click();
    await expect(daySheet.page.locator('[role="dialog"]')).toHaveCount(1);
  });

  test('focus lands on the Working heading', async () => {
    await expect(sheet.getByRole('heading', { name: 'Working', exact: true })).toBeFocused();
  });
});

test.describe.serial('when a save that moves a Shift off the day is still waiting', () => {
  const slowSave = holdWhenArmed(({ method, pathname }) => method === 'PATCH' && pathname.includes('/shifts/'));
  let sheet: Locator;
  let edit: Locator;

  test.beforeAll(async () => {
    const week = addDays(daySheet.week, 21);
    await addShiftOf(daySheet, { name: 'Leo Grant', date: week, start: '12:00', end: '16:00' });
    sheet = await openDay(daySheet.page, {
      venueId: daySheet.venueId,
      week: week,
      date: addDays(week, MONDAY),
      column: MONDAY,
    });
    edit = daySheet.page.getByRole('dialog', { name: 'Edit Shift' });
    await sheet.getByRole('button', { name: /^Edit Leo Grant/ }).click();
    await edit.getByLabel('Day').selectOption({ label: formatLocalDate(addDays(week, TUESDAY)) });
    await daySheet.page.route(() => true, slowSave.route);
    slowSave.arm();
  });

  test.afterAll(async () => {
    await daySheet.page.unrouteAll({ behavior: 'ignoreErrors' });
  });

  test('Save changes leaves Edit Shift open', async () => {
    await edit.getByRole('button', { name: 'Save changes' }).click();
    await expect(edit).toHaveAttribute('data-state', 'open');
  });

  test('Escape does not close it', async () => {
    await daySheet.page.keyboard.press('Escape');
    await expect(edit).toHaveAttribute('data-state', 'open');
  });

  test('it closes once the change is saved', async () => {
    slowSave.release();
    await expect(daySheet.page.locator('[role="dialog"]')).toHaveCount(1);
  });

  test('the Shift is gone from the day', async () => {
    await expect(sheet.getByRole('button', { name: /^Edit Leo Grant/ })).toHaveCount(0);
  });

  test('focus lands on the Working heading', async () => {
    await expect(sheet.getByRole('heading', { name: 'Working', exact: true })).toBeFocused();
  });
});
