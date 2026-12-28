import { expect, test, type Page } from '@playwright/test';
import { addDays } from '@rota-ready/shared';
import { openJourneyPage, pickTime, screenshotCloseUp, screenshotStep } from './journey-page';
import { resizeWindow } from './resize-window';
import {
  addRole,
  addShift,
  addStaffMember,
  createVenue,
  logIn,
  publishWeek,
  roleNamed,
  setOpeningHours,
  signUpOwner,
  staffMemberNamed,
  thisWeekShownTo,
  type Owner,
} from './seed';

const venueName = "The Nag's Head";
const timeZone = 'Europe/London';

test.describe.serial('the first steps of a new Venue', () => {
  let owner: Owner;
  let page: Page;
  let venue: { id: string; timeZone: string };

  function list() {
    return page.getByRole('region', { name: 'Get your first Rota out' });
  }

  function step(name: string) {
    return list().getByRole('listitem').filter({ hasText: name }).locator('a, button');
  }

  function dialog(name: string) {
    return page.getByRole('dialog', { name, exact: true });
  }

  async function backToSettings() {
    await page.getByRole('tab', { name: 'Settings' }).click();
    await expect(list()).toBeVisible();
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    venue = await createVenue(owner, { name: venueName, timeZone });
    page = await openJourneyPage(browser);
    await logIn(page, owner, venueName);
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo });
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test('lists four steps above the Settings cards on a computer, none ticked', async ({ browserName }, testInfo) => {
    await expect(list()).toContainText('0 of 4');
    await expect(list().getByRole('listitem')).toHaveText([
      'Opening Hours, to do',
      'Roles, to do',
      'Staff, to do',
      'First Week, to do',
    ]);
    await screenshotCloseUp(list(), { name: 'computer-new', browserName, testInfo });
  });

  test("shows the Venue's name, not Main, when no day has Opening Hours on a phone", async ({
    browserName,
  }, testInfo) => {
    await resizeWindow(page, { width: 390, height: 844 });
    await expect(page.getByRole('button', { name: /^Opening Hours The/ })).toContainText(
      `${venueName} has no Opening Hours`,
    );
    await screenshotCloseUp(list(), { name: 'phone-new', browserName, testInfo });
  });

  test('opens Opening Hours from its step, and Back returns to the step', async () => {
    await step('Opening Hours').click();
    await expect(dialog('Opening Hours').getByRole('list', { name: 'Opening Hours' })).toBeVisible();
    await dialog('Opening Hours').getByRole('button', { name: 'Back' }).click();
    await expect(dialog('Opening Hours')).toHaveCount(0);
    await expect(step('Opening Hours')).toBeFocused();
  });

  test('ticks Roles once a Role is added from the button under the list', async () => {
    await setOpeningHours(owner, venue.id, { weekdays: [2], periods: [{ opensAt: '12:00', closesAt: '22:00' }] });
    await page.reload();
    await list().getByRole('button', { name: 'Add Roles' }).click();
    await dialog('Roles').getByRole('button', { name: 'Add a Role' }).click();
    await dialog('Add a Role').getByRole('textbox').fill('Chef');
    await dialog('Add a Role').getByRole('button', { name: 'Add Role' }).click();
    await expect(dialog('Add a Role')).toHaveCount(0);
    await dialog('Roles').getByRole('button', { name: 'Back' }).click();
    await expect(list()).toContainText('2 of 4');
    await expect(list().getByRole('button', { name: /^Roles ?, done$/ })).toBeVisible();
  });

  test('moves focus to the Roles row, as the button that opened Roles now goes to Staff', async () => {
    await expect(list().getByRole('link', { name: 'Add staff' })).toBeVisible();
    await expect(list().getByRole('button', { name: /^Roles ?, done$/ })).toBeFocused();
  });

  test('opens the Staff tab from the Staff step, and ticks it once someone is added', async () => {
    await step('Staff').click();
    await expect(page).toHaveURL(/\/staff$/);
    const chef = await roleNamed(owner, { venueId: venue.id, name: 'Chef' });
    await addStaffMember(owner, venue.id, { name: 'Priya Shah', roleId: chef.id });
    await page.reload();
    await backToSettings();
    await expect(list()).toContainText('3 of 4');
  });

  test('opens the Rota from the First Week step', async () => {
    await list().getByRole('link', { name: 'Build your first Week' }).click();
    await expect(page).toHaveURL(/\/rota\/\d{4}-\d{2}-\d{2}$/);
  });

  test('takes the list away once a Week is Published', async ({ browserName }, testInfo) => {
    await page.getByRole('tab', { name: 'Settings' }).click();
    await expect(list()).toContainText('3 of 4');
    await screenshotCloseUp(list(), { name: 'phone-three-done', browserName, testInfo });
    const nextWeek = addDays(await thisWeekShownTo(page, venue.id), 7);
    const { id: staffMemberId } = await staffMemberNamed(owner, { venueId: venue.id, name: 'Priya Shah' });
    await addShift(owner, venue, { staffMemberId, date: nextWeek, startTime: '12:00', endTime: '20:00' });
    await publishWeek(owner, { venueId: venue.id, weekStart: nextWeek });
    const answered = page.waitForResponse((response) => response.url().endsWith('/published-week'));
    await page.getByRole('tab', { name: 'Settings' }).click();
    await answered;
    await expect(page.getByRole('list', { name: 'Settings' })).toBeVisible();
    await expect(list()).toHaveCount(0);
  });
});

test.describe.serial('finishing the last first step in its dialog', () => {
  let owner: Owner;
  let page: Page;

  function dialog(name: string) {
    return page.getByRole('dialog', { name, exact: true });
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone });
    const chef = await addRole(owner, { venueId: venue.id, name: 'Chef' });
    const sam = await addStaffMember(owner, venue.id, { name: 'Sam Jones', roleId: chef.id });
    await addShift(owner, venue, { staffMemberId: sam.id, date: '2027-09-07', startTime: '12:00', endTime: '20:00' });
    await publishWeek(owner, { venueId: venue.id, weekStart: '2027-09-06' });
    page = await openJourneyPage(browser);
    await logIn(page, owner, venueName);
    await page.getByRole('tab', { name: 'Settings' }).click();
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo });
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test('takes the list away on closing Opening Hours, and moves focus to Settings', async () => {
    const list = page.getByRole('region', { name: 'Get your first Rota out' });
    await list.getByRole('button', { name: 'Set Opening Hours' }).click();
    await dialog('Opening Hours')
      .getByRole('button', { name: /^Tuesday/ })
      .click();
    await dialog('Tuesday').getByRole('button', { name: 'Add opening period' }).click();
    const period = dialog('Tuesday').getByRole('group', { name: 'Opening period 1' });
    await pickTime(period, 'Opens', '12:00');
    await pickTime(period, 'Closes', '22:00');
    await dialog('Tuesday').getByRole('button', { name: 'Save' }).click();
    await expect(dialog('Tuesday')).toHaveCount(0);
    await dialog('Opening Hours').getByRole('button', { name: 'Close', exact: true }).click();
    await expect(list).toHaveCount(0);
    await expect(page.getByRole('group', { name: 'Settings', exact: true })).toBeFocused();
  });
});
