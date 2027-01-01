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
let publishedSaturday: string;
let draftSaturday: string;

test.beforeAll(async ({ browser, baseURL }) => {
  ({ owner, venueId } = await setUpVenue(baseURL));
  const { ana } = await addTeam(owner, venueId);
  ({ context, page, publishedWeek, draftWeek } = await logInOn(browser, owner, phone));
  for (const week of [publishedWeek, draftWeek]) {
    await addMorningShift(owner, { venueId, staffMemberId: ana.id, date: addDays(week, SATURDAY) });
  }
  await publishWeek(owner, { venueId, weekStart: publishedWeek });
  publishedSaturday = formatYearlyDate(addDays(publishedWeek, SATURDAY));
  draftSaturday = formatYearlyDate(addDays(draftWeek, SATURDAY));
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
    await expect(page.getByRole('dialog', { name: 'Ana Ash' })).toBeVisible();
    await expect(page.getByRole('dialog', { name: 'Ana Ash' }).getByText('Loading…')).toHaveCount(0);
    await screenshotStep(page, { browserName, testInfo });
    await screenshotCloseUp(page.getByRole('dialog', { name: 'Ana Ash' }), { name: 'panel', browserName, testInfo });
  });

  test('the panel gives the usual Role', async () => {
    await expect(page.getByRole('dialog', { name: 'Ana Ash' })).toContainText('Chef, ');
  });

  test('the panel gives this Week’s hours against the target', async () => {
    await expect(page.getByRole('dialog', { name: 'Ana Ash' })).toContainText('4h this Week. Target 10h, maximum 20h.');
  });

  for (const heading of ['Weekends', 'Bank Holidays and big days', 'This Week']) {
    test(`the panel has a ${heading} heading`, async () => {
      await expect(page.getByRole('dialog', { name: 'Ana Ash' }).getByRole('heading', { name: heading })).toBeVisible();
    });
  }

  test('this Saturday is listed as Planned', async () => {
    await expect(
      page
        .getByRole('dialog', { name: 'Ana Ash' })
        .getByRole('row')
        .filter({ hasText: publishedSaturday })
        .getByRole('cell')
        .nth(1),
    ).toHaveText('Planned');
  });

  test('the Sunday after is listed as Off', async () => {
    await expect(
      page
        .getByRole('dialog', { name: 'Ana Ash' })
        .getByRole('row')
        .filter({ hasText: publishedSaturday })
        .getByRole('cell')
        .nth(2),
    ).toHaveText('Off');
  });

  test('the weekend days on record are counted', async () => {
    await expect(
      page.getByRole('dialog', { name: 'Ana Ash' }).getByText('Worked or planned 1 of 2 weekend days on record.'),
    ).toBeVisible();
  });

  test('This Week lists the Saturday Shift', async () => {
    await expect(
      page.getByRole('dialog', { name: 'Ana Ash' }).getByRole('list', { name: 'This Week' }).getByRole('listitem'),
    ).toHaveText([/^Sat 09:00–13:00, 4h/]);
  });

  test('the big days say there is no record yet', async () => {
    await expect(
      page.getByRole('dialog', { name: 'Ana Ash' }).getByText('No record of any of these days yet.'),
    ).toBeVisible();
  });

  test('only the weekends are in a table', async () => {
    await expect(page.getByRole('dialog', { name: 'Ana Ash' }).getByRole('table')).toHaveCount(1);
  });

  test('the back arrow closes the panel', async () => {
    await page.getByRole('dialog', { name: 'Ana Ash' }).getByRole('button', { name: 'Back' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });
});

test.describe.serial('when the Owner presses the hours beside a name', () => {
  test.beforeAll(async () => {
    await openWeek(page, { venueId, week: publishedWeek });
  });

  test('pressing the hours beside the name opens the panel', async () => {
    await page.getByRole('table', { name: 'Rota' }).getByText('4h of 10h').click();
    await expect(page.getByRole('dialog', { name: 'Ana Ash' })).toBeVisible();
  });
});

test.describe.serial('when the Owner opens a Staff Member from a Draft Week', () => {
  test.beforeAll(async () => {
    await openWeek(page, { venueId, week: draftWeek });
    await page.getByRole('button', { name: /^Ana Ash/ }).click();
    await expect(page.getByRole('dialog', { name: 'Ana Ash' })).toBeVisible();
    await expect(page.getByRole('dialog', { name: 'Ana Ash' }).getByText('Loading…')).toHaveCount(0);
  });

  test('Weekends has a row for each Week since the first Rota', async () => {
    await expect(page.getByRole('dialog', { name: 'Ana Ash' }).getByRole('table').first().getByRole('row')).toHaveCount(
      3,
    );
  });

  test('the Draft Week is marked Draft', async () => {
    await expect(
      page.getByRole('dialog', { name: 'Ana Ash' }).getByRole('row').filter({ hasText: draftSaturday }),
    ).toContainText('Draft');
  });

  test('the Published Week is not marked Draft', async () => {
    await expect(
      page.getByRole('dialog', { name: 'Ana Ash' }).getByRole('row').filter({ hasText: publishedSaturday }),
    ).not.toContainText('Draft');
  });

  test('the weekend count includes the Draft', async () => {
    await expect(page.getByRole('dialog', { name: 'Ana Ash' })).toContainText(
      'Worked or planned 2 of 4 weekend days on record, the Draft included.',
    );
  });
});

test.describe.serial('when the Owner reads a Draft weekend of a Staff Member with no Shifts', () => {
  test.beforeAll(async () => {
    await openWeek(page, { venueId, week: draftWeek });
    await page.getByRole('button', { name: /^Bo Birch/ }).click();
    await expect(page.getByRole('dialog', { name: 'Bo Birch' })).toBeVisible();
    await expect(page.getByRole('dialog', { name: 'Bo Birch' }).getByText('Loading…')).toHaveCount(0);
  });

  test('the weekend is marked Draft', async ({ browserName }, testInfo) => {
    await expect(
      page
        .getByRole('dialog', { name: 'Bo Birch' })
        .getByRole('row')
        .filter({ hasText: draftSaturday })
        .getByRole('cell')
        .first(),
    ).toContainText('Draft');
    await screenshotStep(page, { browserName, testInfo });
  });

  test('the Saturday is Off', async () => {
    await expect(
      page
        .getByRole('dialog', { name: 'Bo Birch' })
        .getByRole('row')
        .filter({ hasText: draftSaturday })
        .getByRole('cell')
        .nth(1),
    ).toHaveText('Off');
  });

  test('the Sunday is Off', async () => {
    await expect(
      page
        .getByRole('dialog', { name: 'Bo Birch' })
        .getByRole('row')
        .filter({ hasText: draftSaturday })
        .getByRole('cell')
        .nth(2),
    ).toHaveText('Off');
  });
});
