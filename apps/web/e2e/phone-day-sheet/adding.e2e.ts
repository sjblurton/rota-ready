import { addDays, formatLocalDate } from '@rota-ready/shared';
import { expect, test, type Locator } from '@playwright/test';
import { pickTime, screenshotCloseUp, screenshotStep } from '../journey-page';
import { resizeWindow } from '../resize-window';
import {
  addShiftOf,
  closeDaySheet,
  computer,
  FRIDAY,
  holdWhenArmed,
  MONDAY,
  openDay,
  phone,
  SATURDAY,
  setUpDaySheet,
  SUNDAY,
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

test.describe.serial('when the Owner adds a Shift from the day sheet', () => {
  let sheet: Locator;
  let add: Locator;
  let leo: Locator;

  test.beforeAll(async () => {
    sheet = await openDay(daySheet.page, {
      venueId: daySheet.venueId,
      week: daySheet.week,
      date: addDays(daySheet.week, TUESDAY),
      column: TUESDAY,
    });
    add = daySheet.page.getByRole('dialog', { name: 'Add a Shift' });
    leo = sheet
      .getByRole('list', { name: 'Working', exact: true })
      .getByRole('listitem')
      .filter({ hasText: 'Leo Grant' });
  });

  test('their Add opens Add a Shift', async () => {
    const row = sheet
      .getByRole('list', { name: 'Not working', exact: true })
      .getByRole('listitem')
      .filter({ hasText: 'Leo Grant' });
    await row.getByRole('button', { name: /^Add Shift for/ }).click();
    await expect(add).toBeVisible();
  });

  test('Add Shift closes Add a Shift', async () => {
    await pickTime(add, 'Start', '12:00');
    await pickTime(add, 'End', '18:00');
    await add.getByRole('button', { name: 'Add Shift' }).click();
    await expect(daySheet.page.locator('[role="dialog"]')).toHaveCount(1);
  });

  test('the count of who is working goes up', async () => {
    await expect(sheet).toContainText('3 working');
  });

  test('they are listed under Working with the time', async () => {
    await expect(leo).toContainText('12:00');
  });

  test('they leave Not working', async () => {
    await expect(
      sheet
        .getByRole('list', { name: 'Not working', exact: true })
        .getByRole('listitem')
        .filter({ hasText: 'Leo Grant' }),
    ).toHaveCount(0);
  });

  test('focus lands on their new Edit', async () => {
    await expect(leo.getByRole('button', { name: /^Edit/ })).toBeFocused();
  });

  test('the day sheet still takes a press', async () => {
    await expect.poll(() => sheet.evaluate((element) => getComputedStyle(element).pointerEvents)).not.toBe('none');
  });

  test('Next day leaves Tuesday', async () => {
    const wednesday = addDays(daySheet.week, WEDNESDAY);
    await daySheet.page.getByRole('button', { name: /^Next day/ }).click();
    await expect(daySheet.page.getByRole('dialog', { name: formatLocalDate(wednesday) })).toBeVisible();
  });

  test('Previous day comes back to it', async () => {
    await daySheet.page.getByRole('button', { name: /^Previous day/ }).click();
    await expect(sheet).toBeVisible();
  });

  test('Back closes the day sheet', async () => {
    await sheet.getByRole('button', { name: 'Back' }).click();
    await expect(daySheet.page.locator('[role="dialog"]')).toHaveCount(0);
  });

  test('the Rota shows their Shift', async () => {
    const date = formatLocalDate(addDays(daySheet.week, TUESDAY));
    await expect(
      daySheet.page
        .getByRole('table', { name: 'Rota' })
        .getByRole('button', { name: new RegExp(`^Edit Leo Grant's Shift on ${date}`) }),
    ).toBeVisible();
  });

  test('the Rota counts their hours', async () => {
    await expect(daySheet.page.getByRole('table', { name: 'Rota' }).getByText('6h of 24h')).toBeVisible();
  });
});

test.describe.serial('when Add a Shift from the day sheet is still saving', () => {
  const slowSave = holdWhenArmed((method, pathname) => method === 'POST' && pathname.endsWith('/shifts'));
  let sheet: Locator;
  let add: Locator;

  test.beforeAll(async () => {
    const week = addDays(daySheet.week, 7);
    sheet = await openDay(daySheet.page, {
      venueId: daySheet.venueId,
      week: week,
      date: addDays(week, SUNDAY),
      column: SUNDAY,
    });
    add = daySheet.page.getByRole('dialog', { name: 'Add a Shift' });
    await sheet.getByRole('button', { name: /^Add Shift for Leo Grant/ }).click();
    await pickTime(add, 'Start', '12:00');
    await pickTime(add, 'End', '18:00');
    await daySheet.page.route(() => true, slowSave.route);
    slowSave.arm();
  });

  test.afterAll(async () => {
    await daySheet.page.unrouteAll({ behavior: 'ignoreErrors' });
  });

  test('Add Shift leaves Add a Shift open', async () => {
    await add.getByRole('button', { name: 'Add Shift' }).click();
    await expect(add).toHaveAttribute('data-state', 'open');
  });

  test('Escape does not close it', async () => {
    await daySheet.page.keyboard.press('Escape');
    await expect(add).toHaveAttribute('data-state', 'open');
  });

  test('it closes once the Shift is saved', async () => {
    slowSave.release();
    await expect(daySheet.page.locator('[role="dialog"]')).toHaveCount(1);
  });

  test('their Add is gone', async () => {
    await expect(sheet.getByRole('button', { name: /^Add Shift for Leo Grant/ })).toHaveCount(0);
  });

  test('focus lands on their new Edit', async () => {
    await expect(sheet.getByRole('button', { name: /^Edit Leo Grant/ })).toBeFocused();
  });
});

for (const { device, size, day, column } of [
  { device: 'phone', size: phone, day: MONDAY, column: MONDAY },
  { device: 'computer', size: computer, day: WEDNESDAY, column: WEDNESDAY + 1 },
]) {
  test.describe.serial(`when the Owner adds another Shift from Edit Shift on a ${device}`, () => {
    let sheet: Locator;
    let rows: Locator;
    let edits: Locator;
    let edit: Locator;
    let add: Locator;
    let dayName: string;

    test.beforeAll(async () => {
      const week = addDays(daySheet.week, 14);
      const date = addDays(week, day);
      await addShiftOf(daySheet, { name: 'Dan Price', date, start: '08:00', end: '12:00' });
      await resizeWindow(daySheet.page, size);
      sheet = await openDay(daySheet.page, { venueId: daySheet.venueId, week, date, column });
      rows = sheet.getByRole('list', { name: 'Working', exact: true }).getByRole('listitem');
      edits = rows.getByRole('button', { name: /^Edit Dan Price/ });
      edit = daySheet.page.getByRole('dialog', { name: 'Edit Shift' });
      add = daySheet.page.getByRole('dialog', { name: 'Add a Shift' });
      dayName = formatLocalDate(date);
    });

    test.afterAll(async () => {
      await resizeWindow(daySheet.page, phone);
    });

    test(`Edit opens Edit Shift on a ${device}`, async ({ browserName }, testInfo) => {
      await edits.click();
      await expect(edit).toBeVisible();
      await screenshotCloseUp(edit, { name: `edit-${device}`, browserName, testInfo });
    });

    test(`Add another Shift is for the same person`, async () => {
      await edit.getByRole('button', { name: 'Add another Shift' }).click();
      await expect(add).toContainText('Dan Price');
    });

    test(`it is on the same day`, async () => {
      await expect(add.getByRole('button', { name: dayName })).toHaveAttribute('aria-pressed', 'true');
    });

    test(`Escape closes Add a Shift`, async () => {
      await daySheet.page.keyboard.press('Escape');
      await expect(daySheet.page.locator('[role="dialog"]')).toHaveCount(1);
    });

    test(`focus returns to Edit`, async () => {
      await expect(edits).toBeFocused();
    });

    test(`Edit opens Edit Shift again`, async () => {
      await edits.click();
      await expect(edit).toBeVisible();
    });

    test(`Add another Shift after a new end opens Add a Shift`, async () => {
      await pickTime(edit, 'End', '13:00');
      await edit.getByRole('button', { name: 'Add another Shift' }).click();
      await expect(add).toBeVisible();
    });

    test(`Add Shift closes Add a Shift`, async () => {
      await pickTime(add, 'Start', '17:00');
      await pickTime(add, 'End', '21:00');
      await add.getByRole('button', { name: 'Add Shift' }).click();
      await expect(daySheet.page.locator('[role="dialog"]')).toHaveCount(1);
    });

    test(`the first Shift has its new end`, async () => {
      await expect(rows).toContainText('08:00–13:00');
    });

    test(`the second Shift is listed`, async () => {
      await expect(rows).toContainText('17:00–21:00');
    });

    test(`there is an Edit for each Shift`, async () => {
      await expect(edits).toHaveCount(2);
    });

    test(`focus lands on the first Edit on a ${device}`, async ({ browserName }, testInfo) => {
      await expect(edits.first()).toBeFocused();
      await screenshotStep(daySheet.page, { browserName, testInfo });
      await screenshotCloseUp(sheet, { name: `split-${device}`, browserName, testInfo });
    });
  });
}

test.describe.serial('when the Owner moves a Shift to another day and adds another', () => {
  let sheet: Locator;
  let add: Locator;
  let saturday: string;

  test.beforeAll(async () => {
    const week = addDays(daySheet.week, 21);
    const date = addDays(week, FRIDAY);
    await addShiftOf(daySheet, { name: 'Dan Price', date, start: '08:00', end: '12:00' });
    sheet = await openDay(daySheet.page, {
      venueId: daySheet.venueId,
      week: week,
      date: addDays(week, FRIDAY),
      column: FRIDAY,
    });
    add = daySheet.page.getByRole('dialog', { name: 'Add a Shift' });
    saturday = formatLocalDate(addDays(week, SATURDAY));
    await sheet.getByRole('button', { name: /^Edit Dan Price/ }).click();
    await daySheet.page.getByRole('dialog', { name: 'Edit Shift' }).getByLabel('Day').selectOption({ label: saturday });
  });

  test('Add a Shift opens on the new day', async () => {
    await daySheet.page
      .getByRole('dialog', { name: 'Edit Shift' })
      .getByRole('button', { name: 'Add another Shift' })
      .click();
    await expect(add.getByRole('button', { name: saturday })).toHaveAttribute('aria-pressed', 'true');
  });

  test('Escape closes Add a Shift', async () => {
    await daySheet.page.keyboard.press('Escape');
    await expect(daySheet.page.locator('[role="dialog"]')).toHaveCount(1);
  });

  test('focus lands on their Add on the day left behind', async () => {
    await expect(sheet.getByRole('button', { name: /^Add Shift for Dan Price/ })).toBeFocused();
  });
});
