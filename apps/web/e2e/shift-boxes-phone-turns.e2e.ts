import { addDays, formatLocalDate } from '@rota-ready/shared';
import { expect, test, type Page } from '@playwright/test';
import { openJourneyPage, phoneOptions, screenshotStep, waitForAnimations } from './journey-page';
import { resizeWindow } from './resize-window';
import {
  addRole,
  addShift,
  addSpecialDay,
  addStaffMember,
  createVenue,
  logIn,
  setOpeningHours,
  signUpOwner,
  thisWeekShownTo,
  type Owner,
} from './seed';

const venueName = 'The Wren';
const staffName = 'Jo Bloggs';
const timeZone = 'Europe/London';
const everyDay = [1, 2, 3, 4, 5, 6, 7];
const upright = { width: 320, height: 640 };
const sideways = { width: 640, height: 360 };

test.describe.serial('when the list is open and the phone is turned, so that the warning fits on the line', () => {
  let page: Page;
  let owner: Owner;

  test.beforeAll(async ({ browser, baseURL }) => {
    const venue = await openVenue(baseURL);
    ({ owner } = venue);
    page = await openJourneyPage(browser, phoneOptions(browser));
    await logIn(page, owner, venueName);
    const lastWeek = addDays(await thisWeekShownTo(page, venue.venueId), -7);
    const times = { staffMemberId: venue.jo, date: lastWeek, startTime: '12:00', endTime: '16:00' };
    await addShift(owner, { id: venue.venueId, timeZone }, times);
    await page.goto(`/venues/${venue.venueId}/rota/${lastWeek}`);
    await resizeWindow(page, upright);
    await page.getByRole('button', { name: new RegExp(`^Edit ${staffName}'s Shift`) }).click();
    const line = page.getByRole('dialog', { name: 'Edit Shift' }).locator('[data-shift-warnings]');
    await line.getByRole('button', { name: 'Shift already started' }).click();
    await resizeWindow(page, sideways);
    await expect(line.getByRole('button')).toHaveCount(0);
    await page.getByRole('dialog', { name: 'Edit Shift' }).getByLabel('Notes (optional)').focus();
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo, viewportOnly: true });
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test('keeps the list shut when the phone is turned back', async () => {
    await resizeWindow(page, upright);
    const line = page.getByRole('dialog', { name: 'Edit Shift' }).locator('[data-shift-warnings]');
    await expect(line.getByRole('button', { name: 'Shift already started' })).toHaveAttribute('aria-expanded', 'false');
  });
});

test.describe.serial('when the phone is turned with the recent times already loaded', () => {
  let page: Page;
  let owner: Owner;
  let thursday: string;
  let placeBefore: unknown;

  test.beforeAll(async ({ browser, baseURL }) => {
    const venue = await openVenue(baseURL);
    ({ owner } = venue);
    page = await openJourneyPage(browser, phoneOptions(browser));
    await logIn(page, owner, venueName);
    const lastWeek = addDays(await thisWeekShownTo(page, venue.venueId), -7);
    const monday = addDays(lastWeek, 21);
    thursday = formatLocalDate(addDays(monday, 3));
    const shifts = [
      { date: lastWeek, startTime: '12:00', endTime: '16:00' },
      { date: addDays(lastWeek, 1), startTime: '17:00', endTime: '', untilClose: true },
      { date: monday, startTime: '12:00', endTime: '16:00' },
    ];
    for (const shift of shifts) {
      await addShift(owner, { id: venue.venueId, timeZone }, { staffMemberId: venue.jo, ...shift });
    }
    const earlier = { venueId: venue.venueId, date: addDays(monday, 3), note: null };
    await addSpecialDay(owner, { ...earlier, periods: [{ opensAt: '12:00', closesAt: '21:00' }] });
    await page.goto(`/venues/${venue.venueId}/rota/${monday}`);
    const plus = page.getByRole('button', { name: new RegExp(`^Add Shift for ${staffName}`) }).first();
    const form = page.getByRole('dialog', { name: 'Add a Shift' });
    const recentTime = form.getByRole('button', { name: /^17:00 to close \(/ });
    await plus.click();
    await expect(recentTime).toBeVisible();
    await form.getByRole('button', { name: 'Back', exact: true }).click();
    await plus.click();
    await expect(recentTime).toBeVisible();
    const atFirst = page.viewportSize() ?? upright;
    await resizeWindow(page, sideways);
    await resizeWindow(page, atFirst);
    const secondDay = form.getByRole('button', { name: new RegExp(`^${thursday}`) });
    await secondDay.scrollIntoViewIfNeeded();
    await waitForAnimations(form);
    placeBefore = await secondDay.boundingBox();
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo, viewportOnly: true });
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test('leaves a second day with an earlier close where it was pressed', async () => {
    const secondDay = page
      .getByRole('dialog', { name: 'Add a Shift' })
      .getByRole('button', { name: new RegExp(`^${thursday}`) });
    await secondDay.click();
    await expect(secondDay).toHaveAttribute('aria-pressed', 'true');
    expect(await secondDay.boundingBox()).toEqual(placeBefore);
  });
});

async function openVenue(baseURL: string | undefined) {
  const owner = await signUpOwner(baseURL);
  const venue = await createVenue(owner, { name: venueName, timeZone });
  const chef = await addRole(owner, { venueId: venue.id, name: 'Chef' });
  const jo = await addStaffMember(owner, venue.id, { name: staffName, roleId: chef.id });
  await setOpeningHours(owner, venue.id, { weekdays: everyDay, periods: [{ opensAt: '12:00', closesAt: '23:00' }] });
  return { owner, venueId: venue.id, jo: jo.id };
}
