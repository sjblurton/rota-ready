import { expect, test, type Browser, type Page } from '@playwright/test';
import { addDays, apiErrorCode, formatLocalDate } from '@rota-ready/shared';
import { openJourneyPage, screenshotCloseUp, screenshotStep } from './journey-page';
import {
  addRole,
  addRotaRow,
  addShift,
  addStaffMember,
  createVenue,
  goToWeek,
  logIn,
  setStaffMemberRoles,
  signUpOwner,
  thisWeekShownTo,
  weekHeadingName,
  type Owner,
} from './seed';

const venueName = 'The Rose & Crown';
const timeZone = 'Europe/London';

const opened: { page: Page; owner: Owner }[] = [];
let page: Page;
let owner: Owner;
let venueId: string;
let kitchenRoleId: string;
let samId: string;
let alexId: string;

test.afterEach(async ({ browserName }, testInfo) => {
  await screenshotStep(page, { browserName, testInfo });
});

test.afterAll(async () => {
  for (const venue of opened) {
    await venue.page.close();
    await venue.owner.api.dispose();
  }
});

test.describe.serial('when the Owner opens the Rota of a new Venue', () => {
  test.beforeAll(async ({ browser, baseURL }) => {
    await logInToNewVenue(browser, baseURL);
  });

  test('the Rota tab opens the Week its address names', async () => {
    await page.getByRole('tab', { name: 'Rota' }).click();
    await page.waitForURL(/\/rota\/\d{4}-\d{2}-\d{2}$/);
    const shownWeek = page.url().slice(-10);
    await expect(page.getByRole('heading', { name: weekHeadingName(shownWeek) })).toBeVisible();
  });

  test('the Week is a Draft', async () => {
    await expect(page.getByRole('tabpanel').getByText('Draft', { exact: true })).toBeVisible();
  });

  test('it lists everyone who works one of its Roles', async () => {
    const rows = page
      .getByRole('table', { name: 'Rota' })
      .getByRole('row')
      .filter({ has: page.getByRole('cell') });
    await expect(rows).toHaveText([/Alex Smith/, /Sam Jones/]);
  });

  test('there is no Add a row box', async () => {
    await expect(page.getByLabel('Add a row')).toHaveCount(0);
  });
});

test.describe.serial('when Jo joins after this Week was saved', () => {
  let thisWeek: string;

  test.beforeAll(async ({ browser, baseURL }) => {
    await logInToNewVenue(browser, baseURL);
    thisWeek = await thisWeekShownTo(page, venueId);
    await addRotaRow(owner, venueId, { departmentName: 'Main', weekStart: thisWeek, staffMemberId: samId });
    await addStaffMember(owner, venueId, { name: 'Jo Bloggs', roleId: kitchenRoleId, email: 'jo@example.com' });
  });

  test('this Week opens without Jo', async () => {
    await page.reload();
    const rows = page
      .getByRole('table', { name: 'Rota' })
      .getByRole('row')
      .filter({ has: page.getByRole('cell') });
    await expect(rows).toHaveText([/Alex Smith/, /Sam Jones/]);
  });

  test('Add row lists Jo in name order', async () => {
    await page.getByLabel('Add a row').selectOption({ label: 'Jo Bloggs' });
    await page.getByRole('button', { name: 'Add row' }).click();
    const rows = page
      .getByRole('table', { name: 'Rota' })
      .getByRole('row')
      .filter({ has: page.getByRole('cell') });
    await expect(rows).toHaveText([/Alex Smith/, /Jo Bloggs/, /Sam Jones/]);
  });

  test('the Add a row box goes', async () => {
    await expect(page.getByLabel('Add a row')).toHaveCount(0);
  });

  test('Next Week starts with the same rows', async () => {
    await goToWeek(page, { link: 'Next Week', weekStart: addDays(thisWeek, 7) });
    const rows = page
      .getByRole('table', { name: 'Rota' })
      .getByRole('row')
      .filter({ has: page.getByRole('cell') });
    await expect(rows).toHaveText([/Alex Smith/, /Jo Bloggs/, /Sam Jones/]);
  });
});

