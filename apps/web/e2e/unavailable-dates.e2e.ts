import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { addDays, formatLocalDate } from '@rota-ready/shared';
import {
  calendarOf,
  dayLabelOf,
  fastForwardOnceApiIsIdle,
  openJourneyPage,
  openPageIn,
  pickDate,
  screenshotStep,
  phoneOptions,
} from './journey-page';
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
import { resizeWindow } from './resize-window';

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
    return page.getByRole('button', { name: "edit Sam Jones's Unavailable dates" });
  }

  function samsSection() {
    return page.getByRole('region', { name: 'Sam Jones' });
  }

  function samsList() {
    return samsSection().getByRole('list', { name: "Sam Jones's Unavailable dates" });
  }

  function calendar() {
    return calendarOf(page);
  }

  function tooltipBox() {
    return page.locator('[data-slot="tooltip-content"]');
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone });
    const chef = await addRole(owner, { venueId: venue.id, name: 'Chef' });
    const sam = await addStaffMember(owner, venue.id, { name: 'Sam Jones', roleId: chef.id, email: 'sam@example.com' });
    samsStaffLink = await staffLinkOf(owner, { venueId: venue.id, staffMemberId: sam.id });
    page = await openJourneyPage(browser);
    privateWindow = await browser.newContext(phoneOptions(browser));
    await logIn(page, owner, venueName);
    const thisWeek = await thisWeekShownTo(page, venue.id);
    holidayStart = addDays(thisWeek, 28);
    holidayEnd = addDays(thisWeek, 34);
    dentist = addDays(thisWeek, 60);
    lastMonday = addDays(thisWeek, -7);
    holiday = `${formatLocalDate(holidayStart)} – ${formatLocalDate(holidayEnd)}`;
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo });
  });

  test.afterAll(async () => {
    await page.close();
    await privateWindow.close();
    await owner.api.dispose();
  });

  test('shows no Unavailable dates for Sam yet', async () => {
    await page.getByRole('tab', { name: 'Staff' }).click();
    await expect(page.getByRole('columnheader', { name: 'Unavailable' })).toBeVisible();
    await expect(samsUnavailableCell()).toHaveAccessibleName("None, edit Sam Jones's Unavailable dates");
  });

  test('keeps a plain button, with no tooltip wiring, while Sam has no Unavailable dates, even on focus', async () => {
    await samsUnavailableCell().focus();
    await expect(samsUnavailableCell()).not.toHaveAttribute('aria-describedby', /.*/);
    await expect(samsUnavailableCell()).not.toHaveAttribute('data-state', /.*/);
  });

  test("opens Sam's Unavailable section from the column, ready for the first date", async () => {
    await samsUnavailableCell().click();
    await expect(samsSection().getByLabel('First date')).toBeFocused();
  });

  test('shows the chosen first date in the local format', async () => {
    await pickDate(samsSection().getByLabel('First date'), holidayStart);
    await expect(samsSection().getByLabel('First date')).toHaveText(formatLocalDate(holidayStart, { withYear: true }));
  });

  test('will not let the last date be before the first', async () => {
    await samsSection().getByLabel('Last date (optional)').click();
    const dayBeforeHoliday = addDays(holidayStart, -1);
    await expect(calendar().getByRole('button', { name: dayLabelOf(dayBeforeHoliday) })).toBeDisabled();
    await expect(calendar().getByRole('button', { name: dayLabelOf(holidayStart) })).toBeEnabled();
    await page.keyboard.press('Escape');
    await expect(samsSection().getByLabel('Last date (optional)')).toBeFocused();
  });

  test('adds a holiday with a note, and clears the form for the next one', async () => {
    await pickDate(samsSection().getByLabel('Last date (optional)'), holidayEnd);
    await samsSection().getByLabel('Note (optional)').fill(note);
    await samsSection().getByRole('button', { name: 'Add dates' }).click();
    await expect(samsList().getByRole('listitem')).toHaveText([`${holiday}${note}Remove`]);
    await expect(samsSection().getByLabel('First date')).toHaveText('Pick a date');
  });

  test('adds a single day without a note', async () => {
    await pickDate(samsSection().getByLabel('First date'), dentist);
    await samsSection().getByRole('button', { name: 'Add dates' }).click();
    await expect(samsList().getByRole('listitem')).toHaveText([
      `${holiday}${note}Remove`,
      `${formatLocalDate(dentist)}Remove`,
    ]);
  });

  test('adds a day that has already passed, and lists it first', async () => {
    await pickDate(samsSection().getByLabel('First date'), lastMonday);
    await samsSection().getByRole('button', { name: 'Add dates' }).click();
    await expect(samsList().getByRole('listitem')).toHaveText([
      `${formatLocalDate(lastMonday)}Remove`,
      `${holiday}${note}Remove`,
      `${formatLocalDate(dentist)}Remove`,
    ]);
  });

  test('shows the dates still to come in the Unavailable column once the section is closed', async () => {
    await page.getByRole('button', { name: 'Close Sam Jones' }).click();
    await expect(samsUnavailableCell()).toHaveAccessibleName(
      `${holiday}, ${formatLocalDate(dentist)}, edit Sam Jones's Unavailable dates`,
    );
  });

  test('shows the full list with the note on hover', async () => {
    await samsUnavailableCell().hover();
    await expect(tooltipBox()).toHaveCSS('opacity', '1');
    await expect(page.getByRole('tooltip')).toHaveText(`${holiday} (${note})${formatLocalDate(dentist)}`);
  });

  test('shows the full list when Tab reaches the cell below the window', async () => {
    await page.mouse.move(0, 0, { steps: 5 });
    await expect(tooltipBox()).toHaveCount(0);
    await resizeWindow(page, { width: 1280, height: 200 });
    await samsUnavailableCell().focus();
    await page.keyboard.press('Shift+Tab');
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(samsUnavailableCell()).not.toBeInViewport();
    await page.keyboard.press('Tab');
    await expect(samsUnavailableCell()).toBeInViewport();
    await twoFrames();
    await expect(samsUnavailableCell()).toHaveAttribute('data-state', 'instant-open');
    await expect(page.getByRole('tooltip')).toHaveText(`${holiday} (${note})${formatLocalDate(dentist)}`);
    await resizeWindow(page, { width: 1280, height: 720 });
  });

  test('removes only the single day, however long Enter is held on its Remove', async () => {
    await samsUnavailableCell().click();
    await samsList()
      .getByRole('button', { name: `Remove ${formatLocalDate(dentist)}` })
      .focus();
    await page.keyboard.down('Enter');
    await expect(samsList().getByRole('button', { name: `Remove ${holiday}` })).toBeFocused();
    await page.keyboard.down('Enter');
    await page.keyboard.up('Enter');
    await fastForwardOnceApiIsIdle(page, 0);
    await expect(samsList().getByRole('listitem')).toHaveText([
      `${formatLocalDate(lastMonday)}Remove`,
      `${holiday}${note}Remove`,
    ]);
    await expect(samsList().getByRole('button', { name: `Remove ${holiday}` })).toBeFocused();
  });

  test('removes the day that has passed', async () => {
    await samsList()
      .getByRole('button', { name: `Remove ${formatLocalDate(lastMonday)}` })
      .click();
    await expect(samsList().getByRole('listitem')).toHaveText([`${holiday}${note}Remove`]);
    await expect(samsList().getByRole('button', { name: `Remove ${holiday}` })).toBeFocused();
  });

  test('never shows Sam the note on his Staff Link', async () => {
    const staffLinkPage = await openPageIn(privateWindow);
    await staffLinkPage.goto(samsStaffLink);
    await expect(staffLinkPage.getByRole('heading', { name: 'Hi Sam' })).toBeVisible();
    await expect(staffLinkPage.getByText(note)).toHaveCount(0);
  });

  test('moves focus to the section heading when the last date is removed', async () => {
    await samsList()
      .getByRole('button', { name: `Remove ${holiday}` })
      .click();
    await expect(samsList()).toHaveCount(0);
    await expect(samsSection().getByRole('heading', { name: 'On dates' })).toBeFocused();
  });

  function twoFrames() {
    return page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  }
});
