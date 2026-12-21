import { addDays, formatLocalDate } from '@rota-ready/shared';
import { expect, test, type BrowserContext, type Locator, type Page } from '@playwright/test';
import { openPageIn, screenshotCloseUp, screenshotStep } from './journey-page';
import {
  addClosedSpecialDay,
  addRole,
  addShift,
  addStaffMember,
  createVenue,
  logIn,
  setOpeningHours,
  signUpOwner,
  thisWeekShownTo,
  type Owner,
} from './seed';

const venueName = 'The Mill';
const staffName = 'Sam Early';
const phone390 = { width: 390, height: 844 };

async function optionsAround(select: Locator) {
  const options = await select.locator('option').allTextContents();
  const placeholder = options.indexOf('Choose a time');
  return { before: options[placeholder - 1], after: options[placeholder + 1], options };
}

test.describe.serial('Where the start time opens on a phone', () => {
  let context: BrowserContext;
  let page: Page;
  let owner: Owner;
  let venueId: string;
  let week: string;
  let staffMemberId: string;

  async function openAddShift(offset: number) {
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
    staffMemberId = (await addStaffMember(owner, venueId, { name: staffName, roleId: role.id })).id;
    await setOpeningHours(owner, venueId, { weekdays: [1], periods: [{ opensAt: '11:30', closesAt: '22:00' }] });
    await setOpeningHours(owner, venueId, { weekdays: [2], periods: [{ opensAt: '17:00', closesAt: '23:00' }] });
    context = await browser.newContext({ viewport: phone390, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
    page = await openPageIn(context);
    await logIn(page, owner, venueName);
    week = addDays(await thisWeekShownTo(page, venueId), 7);
    await addClosedSpecialDay(owner, { venueId, date: addDays(week, 1) });
    await addShift(
      owner,
      { id: venueId, timeZone: 'Europe/London' },
      { staffMemberId, date: addDays(week, 3), startTime: '08:00', endTime: '12:00' },
    );
  });

  test.afterAll(async () => {
    await context.close();
    await owner.api.dispose();
  });

  test('opens the start time at the opening time on an open day, with nothing chosen', async ({
    browserName,
  }, testInfo) => {
    const dialog = await openAddShift(0);
    const start = dialog.getByLabel('Start');
    await expect(start).toHaveValue('');
    expect(await optionsAround(start)).toMatchObject({ before: '11:15', after: '11:30' });
    await screenshotCloseUp(start, { name: 'start-time', browserName, testInfo });
    await screenshotStep(page, { browserName, testInfo });
  });

  test('opens the start time at 09:00 on a day closed by a Special Day', async () => {
    const dialog = await openAddShift(1);
    expect(await optionsAround(dialog.getByLabel('Start'))).toMatchObject({ before: '08:45', after: '09:00' });
  });

  test('opens the start time at 09:00 on a day the usual week is closed', async () => {
    const dialog = await openAddShift(2);
    expect(await optionsAround(dialog.getByLabel('Start'))).toMatchObject({ before: '08:45', after: '09:00' });
  });

  test('keeps every time selectable and leaves the end time empty until a start is picked', async () => {
    const dialog = await openAddShift(0);
    const start = dialog.getByLabel('Start');
    expect((await optionsAround(start)).options).toHaveLength(97);
    await expect(dialog.getByLabel('End')).toHaveValue('');
  });

  test('opens the end time just after the start time picked', async () => {
    const dialog = await openAddShift(0);
    await dialog.getByLabel('Start').selectOption('11:30');
    const end = dialog.getByLabel('End');
    await expect(end).toHaveValue('');
    expect((await end.locator('option').allTextContents()).slice(0, 2)).toEqual(['Choose a time', '11:45 · 15 min']);
  });

  for (const { name, offset, start, end } of [
    { name: 'before the opening time on an open day', offset: 0, start: '10:00', end: '14:00' },
    { name: 'before 09:00 on a closed day', offset: 1, start: '08:00', end: '12:00' },
  ]) {
    test(`keeps a start time picked ${name}, through leaving the field and saving`, async () => {
      const dialog = await openAddShift(offset);
      const startSelect = dialog.getByLabel('Start');
      await startSelect.selectOption(start);
      await dialog.getByLabel('Notes (optional)').focus();
      await expect(startSelect).toHaveValue(start);
      await dialog.getByLabel('End').selectOption(end);
      await dialog.getByRole('button', { name: 'Add Shift' }).click();
      await expect(dialog).toHaveCount(0);
      const day = formatLocalDate(addDays(week, offset));
      await expect(
        page.getByRole('button', { name: new RegExp(`^Edit ${staffName}'s Shift on ${day}, ${start}–${end}`) }),
      ).toBeVisible();
    });
  }

  test('opens Edit Shift at the Shift’s own start time', async () => {
    await page.goto(`/venues/${venueId}/rota/${week}`);
    const thursday = formatLocalDate(addDays(week, 3));
    await page.getByRole('button', { name: new RegExp(`^Edit ${staffName}'s Shift on ${thursday}`) }).click();
    await expect(page.getByRole('dialog', { name: 'Edit Shift' }).getByLabel('Start')).toHaveValue('08:00');
  });
});