test.describe.serial('when a Copy Last Week that never had focus is refused', () => {
  let refuse: () => void;

  test.beforeAll(async ({ browser, baseURL }) => {
    await logInToNewVenue(browser, baseURL);
    const week = addDays(await thisWeekShownTo(page, venueId), 14);
    await addShift(
      owner,
      { id: venueId, timeZone },
      { staffMemberId: alexId, date: week, startTime: '09:00', endTime: '17:00' },
    );
    await openWeek(addDays(week, 7));
    refuse = await holdCopyLastWeek();
    await page.evaluate(() => (document.activeElement as HTMLElement).blur());
  });

  test('a click holds the button while it saves', async () => {
    const copy = page.getByRole('button', { name: 'Copy Last Week' });
    await copy.dispatchEvent('click');
    await expect(copy).toBeDisabled();
  });

  test('the refusal says the Week already has Shifts', async () => {
    refuse();
    const refusals = page.locator('[data-sonner-toast]').filter({ hasText: 'This Week already has Shifts' });
    await expect(refusals).toHaveCount(1);
  });

  test('focus stays on the page', async () => {
    await expect(page.locator('body')).toBeFocused();
  });

  test('Copy Last Week can be pressed again', async () => {
    await expect(page.getByRole('button', { name: 'Copy Last Week' })).toBeEnabled();
  });
});

test.describe.serial('when a Copy Last Week is refused after the Owner left its Week', () => {
  let lastWeek: string;
  let refuse: () => void;

  test.beforeAll(async ({ browser, baseURL }) => {
    await logInToNewVenue(browser, baseURL);
    lastWeek = addDays(await thisWeekShownTo(page, venueId), 14);
    await addShift(
      owner,
      { id: venueId, timeZone },
      { staffMemberId: alexId, date: lastWeek, startTime: '09:00', endTime: '17:00' },
    );
    await openWeek(addDays(lastWeek, 7));
    refuse = await holdCopyLastWeek();
  });

  test('Enter holds the button while it saves', async () => {
    const copy = page.getByRole('button', { name: 'Copy Last Week' });
    await copy.press('Enter');
    await expect(copy).toBeDisabled();
  });

  test('Previous Week opens while it saves', async () => {
    await goToWeek(page, { link: 'Previous Week', weekStart: lastWeek });
    const alex = page.getByRole('table', { name: 'Rota' }).getByRole('row', { name: 'Alex Smith' });
    await expect(alex.getByRole('cell').nth(1)).toHaveText('09:00–17:00');
  });

  test('the refusal still shows', async () => {
    await page.evaluate(() => (document.activeElement as HTMLElement).blur());
    refuse();
    const refusals = page.locator('[data-sonner-toast]').filter({ hasText: 'This Week already has Shifts' });
    await expect(refusals).toHaveCount(1);
  });

  test('focus stays on the page', async () => {
    await expect(page.locator('body')).toBeFocused();
  });

  test('Next Week offers Copy Last Week again', async () => {
    await goToWeek(page, { link: 'Next Week', weekStart: addDays(lastWeek, 7) });
    await expect(page.getByRole('button', { name: 'Copy Last Week' })).toBeEnabled();
  });
});

