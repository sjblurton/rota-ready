import { addDays, formatYearlyDate } from '@rota-ready/shared';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { screenshotCloseUp, screenshotStep } from '../journey-page';
import { publishWeek, type Owner } from '../seed';
import { addMorningShift, addTeam, logInOn, openWeek, phone, SATURDAY, setUpVenue } from './setup';

let owner: Owner;
let venueId: string;
let context: BrowserContext;
let page: Page;
let publishedWeek: string;
let draftWeek: string;

test.beforeAll(async ({ browser, baseURL }) => {
  ({ owner, venueId } = await setUpVenue(baseURL));
  const { ana } = await addTeam(owner, venueId);
  ({ context, page, publishedWeek, draftWeek } = await logInOn(browser, owner, phone));
  for (const week of [publishedWeek, draftWeek]) {
    await addMorningShift(owner, { venueId, staffMemberId: ana.id, date: addDays(week, SATURDAY) });
  }
  await publishWeek(owner, { venueId, weekStart: publishedWeek });
});

test.afterAll(async () => {
  await context.close();
});

test.describe.serial('when the Owner opens a Staff Member from a Published Week', () => {
  test.beforeAll(async () => {
    await openWeek(page, { venueId, week: publishedWeek });
  });

  test('the name button is named with their hours', async () => {
    await expect(page.getByRole('button', { name: /^Ana Ash/ })).toHaveAccessibleName(/Ana Ash.*4h of 10h/);
  });

  test('the name button says what it opens', async () => {
    await expect(page.getByRole('button', { name: /^Ana Ash/ })).toHaveAccessibleDescription(
      'Opens their weekends and Bank Holidays',
    );
  });

  test('pressing the name opens their panel', async ({ browserName }, testInfo) => {
    await page.getByRole('button', { name: /^Ana Ash/ }).click();
    await expect(panelOf('Ana Ash')).toBeVisible();
    await expect(panelOf('Ana Ash').getByText('Loading…')).toHaveCount(0);
    await screenshotStep(page, { browserName, testInfo });
    await screenshotCloseUp(panelOf('Ana Ash'), { name: 'panel', browserName, testInfo });
  });

  test('the panel gives the usual Role with the hours', async () => {
    await expect(panelOf('Ana Ash')).toContainText('Chef, 4h this Week. Target 10h, maximum 20h.');
  });

  for (const heading of ['Weekends', 'Bank Holidays and big days', 'This Week']) {
    test(`the panel has a ${heading} heading`, async () => {
      await expect(panelOf('Ana Ash').getByRole('heading', { name: heading })).toBeVisible();
    });
  }

  test('this Saturday is listed as Planned', async () => {
    await expect(weekendRowOf('Ana Ash', publishedWeek).getByRole('cell')).toHaveText([/./, 'Planned', 'Off']);
  });

  test('the weekend days on record are counted', async () => {
    await expect(panelOf('Ana Ash').getByText('Worked or planned 1 of 2 weekend days on record.')).toBeVisible();
  });

  test('This Week lists the Saturday Shift', async () => {
    await expect(panelOf('Ana Ash').getByRole('list', { name: 'This Week' }).getByRole('listitem')).toHaveText([
      /^Sat 09:00–13:00, 4h/,
    ]);
  });

  test('the big days say there is no record yet', async () => {
    await expect(panelOf('Ana Ash').getByText('No record of any of these days yet.')).toBeVisible();
  });

  test('only the weekends are in a table', async () => {
    await expect(panelOf('Ana Ash').getByRole('table')).toHaveCount(1);
  });

  test('the back arrow closes the panel', async () => {
    await panelOf('Ana Ash').getByRole('button', { name: 'Back' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('pressing the hours beside the name opens the panel', async () => {
    await page.getByRole('table', { name: 'Rota' }).getByText('4h of 10h').click();
    await expect(panelOf('Ana Ash')).toBeVisible();
  });
});

test.describe.serial('when the Owner opens a Staff Member from a Draft Week', () => {
  test.beforeAll(async () => {
    await openWeek(page, { venueId, week: draftWeek });
    await page.getByRole('button', { name: /^Ana Ash/ }).click();
    await expect(panelOf('Ana Ash')).toBeVisible();
    await expect(panelOf('Ana Ash').getByText('Loading…')).toHaveCount(0);
  });

  test('Weekends has a row for each Week since the first Rota', async () => {
    await expect(panelOf('Ana Ash').getByRole('table').first().getByRole('row')).toHaveCount(3);
  });

  test('the Draft Week is marked Draft', async () => {
    await expect(weekendRowOf('Ana Ash', draftWeek)).toContainText('Draft');
  });

  test('the Published Week is not marked Draft', async () => {
    await expect(weekendRowOf('Ana Ash', publishedWeek)).not.toContainText('Draft');
  });

  test('the weekend count includes the Draft', async () => {
    await expect(panelOf('Ana Ash')).toContainText(
      'Worked or planned 2 of 4 weekend days on record, the Draft included.',
    );
  });
});

function panelOf(name: string) {
  return page.getByRole('dialog', { name });
}

function weekendRowOf(name: string, week: string) {
  return panelOf(name)
    .getByRole('row')
    .filter({ hasText: formatYearlyDate(addDays(week, SATURDAY)) });
}
