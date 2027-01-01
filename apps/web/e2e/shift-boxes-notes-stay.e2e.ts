import { addDays, formatLocalDate } from '@rota-ready/shared';
import { expect, test, type Page } from '@playwright/test';
import { openJourneyPage, screenshotStep, waitForAnimations } from './journey-page';
import {
  addRole,
  addShift,
  addStaffMember,
  addUnavailableDate,
  addUnavailableEveryWeek,
  createVenue,
  logIn,
  signUpOwner,
  thisWeekShownTo,
  type Owner,
} from './seed';

const venueName = 'The Wren';
const staffName = 'Jo Bloggs';
const timeZone = 'Europe/London';

test.describe.serial('when a warning comes and goes in Add a Shift', () => {
  let page: Page;
  let owner: Owner;
  let placeBefore: unknown;

  test.beforeAll(async ({ browser, baseURL }) => {
    page = await openJourneyPage(browser);
    const rota = await openRota(page, baseURL);
    ({ owner } = rota);
    await addUnavailableEveryWeek(owner, {
      venueId: rota.venueId,
      staffMemberId: rota.jo,
      entry: { days: 'every_day', time: 'after', startsAt: '17:00' },
    });
    await page.goto(rota.address);
    const nextDay = formatLocalDate(addDays(rota.week, 1));
    await page.getByRole('button', { name: new RegExp(`^Add Shift for ${staffName}, ${nextDay}`) }).click();
    const form = page.getByRole('dialog', { name: 'Add a Shift' });
    await expect(form.getByRole('button', { name: /^12:00 to 16:00/ })).toBeVisible();
    await form.getByLabel('Start hour').selectOption('12');
    await waitForAnimations(form);
    placeBefore = await form.getByLabel('Notes (optional)').boundingBox();
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo, viewportOnly: true });
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test('leaves Notes where it was when the warning appears', async () => {
    const form = page.getByRole('dialog', { name: 'Add a Shift' });
    await form.getByLabel('End hour').selectOption('19');
    await expect(form.locator('[data-shift-warnings]')).toBeVisible();
    expect(await form.getByLabel('Notes (optional)').boundingBox()).toEqual(placeBefore);
  });

  test('leaves Notes where it was when the warning goes', async () => {
    const form = page.getByRole('dialog', { name: 'Add a Shift' });
    const withTheWarning = await form.getByLabel('Notes (optional)').boundingBox();
    await form.getByLabel('End hour').selectOption('16');
    await expect(form.locator('[data-shift-warnings]')).toHaveCount(0);
    expect(await form.getByLabel('Notes (optional)').boundingBox()).toEqual(withTheWarning);
  });
});

test.describe.serial('when a warning comes and goes in Edit Shift', () => {
  let page: Page;
  let owner: Owner;
  let week: string;
  let placeBefore: unknown;

  test.beforeAll(async ({ browser, baseURL }) => {
    page = await openJourneyPage(browser);
    const rota = await openRota(page, baseURL);
    ({ owner, week } = rota);
    const dates = { firstDate: addDays(week, 1) };
    await addUnavailableDate(owner, { venueId: rota.venueId, staffMemberId: rota.jo, dates });
    await page.goto(rota.address);
    await page.getByRole('button', { name: new RegExp(`^Edit ${staffName}'s Shift`) }).click();
    const form = page.getByRole('dialog', { name: 'Edit Shift' });
    await expect(form.getByLabel('Notes (optional)')).toBeVisible();
    await waitForAnimations(form);
    placeBefore = await form.getByLabel('Notes (optional)').boundingBox();
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo, viewportOnly: true });
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test('leaves Notes where it was when the warning appears', async () => {
    const form = page.getByRole('dialog', { name: 'Edit Shift' });
    await form.getByLabel('Day').selectOption(addDays(week, 1));
    await expect(form.locator('[data-shift-warnings]')).toBeVisible();
    expect(await form.getByLabel('Notes (optional)').boundingBox()).toEqual(placeBefore);
  });

  test('leaves Notes where it was when the warning goes', async () => {
    const form = page.getByRole('dialog', { name: 'Edit Shift' });
    const withTheWarning = await form.getByLabel('Notes (optional)').boundingBox();
    await form.getByLabel('Day').selectOption(week);
    await expect(form.locator('[data-shift-warnings]')).toHaveCount(0);
    expect(await form.getByLabel('Notes (optional)').boundingBox()).toEqual(withTheWarning);
  });
});

function nightTheClocksGoBack(after: string) {
  const year = Number(after.slice(0, 4));
  const lastSundayOfOctober = (of: number) => {
    const lastDay = new Date(Date.UTC(of, 9, 31));
    return addDays(`${of}-10-31`, -lastDay.getUTCDay());
  };
  const thisYear = lastSundayOfOctober(year);
  const sunday = thisYear > addDays(after, 14) ? thisYear : lastSundayOfOctober(year + 1);
  return { monday: addDays(sunday, -6), friday: addDays(sunday, -2), saturday: addDays(sunday, -1) };
}

test.describe.serial('when a Shift is too long only on the night the clocks go back', () => {
  let page: Page;
  let owner: Owner;
  let saturday: string;

  test.beforeAll(async ({ browser, baseURL }) => {
    page = await openJourneyPage(browser);
    const rota = await openRota(page, baseURL);
    ({ owner } = rota);
    const night = nightTheClocksGoBack(rota.week);
    saturday = formatLocalDate(night.saturday);
    const times = { staffMemberId: rota.jo, date: night.monday, startTime: '12:00', endTime: '16:00' };
    await addShift(owner, { id: rota.venueId, timeZone }, times);
    await page.goto(`/venues/${rota.venueId}/rota/${night.monday}`);
    await page.getByRole('button', { name: new RegExp(`^Add Shift for ${staffName}, ${saturday}`) }).click();
    const form = page.getByRole('dialog', { name: 'Add a Shift' });
    await form.getByLabel('Start hour').selectOption('17');
    await form.getByLabel('End hour').selectOption('09');
    await form.getByRole('button', { name: 'Add Shift' }).click();
    await expect(form.getByRole('alert')).toBeVisible();
    const friday = formatLocalDate(night.friday);
    await form.getByRole('button', { name: new RegExp(`^${friday}`) }).click();
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo, viewportOnly: true });
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test('takes the message under End away when that night is unpicked', async () => {
    const form = page.getByRole('dialog', { name: 'Add a Shift' });
    const saturdayButton = form
      .getByRole('group', { name: 'Days' })
      .getByRole('button', { name: new RegExp(`^${saturday}`) });
    await saturdayButton.click();
    await expect(saturdayButton).toHaveAttribute('aria-pressed', 'false');
    await expect(form.getByRole('alert')).toHaveCount(0);
  });
});

async function openRota(page: Page, baseURL: string | undefined) {
  const owner = await signUpOwner(baseURL);
  const venue = await createVenue(owner, { name: venueName, timeZone });
  const chef = await addRole(owner, { venueId: venue.id, name: 'Chef' });
  const jo = await addStaffMember(owner, venue.id, { name: staffName, roleId: chef.id });
  await logIn(page, owner, venueName);
  const week = addDays(await thisWeekShownTo(page, venue.id), 14);
  const times = { staffMemberId: jo.id, date: week, startTime: '12:00', endTime: '16:00' };
  await addShift(owner, { id: venue.id, timeZone }, times);
  return { owner, venueId: venue.id, jo: jo.id, week, address: `/venues/${venue.id}/rota/${week}` };
}