test.describe.serial('when the Owner fills an empty Week with Copy Last Week', () => {
  let week: string;

  test.beforeAll(async ({ browser, baseURL }) => {
    await logInToNewVenue(browser, baseURL);
    const lastWeek = addDays(await thisWeekShownTo(page, venueId), 14);
    week = addDays(lastWeek, 7);
    await addShift(
      owner,
      { id: venueId, timeZone },
      { staffMemberId: alexId, date: lastWeek, startTime: '09:00', endTime: '17:00' },
    );
    await addShift(
      owner,
      { id: venueId, timeZone },
      {
        staffMemberId: samId,
        date: addDays(lastWeek, 3),
        startTime: '18:00',
        endTime: '23:00',
        roleId: kitchenRoleId,
        notes: 'Open up at 17:45',
      },
    );
  });

  test('the empty Week has Publish off', async () => {
    await openWeek(week);
    await expect(page.getByRole('button', { name: 'Publish' })).toBeDisabled();
  });

  test('Publish says to add a Shift first', async () => {
    await expect(page.getByRole('button', { name: 'Publish' })).toHaveAccessibleDescription(
      'Add a Shift before you Publish.',
    );
  });

  test("Copy Last Week brings Alex's Monday Shift", async () => {
    await page.getByRole('button', { name: 'Copy Last Week' }).click();
    const alex = page.getByRole('table', { name: 'Rota' }).getByRole('row', { name: 'Alex Smith' });
    await expect(alex.getByRole('cell').nth(1)).toHaveText('09:00–17:00');
  });

  test("focus moves to the Week's heading", async () => {
    await expect(page.getByRole('heading', { level: 2, name: /^Week of/ })).toBeFocused();
  });

  test("Sam's Thursday Shift keeps its times", async () => {
    const sam = page.getByRole('table', { name: 'Rota' }).getByRole('row', { name: 'Sam Jones' });
    await expect(sam.getByRole('cell').nth(4)).toContainText('18:00–23:00');
  });

  test("Sam's Thursday Shift keeps its Role", async () => {
    const sam = page.getByRole('table', { name: 'Rota' }).getByRole('row', { name: 'Sam Jones' });
    await expect(sam.getByRole('cell').nth(4)).toContainText('Kitchen');
  });

  test("Sam's Thursday Shift keeps its notes", async () => {
    const sam = page.getByRole('table', { name: 'Rota' }).getByRole('row', { name: 'Sam Jones' });
    await expect(sam.getByRole('cell').nth(4)).toContainText('Open up at 17:45');
  });

  test('Publish turns on', async () => {
    await expect(page.getByRole('button', { name: 'Publish' })).toBeEnabled();
  });

  test('the Week is still a Draft', async () => {
    await expect(page.getByRole('tabpanel').getByText('Draft', { exact: true })).toBeVisible();
  });

  test('the Copy Last Week button goes', async () => {
    await expect(page.getByRole('button', { name: 'Copy Last Week' })).toHaveCount(0);
  });

  test("a reload keeps Alex's Shift", async () => {
    await page.reload();
    const alex = page.getByRole('table', { name: 'Rota' }).getByRole('row', { name: 'Alex Smith' });
    await expect(alex.getByRole('cell').nth(1)).toHaveText('09:00–17:00');
  });

  test("Sam's Shift is kept too", async () => {
    const sam = page.getByRole('table', { name: 'Rota' }).getByRole('row', { name: 'Sam Jones' });
    await expect(sam.getByRole('cell').nth(4)).toHaveText('18:00–23:00KitchenOpen up at 17:45');
  });
});

test.describe.serial('when Kim joins after only this Week was saved', () => {
  let thisWeek: string;

  test.beforeAll(async ({ browser, baseURL }) => {
    await logInToNewVenue(browser, baseURL);
    thisWeek = await thisWeekShownTo(page, venueId);
    await addRotaRow(owner, venueId, { departmentName: 'Main', weekStart: thisWeek, staffMemberId: samId });
    await addStaffMember(owner, venueId, { name: 'Kim Lee', roleId: kitchenRoleId, email: 'kim@example.com' });
    await page.reload();
    await expect(page.getByLabel('Add a row')).toBeVisible();
  });

  test('Next Week opens without Kim', async () => {
    await goToWeek(page, { link: 'Next Week', weekStart: addDays(thisWeek, 7) });
    const rows = page
      .getByRole('table', { name: 'Rota' })
      .getByRole('row')
      .filter({ has: page.getByRole('cell') });
    await expect(rows).toHaveText([/Alex Smith/, /Sam Jones/]);
  });

  test('Previous Week still leaves Kim off this Week', async () => {
    await goToWeek(page, { link: 'Previous Week', weekStart: thisWeek });
    const rows = page
      .getByRole('table', { name: 'Rota' })
      .getByRole('row')
      .filter({ has: page.getByRole('cell') });
    await expect(rows).toHaveText([/Alex Smith/, /Sam Jones/]);
  });

  test('Add row lists Kim on this Week', async () => {
    await page.getByLabel('Add a row').selectOption({ label: 'Kim Lee' });
    await page.getByRole('button', { name: 'Add row' }).click();
    await expect(page.getByRole('table', { name: 'Rota' }).getByRole('row', { name: 'Kim Lee' })).toBeVisible();
  });

  test('the already opened next Week now lists Kim', async () => {
    await goToWeek(page, { link: 'Next Week', weekStart: addDays(thisWeek, 7) });
    await expect(page.getByRole('table', { name: 'Rota' }).getByRole('row', { name: 'Kim Lee' })).toBeVisible();
  });
});

