import { addDays, formatLocalDate } from '@rota-ready/shared';
import { expect, test, type Locator } from '@playwright/test';
import { screenshotCloseUp, screenshotStep, waitForAnimations } from '../journey-page';
import { addSpecialDay } from '../seed';
import { addShiftOf, closeDaySheet, FRIDAY, openDay, setUpDaySheet, TUESDAY, WEDNESDAY, type DaySheet } from './setup';

let daySheet: DaySheet;

test.beforeAll(async ({ browser, baseURL }) => {
  daySheet = await setUpDaySheet(browser, baseURL);
});

test.afterAll(async () => {
  await closeDaySheet(daySheet);
});

test.describe.serial('when the Owner opens a day from its heading', () => {
  let sheet: Locator;

  test.beforeAll(async () => {
    await daySheet.page.goto(`/venues/${daySheet.venueId}/rota/${daySheet.week}`);
    const date = formatLocalDate(addDays(daySheet.week, TUESDAY));
    sheet = daySheet.page.getByRole('dialog', { name: date });
  });

  test('pressing the heading opens the day sheet', async ({ browserName }, testInfo) => {
    await daySheet.page
      .getByRole('table', { name: 'Rota' })
      .getByRole('columnheader')
      .nth(TUESDAY)
      .getByRole('button')
      .click();
    await expect(sheet).toBeVisible();
    await waitForAnimations(sheet);
    await screenshotStep(daySheet.page, { browserName, testInfo });
    await screenshotCloseUp(sheet, { name: 'sheet', browserName, testInfo });
  });

  test('it counts who is working', async () => {
    await expect(sheet).toContainText('2 working');
  });

  test('who is working is listed by start time', async () => {
    await expect(sheet.getByRole('list', { name: 'Working', exact: true }).getByRole('listitem')).toHaveText([
      /^Dan Price/,
      /^Priya Shah/,
    ]);
  });

  test('someone working shows their Role', async () => {
    await expect(sheet.getByRole('list', { name: 'Working', exact: true }).getByRole('listitem')).toHaveText([
      /^Dan Price\s*Chef,/,
      /^Priya Shah\s*Head Chef,/,
    ]);
  });

  test('someone working shows their times', async () => {
    await expect(sheet.getByRole('list', { name: 'Working', exact: true }).getByRole('listitem')).toHaveText([
      /11:00.16:00/,
      /11:00.19:00/,
    ]);
  });

  test('who could work is listed in the order to ask them', async () => {
    await expect(sheet.getByRole('list', { name: 'Not working', exact: true }).getByRole('listitem')).toHaveText([
      /^Leo Grant/,
      /^Ellie Ward/,
      /^Marek Nowak/,
      /^Tom Okafor/,
      /^Kit Morgan/,
    ]);
  });

  test('someone who could work shows their Role', async () => {
    await expect(
      sheet.getByRole('list', { name: 'Not working', exact: true }).getByRole('listitem').nth(0),
    ).toContainText('Chef');
  });

  test('someone with no Shifts shows no hours against their target', async () => {
    await expect(
      sheet.getByRole('list', { name: 'Not working', exact: true }).getByRole('listitem').nth(0),
    ).toContainText('0h of 24h');
  });

  test('someone’s hours count their Shifts on other days', async () => {
    await expect(
      sheet.getByRole('list', { name: 'Not working', exact: true }).getByRole('listitem').nth(1),
    ).toContainText('8h of 20h');
  });
});

test.describe.serial('when the Owner reads who is Unavailable', () => {
  let sheet: Locator;

  test.beforeAll(async () => {
    sheet = await openDay(daySheet.page, {
      venueId: daySheet.venueId,
      week: daySheet.week,
      date: addDays(daySheet.week, TUESDAY),
      column: TUESDAY,
    });
  });

  test('an Unavailable morning says until when', async () => {
    await expect(
      sheet
        .getByRole('list', { name: 'Not working', exact: true })
        .getByRole('listitem')
        .filter({ hasText: 'Tom Okafor' }),
    ).toContainText('Unavailable until 12:00');
  });

  test('an Unavailable evening says from when', async () => {
    await expect(
      sheet.getByRole('list', { name: 'Working', exact: true }).getByRole('listitem').filter({ hasText: 'Priya Shah' }),
    ).toContainText('Unavailable from 22:00');
  });

  test('a whole Unavailable day says all day', async () => {
    await expect(
      sheet
        .getByRole('list', { name: 'Not working', exact: true })
        .getByRole('listitem')
        .filter({ hasText: 'Kit Morgan' }),
    ).toContainText('Unavailable all day');
  });

  test('someone free has no Unavailable words', async () => {
    await expect(
      sheet
        .getByRole('list', { name: 'Not working', exact: true })
        .getByRole('listitem')
        .filter({ hasText: 'Leo Grant' }),
    ).not.toContainText('Unavailable');
  });
});

