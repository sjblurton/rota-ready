import { expect, test, type Page } from '@playwright/test';
import { addDays, formatLocalDate, formatYearlyDate, weekStartOf, yearlyDateIn } from '@rota-ready/shared';
import { calendarOf, openJourneyPage, pickDate, screenshotCloseUp, screenshotStep } from './journey-page';
import {
  addRole,
  addShift,
  addStaffMember,
  createVenue,
  logIn,
  signUpOwner,
  thisWeekShownTo,
  type Owner,
} from './seed';

const venueName = 'The Rose & Crown';
const timeZone = 'Europe/London';

test.describe.serial('Special Days on the Settings tab', () => {
  let page: Page;
  let owner: Owner;
  let partyDate: string;
  let closedDate: string;
  let laterDate: string;
  let venueId: string;
  let repeatDate: string;
  let nextYearsDate: string;

  function dialog() {
    return page.getByRole('dialog');
  }

  function specialDays() {
    return page.getByRole('list', { name: 'Special Days' }).getByRole('listitem');
  }

  function shown(date: string) {
    return formatLocalDate(date, { withYear: true });
  }

  function yearAfter(date: string) {
    return yearlyDateIn(date, Number(date.slice(0, 4)) + 1) ?? date;
  }

  function weekOf(date: string) {
    return weekStartOf(new Date(`${date}T12:00:00Z`), 'UTC');
  }

  async function openWeekOf(date: string) {
    await page.goto(`/venues/${venueId}/rota/${weekOf(date)}`);
    await expect(page.getByRole('heading', { level: 2 })).toContainText(shown(weekOf(date)));
    await expect(page.getByRole('cell', { name: /12:00–14:00/ })).toBeVisible();
  }

  async function setPeriod(number: number, opensAt: string, closesAt: string) {
    const period = dialog().getByRole('group', { name: `Opening period ${number}` });
    await period.getByLabel('Opens').selectOption(opensAt);
    await period.getByLabel('Closes').selectOption(closesAt);
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone });
    venueId = venue.id;
    page = await openJourneyPage(browser);
    await logIn(page, owner, venueName);
    const thisWeek = await thisWeekShownTo(page, venue.id);
    partyDate = addDays(thisWeek, 20);
    closedDate = addDays(thisWeek, 30);
    laterDate = addDays(thisWeek, 40);
    repeatDate = [50, 51].map((days) => addDays(thisWeek, days)).find((date) => !date.endsWith('-02-29')) ?? laterDate;
    nextYearsDate = yearAfter(repeatDate);
    const bar = await addRole(owner, venue.id, 'Bar');
    const sam = await addStaffMember(owner, venue.id, { name: 'Sam Jones', roleId: bar.id, email: 'sam@example.com' });
    for (const date of [repeatDate, nextYearsDate]) {
      await addShift(owner, venue, { staffMemberId: sam.id, date, startTime: '12:00', endTime: '14:00' });
    }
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

  test('adds a closed Special Day with a note', async ({ browserName }, testInfo) => {
    await page.getByRole('button', { name: 'Add Special Day' }).click();
    await pickDate(dialog().getByLabel('Date'), closedDate);
    await expect(dialog().getByLabel('Date')).toHaveText(shown(closedDate));
    await dialog().getByLabel('Date').click();
    await screenshotCloseUp(calendarOf(page), 'date-picker', browserName, testInfo);
    await page.keyboard.press('Escape');
    await expect(calendarOf(page)).toHaveCount(0);
    await dialog().getByLabel('Note (optional)').fill('Christmas Day');
    await expect(dialog().getByRole('radio', { name: 'Closed all day' })).toBeChecked();
    await dialog().getByRole('button', { name: 'Save' }).click();
    await expect(dialog()).toHaveCount(0);
    await expect(specialDays()).toHaveText([`${shown(closedDate)}Christmas DayClosedEdit`]);
  });

  test('adds a Special Day open past midnight, listed in date order', async () => {
    await page.getByRole('button', { name: 'Add Special Day' }).click();
    await pickDate(dialog().getByLabel('Date'), partyDate);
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
    await pickDate(dialog().getByLabel('Date'), closedDate);
    await dialog().getByRole('button', { name: 'Save' }).click();
    await expect(dialog().getByText('This date already has a Special Day. Edit that one instead.')).toBeVisible();
    await dialog().getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog()).toHaveCount(0);
  });

  test('asks for an opening period when a day is open with none', async () => {
    await page.getByRole('button', { name: 'Add Special Day' }).click();
    await pickDate(dialog().getByLabel('Date'), laterDate);
    await dialog().getByRole('radio', { name: 'Open with its own hours' }).click();
    await dialog().getByRole('button', { name: 'Remove opening period 1' }).click();
    await dialog().getByRole('button', { name: 'Save' }).click();
    await expect(dialog().getByText('Add at least one opening period, or choose Closed.')).toBeVisible();
    await dialog().getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog()).toHaveCount(0);
  });

  test('opens the closed day for 11:00–16:00 instead', async () => {
    await page.getByRole('button', { name: `Edit the Special Day on ${shown(closedDate)}` }).click();
    await expect(dialog().getByLabel('Date')).toHaveText(shown(closedDate));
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

  test('warns about the same note within 30 days, and not about a day far apart', async ({ browserName }, testInfo) => {
    const nearDate = addDays(closedDate, 3);
    const withYear = nearDate.slice(0, 4) !== closedDate.slice(0, 4);
    const warning = dialog()
      .getByRole('status')
      .filter({
        hasText: `There's already a Special Day called Christmas Day on ${formatLocalDate(closedDate, { withYear })}.`,
      });
    await page.getByRole('button', { name: 'Add Special Day' }).click();
    await pickDate(dialog().getByLabel('Date'), nearDate);
    await dialog().getByLabel('Note (optional)').fill(' christmas day ');
    await expect(warning).toBeVisible();
    await page.setViewportSize({ width: 390, height: 844 });
    await screenshotCloseUp(dialog(), 'same-note-warning-phone', browserName, testInfo);
    await page.setViewportSize({ width: 1280, height: 720 });
    await screenshotCloseUp(dialog(), 'same-note-warning-desktop', browserName, testInfo);
    await pickDate(dialog().getByLabel('Date'), addDays(closedDate, 40));
    await expect(warning).toHaveCount(0);
    await dialog().getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog()).toHaveCount(0);
  });

  test('never warns about the Special Day being edited', async () => {
    await page.getByRole('button', { name: `Edit the Special Day on ${shown(closedDate)}` }).click();
    await pickDate(dialog().getByLabel('Date'), addDays(closedDate, 1));
    await expect(dialog().getByLabel('Date')).toHaveText(shown(addDays(closedDate, 1)));
    await expect(dialog().getByText("There's already a Special Day")).toHaveCount(0);
    await dialog().getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog()).toHaveCount(0);
  });

  test('adds Christmas Day as closed, repeating every year, shown as every year', async () => {
    await page.getByRole('button', { name: 'Add Special Day' }).click();
    await pickDate(dialog().getByLabel('Date'), repeatDate);
    await dialog().getByLabel('Note (optional)').fill('Christmas Day');
    await expect(dialog().getByRole('checkbox', { name: 'Repeat every year' })).not.toBeChecked();
    await dialog().getByRole('checkbox', { name: 'Repeat every year' }).click();
    await dialog().getByRole('button', { name: 'Save' }).click();
    await expect(dialog()).toHaveCount(0);
    await expect(specialDays().nth(1)).toHaveText(`${formatYearlyDate(repeatDate)}every yearChristmas DayClosedEdit`);
  });

  test('offers the coming years when changing one year only', async () => {
    await page
      .getByRole('button', { name: `Edit the Special Day on ${formatYearlyDate(repeatDate)} every year` })
      .click();
    await dialog().getByRole('radio', { name: 'One year only' }).click();
    await expect(dialog().getByLabel('Year', { exact: true }).getByRole('option')).toHaveText(
      [0, 1, 2, 3, 4].map((years) => String(Number(repeatDate.slice(0, 4)) + years)),
    );
    await expect(dialog().getByRole('checkbox', { name: 'Repeat every year' })).toHaveCount(0);
  });

  test("changes next year's only, to open 12:00–16:00", async () => {
    await dialog().getByLabel('Year', { exact: true }).selectOption(nextYearsDate);
    await dialog().getByRole('radio', { name: 'Open with its own hours' }).click();
    await setPeriod(1, '12:00', '16:00');
    await dialog().getByRole('button', { name: 'Save' }).click();
    await expect(dialog()).toHaveCount(0);
    await expect(specialDays()).toHaveText([
      `${shown(closedDate)}Christmas DayOpen 11:00–16:00Edit`,
      `${formatYearlyDate(repeatDate)}every yearChristmas DayClosedEdit`,
      `${shown(nextYearsDate)}Christmas DayOpen 12:00–16:00Edit`,
    ]);
  });

  test('marks the Venue closed on the Rota this year', async () => {
    await openWeekOf(repeatDate);
    await expect(page.getByText('Venue closed')).toBeVisible();
  });

  test('leaves the Venue open on the Rota next year', async () => {
    await openWeekOf(nextYearsDate);
    await expect(page.getByText('Venue closed')).toHaveCount(0);
  });
});