test.describe.serial('when the Owner removes Sam from the Week before a Copy Last Week', () => {
  let removedFrom: string;

  test.beforeAll(async ({ browser, baseURL }) => {
    await logInToNewVenue(browser, baseURL);
    removedFrom = addDays(await thisWeekShownTo(page, venueId), 35);
    await addShift(
      owner,
      { id: venueId, timeZone },
      { staffMemberId: alexId, date: removedFrom, startTime: '09:00', endTime: '17:00' },
    );
    await openWeek(removedFrom);
  });

  test('Remove takes Sam off the Week', async () => {
    await page.getByRole('button', { name: 'Remove Sam Jones from the Rota' }).click();
    await expect(page.getByRole('table', { name: 'Rota' }).getByRole('row', { name: 'Sam Jones' })).toHaveCount(0);
  });

  test('Next Week starts without Sam', async () => {
    await goToWeek(page, { link: 'Next Week', weekStart: addDays(removedFrom, 7) });
    const rows = page
      .getByRole('table', { name: 'Rota' })
      .getByRole('row')
      .filter({ has: page.getByRole('cell') });
    await expect(rows).toHaveText([/Alex Smith/]);
  });

  test('Copy Last Week lists Sam again', async () => {
    await page.getByRole('button', { name: 'Copy Last Week' }).click();
    await expect(page.getByRole('table', { name: 'Rota' }).getByRole('row', { name: 'Sam Jones' })).toBeVisible();
  });

  test("Monday's sheet lists Sam under Not working", async ({ browserName }, testInfo) => {
    await page
      .getByRole('columnheader')
      .filter({ hasText: formatLocalDate(addDays(removedFrom, 7)) })
      .getByRole('button')
      .click();
    await expect(page.getByRole('list', { name: 'Not working', exact: true })).toContainText('Sam Jones');
    await screenshotCloseUp(page.getByRole('dialog'), { name: 'not-working', browserName, testInfo });
  });
});

async function logInToNewVenue(browser: Browser, baseURL: string | undefined) {
  owner = await signUpOwner(baseURL);
  venueId = (await createVenue(owner, { name: venueName, timeZone })).id;
  kitchenRoleId = (await addRole(owner, { venueId, name: 'Kitchen' })).id;
  const floorRoleId = (await addRole(owner, { venueId, name: 'Floor' })).id;
  const barRoleId = (await addRole(owner, { venueId, name: 'Bar' })).id;
  samId = (await addStaffMember(owner, venueId, { name: 'Sam Jones', roleId: floorRoleId, email: 'sam@example.com' }))
    .id;
  await setStaffMemberRoles(owner, {
    venueId,
    staffMemberId: samId,
    roles: { roleIds: [floorRoleId, barRoleId, kitchenRoleId], usualRoleId: floorRoleId },
  });
  alexId = (await addStaffMember(owner, venueId, { name: 'Alex Smith', roleId: barRoleId, email: 'alex@example.com' }))
    .id;
  page = await openJourneyPage(browser);
  opened.push({ page, owner });
  await logIn(page, owner, venueName);
}

async function openWeek(weekStart: string) {
  await page.goto(`/venues/${venueId}/rota/${weekStart}`);
  await expect(page.getByRole('heading', { name: weekHeadingName(weekStart) })).toBeVisible();
}

async function holdCopyLastWeek() {
  const { promise: released, resolve } = Promise.withResolvers<boolean>();
  await page.route(/\/copy-last-week$/, async (route) => {
    await released;
    await route.fulfill({ status: 409, json: { code: apiErrorCode.rota_has_shifts } });
  });
  return () => resolve(true);
}
