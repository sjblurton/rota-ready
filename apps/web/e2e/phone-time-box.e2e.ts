import { addDays, formatLocalDate } from '@rota-ready/shared';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { expectTime, openPageIn, pickTime, screenshotCloseUp, screenshotStep } from './journey-page';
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

const venueName = 'The Mill';
const staffName = 'Sam Early';
const phone390 = { width: 390, height: 844 };

test.describe.serial('Picking a Shift’s times by hour and minutes on a phone', () => {
  let context: BrowserContext;
  let page: Page;
  let owner: Owner;
  let venueId: string;
  let week: string;

  async function openAddShift(offset = 0) {
    await page.goto(`/venues/${venueId}/rota/${week}`);
    const day = formatLocalDate(addDays(week, offset));
    await page.getByRole('button', { name: new RegExp(`^Add Shift for ${staffName}, ${day}`) }).click();
    const dialog = page.getByRole('dialog', { name: 'Add a Shift' });
    await expect(dialog).toBeVisible();
    return dialog;
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone: 'Europe/London' });
    venueId = venue.id;
    const role = await addRole(owner, { venueId, name: 'Cook' });
    const staffMember = await addStaffMember(owner, venueId, { name: staffName, roleId: role.id });
    context = await browser.newContext({ viewport: phone390, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
    page = await openPageIn(context);
    await logIn(page, owner, venueName);
    week = addDays(await thisWeekShownTo(page, venueId), 7);
    await addShift(
      owner,
      { id: venueId, timeZone: 'Europe/London' },
      { staffMemberId: staffMember.id, date: addDays(week, 1), startTime: '08:00', endTime: '12:00' },
    );
  });

  test.afterAll(async () => {
    await context.close();
    await owner.api.dispose();
  });

  test('opens with nothing chosen, the minutes waiting on an hour', async ({ browserName }, testInfo) => {
    const dialog = await openAddShift();
    await expect(dialog.getByLabel('Start hour')).toHaveValue('');
    await expect(dialog.getByLabel('Start minutes')).toBeDisabled();
    await expect(dialog.getByLabel('End hour')).toHaveValue('');
    await screenshotCloseUp(dialog.getByRole('group', { name: 'Start' }), {
      name: 'start-time',
      browserName,
      testInfo,
    });
    await screenshotStep(page, { browserName, testInfo });
  });

  test('lists the hours 00 to 23, in order, and the minutes 00, 15, 30, 45', async () => {
    const dialog = await openAddShift();
    await expect(dialog.getByLabel('End hour').getByRole('option')).toHaveText([
      '--',
      ...Array.from({ length: 24 }, (_, hour) => String(hour).padStart(2, '0')),
    ]);
    await dialog.getByLabel('Start hour').selectOption('09');
    await expect(dialog.getByLabel('Start minutes').getByRole('option')).toHaveText(['00', '15', '30', '45']);
  });

  test('picks a Shift on the hour with one choice of hour, and adds it', async () => {
    const dialog = await openAddShift(4);
    await dialog.getByLabel('Start hour').selectOption('09');
    await expectTime(dialog, 'Start', '09:00');
    await pickTime(dialog, 'End', '17:30');
    await expect(dialog.getByText('Shift length: 8 h 30 min')).toBeVisible();
    await dialog.getByRole('button', { name: 'Add Shift' }).click();
    await expect(dialog).toHaveCount(0);
    const day = formatLocalDate(addDays(week, 4));
    await expect(
      page.getByRole('button', { name: new RegExp(`^Edit ${staffName}'s Shift on ${day}, 09:00–17:30`) }),
    ).toBeVisible();
  });

  test('says next day beside End only while End is before Start', async ({ browserName }, testInfo) => {
    const dialog = await openAddShift();
    await pickTime(dialog, 'Start', '20:00');
    await pickTime(dialog, 'End', '23:30');
    await expect(dialog.getByText('next day')).toHaveCount(0);
    await pickTime(dialog, 'End', '02:00');
    await expect(dialog.getByText('next day')).toBeVisible();
    await expect(dialog.getByText('Shift length: 6 h')).toBeVisible();
    await screenshotCloseUp(dialog.getByRole('group', { name: 'End' }), {
      name: 'end-next-day',
      browserName,
      testInfo,
    });
    await pickTime(dialog, 'End', '22:00');
    await expect(dialog.getByText('next day')).toHaveCount(0);
  });

  test('does not let End equal Start', async () => {
    const dialog = await openAddShift();
    await pickTime(dialog, 'Start', '09:00');
    await dialog.getByLabel('End hour').selectOption('09');
    await expect(dialog.getByLabel('End minutes').locator('option[value="00"]')).toBeDisabled();
    await expect(dialog.getByLabel('End minutes').locator('option[value="00"]')).toHaveText('00');
    await expectTime(dialog, 'End', '09:15');
  });

  test('takes the Owner to the End box when only Start is picked and Add Shift is tapped', async () => {
    const dialog = await openAddShift();
    await pickTime(dialog, 'Start', '09:00');
    await dialog.getByRole('button', { name: 'Add Shift' }).click();
    await expect(dialog.getByLabel('End hour')).toBeFocused();
    await expect(dialog.getByLabel('End hour')).toBeInViewport();
  });

  test('keeps the minutes when only the hour changes', async () => {
    const dialog = await openAddShift();
    await pickTime(dialog, 'Start', '10:45');
    await dialog.getByLabel('Start hour').selectOption('11');
    await expectTime(dialog, 'Start', '11:45');
  });

  test('opens Edit Shift at the Shift’s own times', async () => {
    await page.goto(`/venues/${venueId}/rota/${week}`);
    const tuesday = formatLocalDate(addDays(week, 1));
    await page.getByRole('button', { name: new RegExp(`^Edit ${staffName}'s Shift on ${tuesday}`) }).click();
    const dialog = page.getByRole('dialog', { name: 'Edit Shift' });
    await expectTime(dialog, 'Start', '08:00');
    await expectTime(dialog, 'End', '12:00');
  });
});
