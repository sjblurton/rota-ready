import { expect, test, type Locator, type Page } from '@playwright/test';
import { addDays, formatLocalDate } from '@rota-ready/shared';
import { openJourneyPage, pickTime, screenshotStep } from './journey-page';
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

const venueName = 'The Keyboard';
const timeZone = 'Europe/London';

test.describe.serial('Typing an hour', () => {
  let page: Page;
  let owner: Owner;
  let week: string;
  let dialog: Locator;

  const startHour = () => dialog.getByLabel('Start hour');
  const endHour = () => dialog.getByLabel('End hour');
  const endMinutes = () => dialog.getByLabel('End minutes');

  async function typeInto(box: Locator, digits: string) {
    await box.focus();
    await page.keyboard.type(digits);
  }

  async function leave(box: Locator) {
    await box.blur();
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone });
    const chef = await addRole(owner, { venueId: venue.id, name: 'Chef' });
    const sam = await addStaffMember(owner, venue.id, { name: 'Sam Jones', roleId: chef.id });
    page = await openJourneyPage(browser);
    await logIn(page, owner, venueName);
    week = addDays(await thisWeekShownTo(page, venue.id), 14);
    await addShift(owner, venue, { staffMemberId: sam.id, date: week, startTime: '09:00', endTime: '12:00' });
    await addShift(owner, venue, { staffMemberId: sam.id, date: week, startTime: '18:00', endTime: '23:00' });
    await page.goto(`/venues/${venue.id}/rota/${week}`);
    await page.getByRole('button', { name: `Add Shift for Sam Jones, ${formatLocalDate(addDays(week, 1))}` }).click();
    dialog = page.getByRole('dialog', { name: 'Add a Shift' });
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo });
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test('keeps the End while the first digit of a new Start would equal it', async () => {
    await pickTime(dialog, 'Start', '17:00');
    await pickTime(dialog, 'End', '01:00');
    await typeInto(startHour(), '18');
    await expect(startHour()).toHaveValue('18');
    await expect(endHour()).toHaveValue('01');
    await leave(startHour());
  });

  test('takes an End hour of 17 and then 22, leaving the minutes alone', async () => {
    for (const hour of ['17', '22']) {
      await typeInto(endHour(), hour);
      await expect(endHour()).toHaveValue(hour);
      await expect(endMinutes()).toHaveValue('00');
      await leave(endHour());
    }
  });

  test('takes the hour alone from four digits typed in a row', async () => {
    await typeInto(endHour(), '2230');
    await expect(endHour()).toHaveValue('22');
    await expect(endMinutes()).toHaveValue('00');
    await leave(endHour());
  });

  test('saves a digit that cannot start a two-digit hour at once, and ignores the digits after it', async () => {
    await typeInto(endHour(), '930');
    await expect(endHour()).toHaveValue('09', { timeout: 500 });
    await leave(endHour());
  });

  test('saves a held digit once no second digit comes', async () => {
    await typeInto(endHour(), '2');
    await expect(endHour()).toHaveValue('09', { timeout: 500 });
    await expect(endHour()).toHaveValue('02');
    await leave(endHour());
  });

  test('saves a held digit when the box loses focus', async () => {
    await typeInto(endHour(), '1');
    await leave(endHour());
    await expect(endHour()).toHaveValue('01', { timeout: 500 });
  });

  test('saves a held digit when the Shift is saved', async () => {
    await pickTime(dialog, 'Start', '09:00');
    await typeInto(endHour(), '1');
    await dialog.getByRole('button', { name: 'Add Shift' }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page.getByRole('table')).toContainText('09:00–01:00');
  });

  test('leaves the End as it was when the typed hour cannot be picked', async () => {
    await page.getByRole('button', { name: `Edit Sam Jones's Shift on ${formatLocalDate(week)}, 09:00–12:00` }).click();
    dialog = page.getByRole('dialog', { name: 'Edit Shift' });
    await typeInto(endHour(), '19');
    await leave(endHour());
    await expect(endHour()).toHaveValue('12');
    await expect(endMinutes()).toHaveValue('00');
  });
});