test.describe.serial('when someone is over their maximum', () => {
  let row: Locator;

  test.beforeAll(async () => {
    const week = addDays(daySheet.week, 7);
    await addShiftOf(daySheet, { name: 'Marek Nowak', date: week, start: '08:00', end: '18:00' });
    const sheet = await openDay(daySheet.page, {
      venueId: daySheet.venueId,
      week: week,
      date: addDays(week, TUESDAY),
      column: TUESDAY,
    });
    row = sheet
      .getByRole('list', { name: 'Not working', exact: true })
      .getByRole('listitem')
      .filter({ hasText: 'Marek Nowak' });
  });

  test('their row shows the hours against the maximum', async () => {
    await expect(row).toContainText('Chef, 10h of 8h');
  });

  test('their row says in words how far over they are', async ({ browserName }, testInfo) => {
    await expect(row).toContainText('2h over their maximum');
    await screenshotCloseUp(row, { name: 'over-maximum', browserName, testInfo });
  });

  test('they can still be added', async () => {
    await expect(row.getByRole('button', { name: /^Add Shift for Marek Nowak/ })).toBeEnabled();
  });
});

test.describe.serial('when someone has a split Shift', () => {
  let sheet: Locator;
  let rows: Locator;

  test.beforeAll(async () => {
    const week = addDays(daySheet.week, 14);
    const date = addDays(week, FRIDAY);
    await addShiftOf(daySheet, { name: 'Ellie Ward', date, start: '08:00', end: '12:00' });
    await addShiftOf(daySheet, { name: 'Ellie Ward', date, start: '17:00', end: '21:00' });
    sheet = await openDay(daySheet.page, {
      venueId: daySheet.venueId,
      week: week,
      date: addDays(week, FRIDAY),
      column: FRIDAY,
    });
    rows = sheet.getByRole('list', { name: 'Working', exact: true }).getByRole('listitem');
  });

  test('they are counted once', async () => {
    await expect(sheet).toContainText('1 working');
  });

  test('they have one row', async () => {
    await expect(rows).toHaveCount(1);
  });

  test('the row shows the morning Shift', async () => {
    await expect(rows).toContainText('08:00–12:00');
  });

  test('the row shows the evening Shift', async () => {
    await expect(rows).toContainText('17:00–21:00');
  });

  test('the row has an Edit for each Shift', async () => {
    await expect(rows.getByRole('button', { name: /^Edit Ellie Ward/ })).toHaveCount(2);
  });
});

test.describe.serial('when the Owner opens today', () => {
  test.beforeAll(async () => {
    await daySheet.page.goto(`/venues/${daySheet.venueId}/rota/${addDays(daySheet.week, -14)}`);
  });

  test('the words under the date say Today', async () => {
    await daySheet.page.getByRole('table', { name: 'Rota' }).getByRole('button', { name: /Today/ }).click();
    await expect(daySheet.page.getByRole('dialog')).toHaveAccessibleDescription(/^Today/);
  });

  test('they end with how many are working', async () => {
    await expect(daySheet.page.getByRole('dialog')).toHaveAccessibleDescription(/0 working$/);
  });
});

test.describe.serial('when the Owner opens a Special Day', () => {
  let quizSheet: Locator;
  let closedSheet: Locator;

  test.beforeAll(async () => {
    const week = addDays(daySheet.week, 21);
    const quizNight = addDays(week, TUESDAY);
    const closedDate = addDays(week, WEDNESDAY);
    const { owner, venueId, page } = daySheet;
    await addSpecialDay(owner, {
      venueId,
      date: quizNight,
      note: 'Quiz night',
      periods: [{ opensAt: '12:00', closesAt: '23:00' }],
    });
    await addSpecialDay(owner, { venueId, date: closedDate, note: 'Deep clean', periods: [] });
    await page.goto(`/venues/${venueId}/rota/${week}`);
    quizSheet = page.getByRole('dialog', { name: formatLocalDate(quizNight) });
    closedSheet = page.getByRole('dialog', { name: formatLocalDate(closedDate) });
  });

  test('the words under the date start with its name', async ({ browserName }, testInfo) => {
    await daySheet.page
      .getByRole('table', { name: 'Rota' })
      .getByRole('columnheader')
      .nth(TUESDAY)
      .getByRole('button')
      .click();
    await expect(quizSheet).toHaveAccessibleDescription(/^Quiz night/);
    await waitForAnimations(quizSheet);
    await screenshotStep(daySheet.page, { browserName, testInfo });
    await screenshotCloseUp(quizSheet, { name: 'special-day', browserName, testInfo });
  });

  test('the words under the date give its hours', async () => {
    await expect(quizSheet).toHaveAccessibleDescription(/^Quiz night, open 12:00–23:00/);
  });

  test('they end with how many are working', async () => {
    await expect(quizSheet).toHaveAccessibleDescription(/0 working$/);
  });

  test('Next day says why that day is closed', async ({ browserName }, testInfo) => {
    await quizSheet.getByRole('button', { name: /^Next day/ }).click();
    await expect(closedSheet).toHaveAccessibleDescription(/^Deep clean · Closed/);
    await screenshotCloseUp(closedSheet, { name: 'closed', browserName, testInfo });
  });

  test('a closed day still says how many are working', async () => {
    await expect(closedSheet).toHaveAccessibleDescription(/0 working$/);
  });
});
