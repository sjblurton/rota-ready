import { addDays, formatLocalDate } from '@rota-ready/shared';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { openJourneyPage, phoneOptions, pickTime, screenshotCloseUp, screenshotStep } from './journey-page';
import {
  addRole,
  addStaffMember,
  createVenue,
  logIn,
  setOpeningHours,
  signUpOwner,
  thisWeekShownTo,
  type Owner,
} from './seed';

const venueName = 'The Lamb';
const staffName = 'Priya Shah';

async function bottomOf(dialog: Locator, name: string) {
  const footer = dialog.locator('[data-slot="dialog-footer"]');
  const box = await footer.getByRole('button', { name, exact: true }).boundingBox();
  return Math.round((box?.y ?? 0) + (box?.height ?? 0));
}

test.describe.serial('Adding Shifts and a Role from the form on a phone', () => {
  let page: Page;
  let owner: Owner;
  let week: string;

  function addShiftDialog() {
    return page.getByRole('dialog', { name: 'Add a Shift' });
  }

  async function expectPinnedButtons(dialog: Locator, submit: string) {
    const screenHeight = page.viewportSize()?.height ?? 0;
    await expect.poll(() => bottomOf(dialog, submit)).toBeGreaterThan(screenHeight - 40);
    await expect(dialog.getByRole('button', { name: 'Cancel' })).toHaveCount(0);
  }

  function shiftButton(times: string, date = week) {
    const day = formatLocalDate(date);
    return page.getByRole('button', { name: new RegExp(`^Edit ${staffName}'s Shift on ${day}, ${times}`) });
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone: 'Europe/London' });
    const role = await addRole(owner, { venueId: venue.id, name: 'Bartender' });
    await addStaffMember(owner, venue.id, { name: staffName, roleId: role.id });
    await setOpeningHours(owner, venue.id, {
      weekdays: [1, 2, 3, 4, 5, 6, 7],
      periods: [{ opensAt: '09:00', closesAt: '22:00' }],
    });
    page = await openJourneyPage(browser, phoneOptions(browser));
    await logIn(page, owner, venueName);
    week = addDays(await thisWeekShownTo(page, venue.id), 7);
    await page.goto(`/venues/${venue.id}/rota/${week}`);
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo, viewportOnly: true });
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test('pins Add Shift at the bottom of the screen, with no Cancel', async ({ browserName }, testInfo) => {
    const day = formatLocalDate(week);
    await page.getByRole('button', { name: new RegExp(`^Add Shift for ${staffName}, ${day}`) }).click();
    await expectPinnedButtons(addShiftDialog(), 'Add Shift');
    await screenshotCloseUp(addShiftDialog(), { name: 'add-shift', browserName, testInfo });
  });

  test('adds a Role from the form, over the Shift being added', async ({ browserName }, testInfo) => {
    await addShiftDialog().getByLabel('Role', { exact: true }).selectOption({ label: 'New Role…' });
    const newRole = page.getByRole('dialog', { name: 'New Role' });
    await expectPinnedButtons(newRole, 'Add Role');
    await newRole.getByLabel('Name').fill('Cellar');
    await screenshotCloseUp(newRole, { name: 'new-role', browserName, testInfo });
    await newRole.getByRole('button', { name: 'Add Role' }).click();
    await expect(newRole).toHaveCount(0);
    await expect(addShiftDialog().getByLabel('Role', { exact: true }).locator('option:checked')).toHaveText('Cellar');
  });

  test('adds the Shift with that Role', async () => {
    await pickTime(addShiftDialog(), 'Start', '09:00');
    await pickTime(addShiftDialog(), 'End', '12:00');
    await addShiftDialog().getByRole('button', { name: 'Add Shift' }).click();
    await expect(addShiftDialog()).toHaveCount(0);
    await expect(shiftButton('09:00–12:00')).toBeVisible();
  });

  test('adds another Shift on the same day, with the buttons pinned', async ({ browserName }, testInfo) => {
    await shiftButton('09:00–12:00').click();
    await page.getByRole('dialog', { name: 'Edit Shift' }).getByRole('button', { name: 'Add another' }).click();
    await expectPinnedButtons(addShiftDialog(), 'Add Shift');
    await screenshotCloseUp(addShiftDialog(), { name: 'add-another', browserName, testInfo });
    await pickTime(addShiftDialog(), 'Start', '17:00');
    await pickTime(addShiftDialog(), 'End', '22:00');
    await addShiftDialog().getByRole('button', { name: 'Add Shift' }).click();
    await expect(addShiftDialog()).toHaveCount(0);
    await expect(shiftButton('17:00–22:00')).toBeVisible();
  });

  async function addShiftOn(date: string) {
    const day = formatLocalDate(date);
    await page.getByRole('button', { name: new RegExp(`^Add Shift for ${staffName}, ${day}`) }).click();
  }

  async function addRecentTime(name: string) {
    const chip = addShiftDialog().getByRole('button', { name, exact: true });
    await chip.click();
    await expect(chip).toHaveAttribute('aria-pressed', 'true');
    await addShiftDialog().getByRole('button', { name: 'Add Shift' }).click();
    await expect(addShiftDialog()).toHaveCount(0);
  }

  test('adds a Shift by tapping a recent time', async ({ browserName }, testInfo) => {
    await addShiftOn(addDays(week, 1));
    await expect(addShiftDialog().getByRole('group', { name: "Priya's recent times" })).toBeVisible();
    await screenshotCloseUp(addShiftDialog(), { name: 'recent-times', browserName, testInfo });
    await addRecentTime('09:00 to 12:00');
    await expect(shiftButton('09:00–12:00', addDays(week, 1))).toBeVisible();
  });

  test('adds an Until Close Shift by tapping the time to close', async () => {
    await addShiftOn(addDays(week, 2));
    await addRecentTime('17:00 to close (23:00)');
    await expect(shiftButton('17:00–close', addDays(week, 2))).toBeVisible();
  });
});
