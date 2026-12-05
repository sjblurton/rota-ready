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
  let lastMonday: string;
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

  function calendar() {
    return page.getByRole('dialog');
  }

  function dayLabelOf(localDate: string) {
    const date = new Date(`${localDate}T12:00:00Z`);
    const part = (options: Intl.DateTimeFormatOptions) =>
      new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', ...options }).format(date);
    return new RegExp(`${part({ weekday: 'long' })}, ${part({ day: 'numeric' })} ${part({ month: 'long' })} ${part({ year: 'numeric' })}`);
  }

  async function showMonthOf(localDate: string) {
    const shown = new Date(`1 ${await calendar().getByRole('grid').getAttribute('aria-label')} UTC`);
    const target = new Date(`${localDate}T00:00:00Z`);
    const months =
      (target.getUTCFullYear() - shown.getUTCFullYear()) * 12 + target.getUTCMonth() - shown.getUTCMonth();
    const step = calendar().getByRole('button', { name: months > 0 ? /next month/i : /previous month/i });
    for (let i = 0; i < Math.abs(months); i++) await step.click();
  }

  async function pickDate(label: string, localDate: string) {
    await samsSection().getByLabel(label).click();
    await showMonthOf(localDate);
    await calendar().getByRole('button', { name: dayLabelOf(localDate) }).click();
    await expect(calendar()).toHaveCount(0);
  }

  function tooltipBox() {
    return page.locator('[data-slot="tooltip-content"]');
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
    lastMonday = addDays(thisWeek, -7);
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

  test('shows the chosen first date in the local format', async () => {
    await pickDate('First date', holidayStart);
    await expect(samsSection().getByLabel('First date')).toHaveText(formatLocalDate(holidayStart, { withYear: true }));
  });

  test('will not let the last date be before the first', async () => {
    await samsSection().getByLabel('Last date (optional)').click();
    await expect(calendar().getByRole('button', { name: dayLabelOf(addDays(holidayStart, -1)) })).toBeDisabled();
    await expect(calendar().getByRole('button', { name: dayLabelOf(holidayStart) })).toBeEnabled();
    await page.keyboard.press('Escape');
    await expect(samsSection().getByLabel('Last date (optional)')).toBeFocused();
  });

  test('adds a holiday with a note, and clears the form for the next one', async () => {
    await pickDate('Last date (optional)', holidayEnd);
    await samsSection().getByLabel('Note (optional)').fill(note);
    await samsSection().getByRole('button', { name: 'Add dates' }).click();
    await expect(samsList().getByRole('listitem')).toHaveText([`${holiday}${note}Remove`]);
    await expect(samsSection().getByLabel('First date')).toHaveText('Pick a date');
  });

  test('adds a single day without a note', async () => {
    await pickDate('First date', dentist);
    await samsSection().getByRole('button', { name: 'Add dates' }).click();
    await expect(samsList().getByRole('listitem')).toHaveText([
      `${holiday}${note}Remove`,
      `${formatLocalDate(dentist)}Remove`,
    ]);
  });

  test('adds a day that has already passed, and lists it first', async () => {
    await pickDate('First date', lastMonday);
    await samsSection().getByRole('button', { name: 'Add dates' }).click();
    await expect(samsList().getByRole('listitem')).toHaveText([
      `${formatLocalDate(lastMonday)}Remove`,
      `${holiday}${note}Remove`,
      `${formatLocalDate(dentist)}Remove`,
    ]);
  });

  test('shows the dates still to come in the Unavailable column once the section is closed', async () => {
    await page.getByRole('button', { name: 'Close Sam Jones' }).click();
    await expect(samsUnavailableCell()).toHaveText(`${holiday}, ${formatLocalDate(dentist)}`);
  });

  test('shows the full list with the note on hover', async () => {
    await samsUnavailableCell().hover();
    await expect(tooltipBox()).toHaveCSS('opacity', '1');
    await expect(page.getByRole('tooltip')).toHaveText(`${holiday} (${note})${formatLocalDate(dentist)}`);
  });

  test('shows the full list on keyboard focus too', async () => {
    await page.mouse.move(0, 0, { steps: 5 });
    await expect(tooltipBox()).toHaveCount(0);
    await samsUnavailableCell().focus();
    await expect(tooltipBox()).toHaveCSS('opacity', '1');
    await expect(page.getByRole('tooltip')).toHaveText(`${holiday} (${note})${formatLocalDate(dentist)}`);
  });

  test('removes the single day', async () => {
    await samsUnavailableCell().click();
    await samsList().getByRole('button', { name: `Remove ${formatLocalDate(dentist)}` }).click();
    await expect(samsList().getByRole('listitem')).toHaveText([`${formatLocalDate(lastMonday)}Remove`, `${holiday}${note}Remove`]);
  });

  test('removes the day that has passed', async () => {
    await samsList().getByRole('button', { name: `Remove ${formatLocalDate(lastMonday)}` }).click();
    await expect(samsList().getByRole('listitem')).toHaveText([`${holiday}${note}Remove`]);
  });

  test('never shows Sam the note on his Staff Link', async () => {
    const staffLinkPage = await privateWindow.newPage();
    await staffLinkPage.goto(samsStaffLink);
    await expect(staffLinkPage.getByRole('heading', { name: 'Hi Sam' })).toBeVisible();
    await expect(staffLinkPage.getByText(note)).toHaveCount(0);
  });
});
