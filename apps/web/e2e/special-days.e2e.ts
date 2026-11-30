import { expect, test, type Page } from '@playwright/test';
import { addDays, formatLocalDate } from '@rota-ready/shared';
import { openJourneyPage, screenshotStep } from './journey-page';
import { createVenue, logIn, signUpOwner, thisWeekShownTo, type Owner } from './seed';

const venueName = 'The Rose & Crown';
const timeZone = 'Europe/London';

test.describe.serial('Special Days on the Settings tab', () => {
  let page: Page;
  let owner: Owner;
  let partyDate: string;
  let closedDate: string;
  let laterDate: string;

  function dialog() {
    return page.getByRole('dialog');
  }

  function specialDays() {
    return page.getByRole('list', { name: 'Special Days' }).getByRole('listitem');
  }

  function shown(date: string) {
    return formatLocalDate(date, { withYear: true });
  }

  async function setPeriod(number: number, opensAt: string, closesAt: string) {
    const period = dialog().getByRole('group', { name: `Opening period ${number}` });
    await period.getByLabel('Opens').selectOption(opensAt);
    await period.getByLabel('Closes').selectOption(closesAt);
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone });
    page = await openJourneyPage(browser);
    await logIn(page, owner, venueName);
    const thisWeek = await thisWeekShownTo(page, venue.id);
    partyDate = addDays(thisWeek, 20);
    closedDate = addDays(thisWeek, 30);
    laterDate = addDays(thisWeek, 40);
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, browserName, testInfo);
  });

  test('shows that no Special Days are coming up', async () => {
    await page.getByRole('tab', { name: 'Settings' }).click();
    await expect(page.getByRole('heading', { name: 'Special Days' })).toBeVisible();
    await expect(page.getByText('No Special Days coming up.')).toBeVisible();
  });

  test('adds a closed Special Day with a note', async () => {
    await page.getByRole('button', { name: 'Add Special Day' }).click();
    await dialog().getByLabel('Date').fill(closedDate);
    await dialog().getByLabel('Note (optional)').fill('Christmas Day');
    await expect(dialog().getByRole('radio', { name: 'Closed all day' })).toBeChecked();
    await dialog().getByRole('button', { name: 'Save' }).click();
    await expect(dialog()).toHaveCount(0);
    await expect(specialDays()).toHaveText([`${shown(closedDate)}Christmas DayClosedEdit`]);
  });

  test('adds a Special Day open past midnight, listed in date order', async () => {
    await page.getByRole('button', { name: 'Add Special Day' }).click();
    await dialog().getByLabel('Date').fill(partyDate);
    await dialog().getByRole('radio', { name: 'Open with its own hours' }).click();
    await setPeriod(1, '19:00', '02:00');
    await dialog().getByRole('button', { name: 'Save' }).click();
    await expect(dialog()).toHaveCount(0);
    await expect(specialDays()).toHaveText([
      `${shown(partyDate)}Open 19:00–02:00Edit`,
      `${shown(closedDate)}Christmas DayClosedEdit`,
    ]);
  });

  test('refuses a second Special Day on the same date, under the date', async () => {
    await page.getByRole('button', { name: 'Add Special Day' }).click();
    await dialog().getByLabel('Date').fill(closedDate);
    await dialog().getByRole('button', { name: 'Save' }).click();
    await expect(dialog().getByText('This date already has a Special Day. Edit that one instead.')).toBeVisible();
    await dialog().getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog()).toHaveCount(0);
  });

  test('asks for an opening period when a day is open with none', async () => {
    await page.getByRole('button', { name: 'Add Special Day' }).click();
    await dialog().getByLabel('Date').fill(laterDate);
    await dialog().getByRole('radio', { name: 'Open with its own hours' }).click();
    await dialog().getByRole('button', { name: 'Remove opening period 1' }).click();
    await dialog().getByRole('button', { name: 'Save' }).click();
    await expect(dialog().getByText('Add at least one opening period, or choose Closed.')).toBeVisible();
    await dialog().getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog()).toHaveCount(0);
  });

  test('opens the closed day for 11:00–16:00 instead', async () => {
    await page.getByRole('button', { name: `Edit the Special Day on ${shown(closedDate)}` }).click();
    await expect(dialog().getByLabel('Date')).toHaveValue(closedDate);
    await dialog().getByRole('radio', { name: 'Open with its own hours' }).click();
    await setPeriod(1, '11:00', '16:00');
    await dialog().getByRole('button', { name: 'Save' }).click();
    await expect(dialog()).toHaveCount(0);
    await expect(specialDays().nth(1)).toHaveText(`${shown(closedDate)}Christmas DayOpen 11:00–16:00Edit`);
  });

  test('keeps the Special Days after a reload', async () => {
    await page.reload();
    await expect(specialDays()).toHaveCount(2);
  });

  test('removes a Special Day', async () => {
    await page.getByRole('button', { name: `Edit the Special Day on ${shown(partyDate)}` }).click();
    await dialog().getByRole('button', { name: 'Remove Special Day' }).click();
    await expect(dialog()).toHaveCount(0);
    await expect(specialDays()).toHaveText([`${shown(closedDate)}Christmas DayOpen 11:00–16:00Edit`]);
  });
});
