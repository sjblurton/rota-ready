import { expect, test, type Page } from '@playwright/test';
import { addDays, formatLocalDate } from '@rota-ready/shared';
import { openJourneyPage, pickDate, screenshotCloseUp, screenshotStep, pickTime } from './journey-page';
import {
  addRole,
  addShift,
  addStaffMember,
  createVenue,
  logIn,
  signUpOwner,
  thisWeekShownTo,
  type Owner,
  weekHeadingName,
} from './seed';

const venueName = 'The Swan';
const timeZone = 'Europe/London';

test.describe.serial('Unavailable time that clashes with Shifts', () => {
  let page: Page;
  let owner: Owner;
  let plannedWeek: string;
  let shiftDay: string;
  let secondDay: string;
  let dayAfterHoliday: string;

  function susansSection() {
    return page.getByRole('region', { name: 'Susan Clarke' });
  }

  function clashList() {
    return susansSection().getByRole('status').filter({ hasText: 'while Unavailable' });
  }

  function addShiftButton(day: string) {
    return page.getByRole('button', { name: `Add Shift for Susan Clarke, ${formatLocalDate(day)}` });
  }

  function addShiftDialog() {
    return page.getByRole('dialog', { name: 'Add a Shift' });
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
    plannedWeek = addDays(await thisWeekShownTo(page, venue.id), 14);
    shiftDay = addDays(plannedWeek, 1);
    secondDay = addDays(plannedWeek, 2);
    dayAfterHoliday = addDays(plannedWeek, 4);
    await addShift(owner, venue, { staffMemberId: susan.id, date: shiftDay, startTime: '09:00', endTime: '17:00' });
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo });
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test('saves a holiday over Susan’s Shift, and lists the Shift as a link', async ({ browserName }, testInfo) => {
    await page.getByRole('tab', { name: 'Staff' }).click();
    await page.getByRole('button', { name: "edit Susan Clarke's Unavailable dates" }).click();
    await pickDate(susansSection().getByLabel('First date'), shiftDay);
    await pickDate(susansSection().getByLabel('Last date (optional)'), addDays(shiftDay, 2));
    await susansSection().getByRole('button', { name: 'Add dates' }).click();
    await expect(clashList()).toContainText('Susan Clarke has 1 Shift while Unavailable.');
    await expect(clashList().getByRole('link')).toHaveText(`${formatLocalDate(shiftDay)}, 09:00–17:00`);
    await screenshotCloseUp(clashList(), { name: 'clash-list', browserName, testInfo });
  });

  test('opens the Shift’s Week from the link', async () => {
    await clashList().getByRole('link').click();
    await expect(page.getByRole('heading', { name: weekHeadingName(plannedWeek) })).toBeVisible();
  });

  test('warns in the Add a Shift dialog that Susan is Unavailable that day', async ({ browserName }, testInfo) => {
    await addShiftButton(secondDay).click();
    await addShiftDialog().locator('[data-shift-warnings]').getByRole('button', { expanded: false }).click();
    await expect(addShiftDialog().locator('[data-shift-warnings]')).toContainText(
      `Susan Clarke is Unavailable on ${formatLocalDate(secondDay)}`,
    );
    await screenshotCloseUp(addShiftDialog(), { name: 'unavailable-warning', browserName, testInfo });
  });

  test('still saves the Shift', async () => {
    await pickTime(addShiftDialog(), 'Start', '10:00');
    await pickTime(addShiftDialog(), 'End', '16:00');
    await addShiftDialog().getByRole('button', { name: 'Add Shift' }).click();
    await expect(addShiftDialog()).toHaveCount(0);
    await expect(
      page.getByRole('button', { name: `Edit Susan Clarke's Shift on ${formatLocalDate(secondDay)}, 10:00–16:00` }),
    ).toBeVisible();
  });

  test('warns in the Edit Shift dialog too', async () => {
    await page
      .getByRole('button', { name: `Edit Susan Clarke's Shift on ${formatLocalDate(secondDay)}, 10:00–16:00` })
      .click();
    const editDialog = page.getByRole('dialog', { name: 'Edit Shift' });
    await expect(editDialog.locator('[data-shift-warnings]')).toContainText(
      `Susan Clarke is Unavailable on ${formatLocalDate(secondDay)}`,
    );
    await editDialog.getByRole('button', { name: 'Cancel' }).click();
  });

  test('gives no warning on a day after the holiday', async () => {
    await addShiftButton(dayAfterHoliday).click();
    await expect(addShiftDialog().getByRole('heading', { name: 'Add a Shift' })).toBeVisible();
    await expect(addShiftDialog().locator('[data-shift-warnings]')).toHaveCount(0);
    await addShiftDialog().getByRole('button', { name: 'Cancel' }).click();
  });
});
