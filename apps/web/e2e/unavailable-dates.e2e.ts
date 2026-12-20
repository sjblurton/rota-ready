import { expect, test, type BrowserContext, type Locator, type Page } from '@playwright/test';
import { addDays, formatLocalDate } from '@rota-ready/shared';
import {
  calendarOf,
  dayLabelOf,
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

const venueName = 'The Wheatsheaf';
const timeZone = 'Europe/London';
const note = 'Two weeks in Spain';

async function addAriaInvalidCopyOf(picker: Locator) {
  const reference = picker.page().locator('[data-reference-picker]');
  await picker.evaluate((element) => {
    const copy = document.createElement('button');
    const classNames = (element.getAttribute('class') ?? '').split(' ');
    copy.setAttribute(
      'class',
      classNames.filter((name) => !/^(dark:)?(focus-visible:)?(border|ring)-destructive/.test(name)).join(' '),
    );
    copy.setAttribute('aria-invalid', 'true');
    copy.dataset.referencePicker = '';
    element.after(copy);
  });
  return reference;
}

function settledLookOf(element: Locator) {
  return element.evaluate(async (node) => {
    await Promise.all(node.getAnimations().map((animation) => animation.finished));
    const style = getComputedStyle(node);
    return `${style.borderColor} | ${style.boxShadow}`;
  });
}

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

  test("opens Sam's Unavailable section from the column, ready for the first date", async () => {
    await samsUnavailableCell().click();
    await expect(samsSection().getByLabel('First date')).toBeFocused();
  });

  for (const colourScheme of ['light', 'dark'] as const) {
    test(`keeps the red border and ring on the focused First date after adding no date, in ${colourScheme} mode`, async () => {
      await page.evaluate(
        (isDark) => document.documentElement.classList.toggle('dark', isDark),
        colourScheme === 'dark',
      );
      const firstDate = samsSection().getByLabel('First date');
      await firstDate.focus();
      await page.keyboard.press('Tab');
      await page.keyboard.press('Tab');
      await page.keyboard.press('Tab');
      await page.keyboard.press('Enter');
      await expect(firstDate).toBeFocused();
      await expect(samsSection().getByText('Pick a date', { exact: true }).first()).toBeVisible();

      const reference = await addAriaInvalidCopyOf(firstDate);
      await reference.focus();
      const expected = await settledLookOf(reference);
      await reference.evaluate((node) => node.remove());
      await firstDate.blur();
      await firstDate.focus();
      expect(await settledLookOf(firstDate)).toBe(expected);
      await page.evaluate(() => document.documentElement.classList.remove('dark'));
    });
  }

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

  test('shows the full list on keyboard focus too', async () => {
    await page.mouse.move(0, 0, { steps: 5 });
    await expect(tooltipBox()).toHaveCount(0);
    await samsUnavailableCell().focus();
    await expect(tooltipBox()).toHaveCSS('opacity', '1');
    await expect(page.getByRole('tooltip')).toHaveText(`${holiday} (${note})${formatLocalDate(dentist)}`);
  });

  test('removes the single day', async () => {
    await samsUnavailableCell().click();
    await samsList()
      .getByRole('button', { name: `Remove ${formatLocalDate(dentist)}` })
      .click();
    await expect(samsList().getByRole('listitem')).toHaveText([
      `${formatLocalDate(lastMonday)}Remove`,
      `${holiday}${note}Remove`,
    ]);
  });

  test('removes the day that has passed', async () => {
    await samsList()
      .getByRole('button', { name: `Remove ${formatLocalDate(lastMonday)}` })
      .click();
    await expect(samsList().getByRole('listitem')).toHaveText([`${holiday}${note}Remove`]);
  });

  test('never shows Sam the note on his Staff Link', async () => {
    const staffLinkPage = await openPageIn(privateWindow);
    await staffLinkPage.goto(samsStaffLink);
    await expect(staffLinkPage.getByRole('heading', { name: 'Hi Sam' })).toBeVisible();
    await expect(staffLinkPage.getByText(note)).toHaveCount(0);
  });
});
