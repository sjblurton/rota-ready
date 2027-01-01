import { addDays, formatLocalDate } from '@rota-ready/shared';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { openPageIn, screenshotStep, waitForAnimations } from '../journey-page';
import { logIn } from '../seed';
import { resizeWindow } from '../resize-window';
import {
  closeDaySheet,
  computer,
  openDay,
  phone,
  setUpDaySheet,
  TUESDAY,
  venueName,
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

test.describe.serial('when the Owner moves between days', () => {
  let tuesday: Locator;
  let monday: Locator;
  let wednesday: Locator;

  test.beforeAll(async () => {
    const { page, week } = daySheet;
    tuesday = await openDay(daySheet.page, {
      venueId: daySheet.venueId,
      week: daySheet.week,
      date: addDays(daySheet.week, TUESDAY),
      column: TUESDAY,
    });
    monday = page.getByRole('dialog', { name: formatLocalDate(week) });
    wednesday = page.getByRole('dialog', { name: formatLocalDate(addDays(week, WEDNESDAY)) });
  });

  test('the previous day button names Monday', async () => {
    await expect(tuesday.getByRole('button', { name: 'Previous day: Monday' })).toContainText('‹ Mon');
  });

  test('the next day button names Wednesday', async () => {
    await expect(tuesday.getByRole('button', { name: 'Next day: Wednesday' })).toContainText('Wed ›');
  });

  test('Next day opens Wednesday', async () => {
    await tuesday.getByRole('button', { name: /^Next day/ }).click();
    await expect(wednesday).toBeVisible();
  });

  test('Wednesday lists who works that day', async () => {
    await expect(wednesday.getByRole('list', { name: 'Working', exact: true })).toContainText('Tom Okafor');
  });

  test('Previous day goes back to Tuesday', async () => {
    await wednesday.getByRole('button', { name: /^Previous day/ }).click();
    await expect(tuesday).toBeVisible();
  });

  test('Previous day again opens Monday', async () => {
    await tuesday.getByRole('button', { name: /^Previous day/ }).click();
    await expect(monday).toBeVisible();
  });

  test('Monday has no previous day', async () => {
    await expect(monday.getByRole('button', { name: /^Previous day/ })).toHaveCount(0);
  });
});

test.describe.serial('when the window is narrower than a computer', () => {
  const tablet = { width: 800, height: 900 };

  test.beforeAll(async () => {
    await resizeWindow(daySheet.page, tablet);
    await daySheet.page.goto(`/venues/${daySheet.venueId}/rota/${daySheet.week}`);
  });

  test.afterAll(async () => {
    await resizeWindow(daySheet.page, phone);
  });

  test('the day sheet fills the screen', async () => {
    await daySheet.page
      .getByRole('table', { name: 'Rota' })
      .getByRole('columnheader')
      .nth(TUESDAY)
      .getByRole('button')
      .click();
    const sheet = daySheet.page.getByRole('dialog', { name: formatLocalDate(addDays(daySheet.week, TUESDAY)) });
    await waitForAnimations(sheet);
    expect(await sheet.boundingBox()).toEqual({ x: 0, y: 0, ...tablet });
  });
});

test.describe.serial('when the Owner presses the phone’s Back on the day sheet', () => {
  test.beforeAll(async () => {
    await openDay(daySheet.page, {
      venueId: daySheet.venueId,
      week: daySheet.week,
      date: addDays(daySheet.week, TUESDAY),
      column: TUESDAY,
    });
  });

  test('Back closes the day sheet', async () => {
    await daySheet.page.goBack();
    await expect(daySheet.page.locator('[role="dialog"]')).toHaveCount(0);
  });

  test('the Rota is still shown', async () => {
    await expect(daySheet.page.getByRole('table', { name: 'Rota' })).toBeVisible();
  });
});

test.describe.serial('when the Owner presses the phone’s Back on Edit Shift', () => {
  let sheet: Locator;

  test.beforeAll(async () => {
    const { page, venueId, week } = daySheet;
    await page.goto(`/venues/${venueId}/rota/${week}`);
    await page.getByRole('tab', { name: 'Staff' }).click();
    await page.getByRole('tab', { name: 'Rota' }).click();
    await page.getByRole('table', { name: 'Rota' }).getByRole('columnheader').nth(TUESDAY).getByRole('button').click();
    sheet = page.getByRole('dialog', { name: formatLocalDate(addDays(week, TUESDAY)) });
    await waitForAnimations(sheet);
    await sheet.getByRole('button', { name: /^Edit Dan Price/ }).click();
    await expect(page.getByRole('dialog', { name: 'Edit Shift' })).toBeVisible();
  });

  test('Back closes Edit Shift', async () => {
    await daySheet.page.goBack();
    await expect(daySheet.page.locator('[role="dialog"]')).toHaveCount(1);
  });

  test('the day sheet is the one left open', async () => {
    await expect(sheet).toBeVisible();
  });

  test('a second Back closes the day sheet', async () => {
    await daySheet.page.goBack();
    await expect(daySheet.page.locator('[role="dialog"]')).toHaveCount(0);
  });

  test('the Rota is still shown', async () => {
    await expect(daySheet.page.getByRole('table', { name: 'Rota' })).toBeVisible();
  });
});

test.describe.serial('when the Owner uses a keyboard on a computer', () => {
  let heading: Locator;
  let sheet: Locator;
  let edit: Locator;

  test.beforeAll(async () => {
    const { page, venueId, week } = daySheet;
    await resizeWindow(page, computer);
    await page.goto(`/venues/${venueId}/rota/${week}`);
    heading = page
      .getByRole('table', { name: 'Rota' })
      .getByRole('columnheader')
      .nth(TUESDAY + 1)
      .getByRole('button');
    sheet = page.getByRole('dialog', { name: formatLocalDate(addDays(week, TUESDAY)) });
    edit = sheet.getByRole('button', { name: /^Edit Dan Price/ });
  });

  test.afterAll(async () => {
    await resizeWindow(daySheet.page, phone);
  });

  test('Enter on the day heading opens the day sheet', async () => {
    await heading.focus();
    await daySheet.page.keyboard.press('Enter');
    await expect(sheet).toBeVisible();
  });

  test('it lists who is working', async () => {
    await expect(sheet.getByRole('list', { name: 'Working', exact: true }).getByRole('listitem')).toHaveText([
      /^Dan Price/,
      /^Priya Shah/,
    ]);
  });

  test('someone away all day is marked Unavailable', async () => {
    const row = sheet
      .getByRole('list', { name: 'Not working', exact: true })
      .getByRole('listitem')
      .filter({ hasText: 'Kit Morgan' });
    await expect(row.getByText('Unavailable', { exact: true })).toBeVisible();
  });

  test('Enter on Edit opens Edit Shift', async () => {
    await edit.focus();
    await daySheet.page.keyboard.press('Enter');
    await expect(daySheet.page.getByRole('dialog', { name: 'Edit Shift' })).toBeVisible();
  });

  test('Escape closes Edit Shift', async () => {
    await daySheet.page.keyboard.press('Escape');
    await expect(daySheet.page.locator('[role="dialog"]')).toHaveCount(1);
  });

  test('focus returns to Edit', async ({ browserName }, testInfo) => {
    await expect(edit).toBeFocused();
    await screenshotStep(daySheet.page, { browserName, testInfo });
  });

  test('Escape closes the day sheet', async () => {
    await daySheet.page.keyboard.press('Escape');
    await expect(daySheet.page.locator('[role="dialog"]')).toHaveCount(0);
  });

  test('focus returns to the day heading', async () => {
    await expect(heading).toBeFocused();
  });
});

test.describe.serial('when the window grows past 1024 px with the day sheet open', () => {
  let page: Page;
  let sheet: Locator;
  let bar: Locator;
  let heading: Locator;

  test.beforeAll(async ({ browser }) => {
    const { owner, venueId, week } = daySheet;
    const context = await browser.newContext({
      viewport: phone,
      hasTouch: true,
      isMobile: true,
      reducedMotion: 'reduce',
    });
    page = await openPageIn(context);
    await logIn(page, owner, venueName);
    await page.clock.install();
    sheet = await openDay(page, { venueId, week, date: addDays(week, TUESDAY), column: TUESDAY });
    bar = page.locator('[data-slot="phone-rota-bar"]');
    heading = page
      .getByRole('table', { name: 'Rota' })
      .getByRole('columnheader')
      .nth(TUESDAY + 1)
      .getByRole('button');
    await page.evaluate(() => {
      matchMedia('(min-width: 1024px)').addEventListener(
        'change',
        () => (document.documentElement.dataset.breakpointCrossed = ''),
        { once: true },
      );
    });
    await resizeWindow(page, computer);
    await expect(page.locator('html')).toHaveAttribute('data-breakpoint-crossed', '');
    await page.clock.runFor(1000);
  });

  test.afterAll(async () => {
    await page.context().close();
  });

  test('the day sheet stays open', async () => {
    await expect(sheet).toBeVisible();
  });

  test('the phone’s Rota stays behind it', async () => {
    await expect(bar).toHaveCount(1);
  });

  test('Back closes the day sheet', async () => {
    await sheet.getByRole('button', { name: 'Back' }).click();
    await expect(page.locator('[role="dialog"]')).toHaveCount(0);
  });

  test('the computer’s Rota takes over', async () => {
    await page.clock.runFor(1000);
    await expect(bar).toHaveCount(0);
  });

  test('a day heading opens the day sheet again', async () => {
    await heading.click();
    await expect(sheet).toBeVisible();
  });

  test('Escape closes it', async () => {
    await page.keyboard.press('Escape');
    await expect(page.locator('[role="dialog"]')).toHaveCount(0);
  });
});
