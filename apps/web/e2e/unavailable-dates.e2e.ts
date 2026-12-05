import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { addDays, formatLocalDate } from '@rota-ready/shared';
import { openJourneyPage, screenshotStep } from './journey-page';
import {
  addRole,
  addStaffMember,
  createVenue,
  logIn,
  signUpOwner,
  staffLinkOf,
  thisWeekShownTo,
  type Owner,
} from './seed';

const venueName = 'The Wheatsheaf';
const timeZone = 'Europe/London';
const note = 'Two weeks in Spain';

test.describe.serial("A Staff Member's Unavailable dates", () => {
  let page: Page;
  let owner: Owner;
  let samsStaffLink: string;
  let privateWindow: BrowserContext;
  let holidayStart: string;
  let holidayEnd: string;
  let dentist: string;
  let holiday: string;

  function samsUnavailableCell() {
    return page.getByRole('button', { name: "Edit Sam Jones's Unavailable dates" });
  }

  function samsSection() {
    return page.getByRole('region', { name: 'Sam Jones' });
  }

  function samsList() {
    return samsSection().getByRole('list', { name: "Sam Jones's Unavailable dates" });
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone });
    const chef = await addRole(owner, venue.id, 'Chef');
    const sam = await addStaffMember(owner, venue.id, { name: 'Sam Jones', roleId: chef.id, email: 'sam@example.com' });
    samsStaffLink = await staffLinkOf(owner, venue.id, sam.id);
    page = await openJourneyPage(browser);
    privateWindow = await browser.newContext();
    await logIn(page, owner, venueName);
    const thisWeek = await thisWeekShownTo(page, venue.id);
    holidayStart = addDays(thisWeek, 28);
    holidayEnd = addDays(thisWeek, 34);
    dentist = addDays(thisWeek, 60);
    holiday = `${formatLocalDate(holidayStart)} – ${formatLocalDate(holidayEnd)}`;
  });

  test.afterAll(async () => {
    await page.close();
    await privateWindow.close();
    await owner.api.dispose();
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, browserName, testInfo);
  });

  test('shows no Unavailable dates for Sam yet', async () => {
    await page.getByRole('tab', { name: 'Staff' }).click();
    await expect(page.getByRole('columnheader', { name: 'Unavailable' })).toBeVisible();
    await expect(samsUnavailableCell()).toHaveText('None');
  });

  test("opens Sam's Unavailable section from the column, ready for the first date", async () => {
    await samsUnavailableCell().click();
    await expect(samsSection().getByLabel('First date')).toBeFocused();
  });

  test('says when the last date is before the first', async () => {
    await samsSection().getByLabel('First date').fill(holidayEnd);
    await samsSection().getByLabel('Last date (optional)').fill(holidayStart);
    await samsSection().getByRole('button', { name: 'Add dates' }).click();
    await expect(samsSection().getByText("The last date can't be before the first.")).toBeVisible();
  });

  test('adds a holiday with a note, and clears the form for the next one', async () => {
    await samsSection().getByLabel('First date').fill(holidayStart);
    await samsSection().getByLabel('Last date (optional)').fill(holidayEnd);
    await samsSection().getByLabel('Note (optional)').fill(note);
    await samsSection().getByRole('button', { name: 'Add dates' }).click();
    await expect(samsList().getByRole('listitem')).toHaveText([`${holiday}${note}Remove`]);
    await expect(samsSection().getByLabel('First date')).toHaveValue('');
  });

  test('adds a single day without a note', async () => {
    await samsSection().getByLabel('First date').fill(dentist);
    await samsSection().getByRole('button', { name: 'Add dates' }).click();
    await expect(samsList().getByRole('listitem')).toHaveText([
      `${holiday}${note}Remove`,
      `${formatLocalDate(dentist)}Remove`,
    ]);
  });

  test('shows both in the Unavailable column once the section is closed', async () => {
    await page.getByRole('button', { name: 'Close Sam Jones' }).click();
    await expect(samsUnavailableCell()).toHaveText(`${holiday}, ${formatLocalDate(dentist)}`);
  });

  test('shows the full list with the note on hover', async () => {
    await samsUnavailableCell().hover();
    await expect(page.getByRole('tooltip')).toHaveText(`${holiday} (${note})${formatLocalDate(dentist)}`);
  });

  test('shows the full list on keyboard focus too', async () => {
    await page.mouse.move(0, 0, { steps: 5 });
    await expect(page.getByRole('tooltip')).toHaveCount(0);
    await samsUnavailableCell().focus();
    await expect(page.getByRole('tooltip')).toHaveText(`${holiday} (${note})${formatLocalDate(dentist)}`);
  });

  test('removes the single day', async () => {
    await samsUnavailableCell().click();
    await samsList().getByRole('button', { name: `Remove ${formatLocalDate(dentist)}` }).click();
    await expect(samsList().getByRole('listitem')).toHaveText([`${holiday}${note}Remove`]);
  });

  test('never shows Sam the note on his Staff Link', async () => {
    const staffLinkPage = await privateWindow.newPage();
    await staffLinkPage.goto(samsStaffLink);
    await expect(staffLinkPage.getByRole('heading', { name: 'Hi Sam' })).toBeVisible();
    await expect(staffLinkPage.getByText(note)).toHaveCount(0);
  });
});
