import { addDays, formatLocalDate } from '@rota-ready/shared';
import { expect, test, type Page } from '@playwright/test';
import { openJourneyPage, phoneOptions, screenshotStep, waitForAnimations } from './journey-page';
import { resizeWindow } from './resize-window';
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

const venueName = 'The Wren';
const staffName = 'Jo Bloggs';
const timeZone = 'Europe/London';

test.describe.serial('when every picked day is refused on a 320 by 640 phone', () => {
  let page: Page;
  let owner: Owner;

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone });
    const chef = await addRole(owner, { venueId: venue.id, name: 'Chef' });
    const jo = await addStaffMember(owner, venue.id, { name: staffName, roleId: chef.id });
    page = await openJourneyPage(browser, phoneOptions(browser));
    await logIn(page, owner, venueName);
    const monday = addDays(await thisWeekShownTo(page, venue.id), 14);
    const add = ({ date, startTime }: { date: string; startTime: string }) =>
      addShift(owner, { id: venue.id, timeZone }, { staffMemberId: jo.id, date, startTime, endTime: '16:00' });
    await add({ date: monday, startTime: '12:00' });
    await page.goto(`/venues/${venue.id}/rota/${monday}`);
    await resizeWindow(page, { width: 320, height: 640 });
    const tuesday = formatLocalDate(addDays(monday, 1));
    await page.getByRole('button', { name: new RegExp(`^Add Shift for ${staffName}, ${tuesday}`) }).click();
    const form = page.getByRole('dialog', { name: 'Add a Shift' });
    await form.getByLabel('Start hour').selectOption('12');
    await form.getByLabel('End hour').selectOption('16');
    const days = form.getByRole('group', { name: 'Days' });
    const wednesday = formatLocalDate(addDays(monday, 2));
    await days.getByRole('button', { name: new RegExp(`^${wednesday}`) }).click();
    await waitForAnimations(form);
    await form.getByLabel('Role').scrollIntoViewIfNeeded();
    await add({ date: addDays(monday, 1), startTime: '13:00' });
    await add({ date: addDays(monday, 2), startTime: '13:00' });
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo, viewportOnly: true });
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test('shows why no Shifts were added without scrolling', async () => {
    const form = page.getByRole('dialog', { name: 'Add a Shift' });
    await form.getByRole('button', { name: 'Add 2 Shifts' }).click();
    const reason = form.getByRole('alert').filter({ hasText: 'No Shifts' });
    await expect(reason).toBeInViewport({ ratio: 1 });
  });
});

test.describe.serial('when one new Shift is refused as overlapping on a 320 by 640 phone', () => {
  let page: Page;
  let owner: Owner;

  test.beforeAll(async ({ browser, baseURL }) => {
    page = await openJourneyPage(browser, phoneOptions(browser));
    const rota = await openRota(page, baseURL);
    ({ owner } = rota);
    const tuesday = formatLocalDate(addDays(rota.monday, 1));
    await page.getByRole('button', { name: new RegExp(`^Add Shift for ${staffName}, ${tuesday}`) }).click();
    const form = page.getByRole('dialog', { name: 'Add a Shift' });
    await form.getByLabel('Start hour').selectOption('12');
    await form.getByLabel('End hour').selectOption('16');
    await waitForAnimations(form);
    await rota.addShiftMeanwhile();
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo, viewportOnly: true });
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test('shows why without scrolling', async () => {
    const form = page.getByRole('dialog', { name: 'Add a Shift' });
    await form.getByRole('button', { name: 'Add Shift' }).click();
    await expect(form.getByRole('alert').filter({ hasText: 'already has a Shift' })).toBeInViewport({ ratio: 1 });
  });

  test('shows why again at the next press', async () => {
    const form = page.getByRole('dialog', { name: 'Add a Shift' });
    await form.getByLabel('Role').scrollIntoViewIfNeeded();
    await expect(form.getByRole('alert').filter({ hasText: 'already has a Shift' })).not.toBeInViewport();
    await form.getByRole('button', { name: 'Add Shift' }).click();
    await expect(form.getByRole('alert').filter({ hasText: 'already has a Shift' })).toBeInViewport({ ratio: 1 });
  });
});

test.describe.serial('when a changed Shift is refused as overlapping on a 320 by 640 phone', () => {
  let page: Page;
  let owner: Owner;

  test.beforeAll(async ({ browser, baseURL }) => {
    page = await openJourneyPage(browser, phoneOptions(browser));
    const rota = await openRota(page, baseURL);
    ({ owner } = rota);
    await page.getByRole('button', { name: new RegExp(`^Edit ${staffName}'s Shift`) }).click();
    const form = page.getByRole('dialog', { name: 'Edit Shift' });
    await form.getByLabel('Day', { exact: true }).selectOption(addDays(rota.monday, 1));
    await waitForAnimations(form);
    await form.getByLabel('Role').scrollIntoViewIfNeeded();
    await rota.addShiftMeanwhile();
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo, viewportOnly: true });
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test('shows why without scrolling', async () => {
    const form = page.getByRole('dialog', { name: 'Edit Shift' });
    await form.getByRole('button', { name: 'Save changes' }).click();
    await expect(form.getByRole('alert').filter({ hasText: 'already has a Shift' })).toBeInViewport({ ratio: 1 });
  });

  test('shows why again at the next press', async () => {
    const form = page.getByRole('dialog', { name: 'Edit Shift' });
    await form.getByLabel('Role').scrollIntoViewIfNeeded();
    await expect(form.getByRole('alert').filter({ hasText: 'already has a Shift' })).not.toBeInViewport();
    await form.getByRole('button', { name: 'Save changes' }).click();
    await expect(form.getByRole('alert').filter({ hasText: 'already has a Shift' })).toBeInViewport({ ratio: 1 });
  });
});

async function openRota(page: Page, baseURL: string | undefined) {
  const owner = await signUpOwner(baseURL);
  const venue = await createVenue(owner, { name: venueName, timeZone });
  const chef = await addRole(owner, { venueId: venue.id, name: 'Chef' });
  const jo = await addStaffMember(owner, venue.id, { name: staffName, roleId: chef.id });
  await logIn(page, owner, venueName);
  const monday = addDays(await thisWeekShownTo(page, venue.id), 14);
  const times = { staffMemberId: jo.id, endTime: '16:00' };
  await addShift(owner, { id: venue.id, timeZone }, { ...times, date: monday, startTime: '12:00' });
  await page.goto(`/venues/${venue.id}/rota/${monday}`);
  await resizeWindow(page, { width: 320, height: 640 });
  const addShiftMeanwhile = () =>
    addShift(owner, { id: venue.id, timeZone }, { ...times, date: addDays(monday, 1), startTime: '13:00' });
  return { owner, monday, addShiftMeanwhile };
}
