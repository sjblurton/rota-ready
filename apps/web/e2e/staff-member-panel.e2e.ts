import { addDays } from '@rota-ready/shared';
import { expect, test, type Page } from '@playwright/test';
import { openJourneyPage, pickTime, screenshotCloseUp, screenshotStep } from './journey-page';
import {
  addDepartment,
  addRole,
  addRoleToDepartment,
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

const venueName = 'The Bell';
const timeZone = 'Europe/London';
const computer = { width: 1280, height: 800 };
const SHEET_WIDTH_PX = 512;

test.describe.serial('The Staff Member panel beside the Rota on a computer', () => {
  let page: Page;
  let owner: Owner;
  let venueId: string;
  let rotaPath: string;
  let week: string;

  function nameOf(name: string) {
    return page.getByRole('button', { name: `${name}: weekends and Bank Holidays` });
  }

  function sheetOf(name: string) {
    return page.getByRole('dialog', { name });
  }

  function weekHeading() {
    return page.getByRole('heading', { name: weekHeadingName(week) });
  }

  async function openSheetOf(name: string) {
    await nameOf(name).click();
    await expect(sheetOf(name)).toBeVisible();
    await expect(sheetOf(name).getByText('Loading…')).toHaveCount(0);
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone });
    venueId = venue.id;
    const chef = await addRole(owner, { venueId: venue.id, name: 'Chef' });
    const ana = await addStaffMember(owner, venue.id, { name: 'Ana Ash', roleId: chef.id, email: 'ana@example.com' });
    const bo = await addStaffMember(owner, venue.id, { name: 'Bo Birch', roleId: chef.id, email: 'bo@example.com' });
    page = await openJourneyPage(browser, { viewport: computer });
    await logIn(page, owner, venueName);
    week = addDays(await thisWeekShownTo(page, venue.id), 7);
    for (const staffMemberId of [ana.id, bo.id]) {
      await addShift(owner, venue, { staffMemberId, date: addDays(week, 1), startTime: '09:00', endTime: '17:00' });
    }
    rotaPath = `/venues/${venue.id}/rota/${week}`;
    await page.goto(rotaPath);
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo, viewportOnly: true });
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test('opens down the right side, with focus inside and the Rota not covered by a backdrop', async ({
    browserName,
  }, testInfo) => {
    await openSheetOf('Ana Ash');
    await expect
      .poll(() => sheetOf('Ana Ash').boundingBox())
      .toEqual({ x: computer.width - SHEET_WIDTH_PX, y: 0, width: SHEET_WIDTH_PX, height: computer.height });
    await expect(sheetOf('Ana Ash').locator(':focus')).toHaveCount(1);
    await expect(page.locator('[data-slot="sheet-overlay"]')).toHaveCount(0);
    await screenshotCloseUp(sheetOf('Ana Ash'), { name: 'sheet', browserName, testInfo });
  });

  test('stays open while the Owner uses the Rota beside it', async () => {
    await weekHeading().click();
    await expect(sheetOf('Ana Ash')).toBeVisible();
  });

  test('switches to another name in one click, and takes focus with it', async ({ browserName }, testInfo) => {
    await openSheetOf('Bo Birch');
    await expect(page.getByRole('dialog')).toHaveCount(1);
    await expect(sheetOf('Bo Birch').locator(':focus')).toHaveCount(1);
    await screenshotCloseUp(sheetOf('Bo Birch'), { name: 'switched-sheet', browserName, testInfo });
  });

  test('closes on the same name, which keeps focus', async () => {
    await nameOf('Bo Birch').click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(nameOf('Bo Birch')).toBeFocused();
  });

  test('closes on ✕ and returns focus to the name', async () => {
    await openSheetOf('Ana Ash');
    await sheetOf('Ana Ash').getByRole('button', { name: 'Close' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(nameOf('Ana Ash')).toBeFocused();
  });

  test('closes on Escape from the Rota, and returns focus to the name', async () => {
    await openSheetOf('Ana Ash');
    await weekHeading().click();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(nameOf('Ana Ash')).toBeFocused();
  });

  test('closes on Back, staying on the Rota, with focus back on the name', async () => {
    await page.goto(`/venues/${venueId}/rota/${addDays(week, -7)}`);
    await goToWeek(page, { link: 'Next Week', weekStart: week });
    await openSheetOf('Ana Ash');
    await page.goBack();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(nameOf('Ana Ash')).toBeFocused();
    await expect(page).toHaveURL(new RegExp(`${rotaPath}$`));
  });

  test('keeps the sheet open behind a Shift being edited from it', async () => {
    await openSheetOf('Ana Ash');
    await sheetOf('Ana Ash')
      .getByRole('button', { name: /Ana Ash's Shift on .*09:00–17:00/ })
      .click();
    await expect(page.getByRole('dialog', { name: 'Edit Shift' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name: 'Edit Shift' })).toBeHidden();
    await expect(sheetOf('Ana Ash')).toBeVisible();
  });

  test('shows the Staff Link over the sheet, and Escape, Back and ✕ close only the link', async ({
    browserName,
  }, testInfo) => {
    const opener = sheetOf('Ana Ash').getByRole('button', { name: 'Staff Link for Ana Ash' });
    const link = page.getByRole('dialog', { name: "Ana Ash's Staff Link" });
    await screenshotCloseUp(sheetOf('Ana Ash'), { name: 'sheet-with-staff-link', browserName, testInfo });
    await opener.click();
    await expect(link.getByRole('button', { name: 'Copy link' })).toBeVisible();
    await screenshotCloseUp(link, { name: 'link-over-sheet', browserName, testInfo });
    await link.getByRole('button', { name: 'Copy link' }).click();
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toMatch(/\/s\/[^/]+$/);
    await page.keyboard.press('Escape');
    await expect(link).toBeHidden();
    await expect(opener).toBeFocused();
    await opener.click();
    await expect(link).toBeVisible();
    await page.goBack();
    await expect(link).toBeHidden();
    await expect(opener).toBeFocused();
    await opener.click();
    await link.getByRole('button', { name: 'Close' }).click();
    await expect(link).toBeHidden();
    await expect(opener).toBeFocused();
    await expect(sheetOf('Ana Ash')).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`${rotaPath}$`));
  });

  test('adds another Shift from Edit Shift in the sheet, and shows both in This Week', async ({
    browserName,
  }, testInfo) => {
    const sheet = sheetOf('Ana Ash');
    const edit = page.getByRole('dialog', { name: 'Edit Shift' });
    const add = page.getByRole('dialog', { name: 'Add a Shift' });
    const laterShift = sheet.getByRole('button', { name: /Ana Ash's Shift on .*18:00–22:00/ });
    await sheet.getByRole('button', { name: /Ana Ash's Shift on .*09:00–17:00/ }).click();
    await pickTime(edit, 'End', '13:00');
    await edit.getByRole('button', { name: 'Add another Shift' }).click();
    await pickTime(add, 'Start', '18:00');
    await pickTime(add, 'End', '22:00');
    await add.getByRole('button', { name: 'Add Shift' }).click();
    await expect(add).toBeHidden();
    await expect(sheet.getByRole('button', { name: /Ana Ash's Shift on .*09:00–13:00/ })).toBeVisible();
    await expect(laterShift).toBeVisible();
    await screenshotCloseUp(sheet, { name: 'two-shifts', browserName, testInfo });
    await expect(sheet.getByRole('button', { name: /Ana Ash's Shift on .*09:00–13:00/ })).toBeFocused();
  });

  test('returns focus to the edited Shift in the sheet when Add a Shift is closed', async () => {
    const laterShift = sheetOf('Ana Ash').getByRole('button', { name: /Ana Ash's Shift on .*18:00–22:00/ });
    const add = page.getByRole('dialog', { name: 'Add a Shift' });
    await laterShift.click();
    await page.getByRole('dialog', { name: 'Edit Shift' }).getByRole('button', { name: 'Add another Shift' }).click();
    await expect(add).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(add).toBeHidden();
    await expect(laterShift).toBeFocused();
  });
});

test.describe.serial('when somebody also has a Shift in another Department', () => {
  let page: Page;
  let owner: Owner;

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone });
    const chef = await addRole(owner, { venueId: venue.id, name: 'Chef' });
    await addDepartment(owner, venue.id, { name: 'Bar' });
    const barStaff = await addRoleToDepartment(owner, { venueId: venue.id, name: 'Bar staff', departmentName: 'Bar' });
    const ana = await addStaffMember(owner, venue.id, { name: 'Ana Ash', roleId: chef.id });
    const roles = { roleIds: [chef.id, barStaff.id], usualRoleId: chef.id };
    await setStaffMemberRoles(owner, { venueId: venue.id, staffMemberId: ana.id, roles });
    page = await openJourneyPage(browser, { viewport: computer });
    await logIn(page, owner, venueName);
    const week = addDays(await thisWeekShownTo(page, venue.id), 7);
    const shift = { staffMemberId: ana.id, date: addDays(week, 1), startTime: '09:00', endTime: '17:00' };
    await addShift(owner, venue, shift);
    const barShift = { ...shift, date: addDays(week, 2), endTime: '19:00', roleId: barStaff.id, departmentName: 'Bar' };
    await addShift(owner, venue, barShift);
    const bo = await addStaffMember(owner, venue.id, { name: 'Bo Birch', roleId: chef.id });
    await setStaffMemberRoles(owner, { venueId: venue.id, staffMemberId: bo.id, roles });
    await addShift(owner, venue, { ...shift, staffMemberId: bo.id });
    await addShift(owner, venue, { ...barShift, staffMemberId: bo.id });
    await page.goto(`/venues/${venue.id}/rota/${week}`);
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test('This Week says how many hours are there', async ({ browserName }, testInfo) => {
    await page.getByRole('button', { name: 'Ana Ash: weekends and Bank Holidays' }).click();
    const sheet = page.getByRole('dialog', { name: 'Ana Ash' });
    await expect(sheet.getByText('10h in Bar, not listed here')).toBeVisible();
    await screenshotCloseUp(sheet, { name: 'other-department', browserName, testInfo });
  });
});
