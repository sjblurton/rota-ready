import { expect, test, type Page } from '@playwright/test';
import { addDays, formatLocalDate } from '@rota-ready/shared';
import {
  expectTime,
  openJourneyPage,
  screenshotCloseUp,
  screenshotStep,
  pickTime,
  fastForwardOnceApiIsIdle,
} from './journey-page';
import {
  addRole,
  addStaffMember,
  addUnavailableDate,
  createVenue,
  logIn,
  signUpOwner,
  thisWeekShownTo,
  type Owner,
} from './seed';

const venueName = 'The Plough';
const timeZone = 'Europe/London';

test.describe.serial("A Staff Member's Unavailable every week", () => {
  let page: Page;
  let owner: Owner;
  let holiday: string;

  function susansUnavailableCell() {
    return page.getByRole('button', { name: "edit Susan Clarke's Unavailable dates" });
  }

  function susansSection() {
    return page.getByRole('region', { name: 'Susan Clarke' });
  }

  function susansList() {
    return susansSection().getByRole('list', { name: "Susan Clarke's Unavailable every week" });
  }

  function susansField(label: string) {
    return susansSection().getByLabel(label, { exact: true });
  }

  function addEveryWeekButton() {
    return susansSection().getByRole('button', { name: 'Add every week' });
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone });
    const bar = await addRole(owner, { venueId: venue.id, name: 'Bar' });
    const susan = await addStaffMember(owner, venue.id, {
      name: 'Susan Clarke',
      roleId: bar.id,
      email: 'susan@example.com',
    });
    page = await openJourneyPage(browser);
    await logIn(page, owner, venueName);
    const thisWeek = await thisWeekShownTo(page, venue.id);
    holiday = addDays(thisWeek, 21);
    await addUnavailableDate(owner, { venueId: venue.id, staffMemberId: susan.id, dates: { firstDate: holiday } });
    await page.reload();
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo });
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test("opens Susan's Unavailable section from the column, with an Every week form under her dates", async () => {
    await page.getByRole('tab', { name: 'Staff' }).click();
    await expect(susansUnavailableCell()).toHaveText(formatLocalDate(holiday));
    await susansUnavailableCell().click();
    await expect(susansSection().getByRole('heading', { name: 'Every week' })).toBeVisible();
    await expect(susansField('Days')).toHaveValue('');
    await expect(susansField('Time')).toHaveValue('all_day');
  });

  test('asks for the days before adding', async () => {
    await addEveryWeekButton().click();
    await expect(susansSection().getByText('This field is required.')).toBeVisible();
  });

  test('asks for the time when Before is chosen', async ({ browserName }, testInfo) => {
    await susansField('Days').selectOption('Monday to Friday');
    await susansField('Time').selectOption('Before a time');
    await addEveryWeekButton().click();
    await expect(susansField('Before hour')).toHaveAccessibleDescription('This field is required.');
    await screenshotCloseUp(susansSection().locator('form').last(), { name: 'every-week-form', browserName, testInfo });
  });

  test('adds Monday to Friday before 12:00, and clears the form for the next one', async () => {
    await pickTime(susansSection(), 'Before', '12:00');
    await addEveryWeekButton().click();
    await expect(susansList().getByRole('listitem')).toHaveText(['Mon–Fri before 12:00Remove']);
    await expect(susansField('Days')).toHaveValue('');
    await expect(susansField('Time')).toHaveValue('all_day');
  });

  test('offers only end times after the start when Between is chosen', async () => {
    await susansField('Days').selectOption('Saturday');
    await susansField('Time').selectOption('Between two times');
    await pickTime(susansSection(), 'From', '09:00');
    await expect(susansField('Until hour').locator('option[value="08"]')).toBeDisabled();
    await susansField('Until hour').selectOption('09');
    await expect(susansField('Until minutes')).toHaveValue('15');
    await expect(susansField('Until minutes').locator('option[value="00"]')).toBeDisabled();
  });

  test('adds Saturdays between 09:00 and 13:30', async () => {
    await pickTime(susansSection(), 'Until', '13:30');
    await addEveryWeekButton().click();
    await expect(susansList().getByRole('listitem')).toHaveText([
      'Mon–Fri before 12:00Remove',
      'Saturdays 09:00–13:30Remove',
    ]);
  });

  test('empties a midnight time when the kind changes to one that does not offer it', async () => {
    await susansField('Days').selectOption('Every day');
    await susansField('Time').selectOption('Between two times');
    await pickTime(susansSection(), 'From', '00:00');
    await susansField('Time').selectOption('After a time');
    await expectTime(susansSection(), 'After', '');
    await susansField('Time').selectOption('Between two times');
    await susansField('From hour').selectOption('');
    await pickTime(susansSection(), 'Until', '00:00');
    await susansField('Time').selectOption('Before a time');
    await expectTime(susansSection(), 'Before', '');
  });

  test('adds every day after 22:00, and lists it first', async () => {
    await susansField('Days').selectOption('Every day');
    await susansField('Time').selectOption('After a time');
    await susansField('After hour').selectOption('00');
    await expect(susansField('After minutes')).toHaveValue('15');
    await expect(susansField('After minutes').locator('option[value="00"]')).toBeDisabled();
    await pickTime(susansSection(), 'After', '22:00');
    await addEveryWeekButton().click();
    await expect(susansList().getByRole('listitem')).toHaveText([
      'Every day after 22:00Remove',
      'Mon–Fri before 12:00Remove',
      'Saturdays 09:00–13:30Remove',
    ]);
  });

  test('adds Tuesdays all day', async () => {
    await susansField('Days').selectOption('Tuesday');
    await addEveryWeekButton().click();
    await expect(susansList().getByRole('listitem')).toHaveText([
      'Every day after 22:00Remove',
      'Mon–Fri before 12:00Remove',
      'TuesdaysRemove',
      'Saturdays 09:00–13:30Remove',
    ]);
  });

  test('removes only every day after 22:00, however long Enter is held on its Remove', async () => {
    await susansList().getByRole('button', { name: 'Remove Every day after 22:00' }).focus();
    await page.keyboard.down('Enter');
    await expect(susansList().getByRole('button', { name: 'Remove Mon–Fri before 12:00' })).toBeFocused();
    await page.keyboard.down('Enter');
    await page.keyboard.up('Enter');
    await fastForwardOnceApiIsIdle(page, 0);
    await expect(susansList().getByRole('listitem')).toHaveText([
      'Mon–Fri before 12:00Remove',
      'TuesdaysRemove',
      'Saturdays 09:00–13:30Remove',
    ]);
    await expect(susansList().getByRole('button', { name: 'Remove Mon–Fri before 12:00' })).toBeFocused();
  });

  test('lets a held Tab carry on past the Remove that took focus', async () => {
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.down('Tab');
    await expect(susansList().getByRole('button', { name: 'Remove Mon–Fri before 12:00' })).toBeFocused();
    await page.keyboard.down('Tab');
    await page.keyboard.up('Tab');
    await expect(susansList().getByRole('button', { name: 'Remove Tuesdays' })).toBeFocused();
  });

  test('summarises every week before the dates in the Unavailable column once the section is closed, and starts its name with them', async () => {
    await page.getByRole('button', { name: 'Close Susan Clarke' }).click();
    const shown = `Mon–Fri before 12:00, Tuesdays, Saturdays 09:00–13:30, ${formatLocalDate(holiday)}`;
    await expect(susansUnavailableCell()).toHaveText(shown);
    await expect(susansUnavailableCell()).toHaveAccessibleName(`${shown}, edit Susan Clarke's Unavailable dates`);
  });

  test('shows each entry on its own line on hover', async ({ browserName }, testInfo) => {
    await susansUnavailableCell().hover();
    await expect(page.locator('[data-slot="tooltip-content"]')).toHaveCSS('opacity', '1');
    await expect(page.getByRole('tooltip').getByRole('listitem')).toHaveText([
      'Mon–Fri before 12:00',
      'Tuesdays',
      'Saturdays 09:00–13:30',
      formatLocalDate(holiday),
    ]);
    await screenshotCloseUp(page.locator('[data-slot="tooltip-content"]'), {
      name: 'unavailable-tooltip',
      browserName,
      testInfo,
    });
  });
});
