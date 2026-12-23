import { addDays, formatLocalDate } from '@rota-ready/shared';
import { expect, test, type Page } from '@playwright/test';
import { openJourneyPage, screenshotCloseUp, screenshotStep } from './journey-page';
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

const venueName = 'The Plough';
const timeZone = 'Europe/London';
const computer = { width: 1280, height: 800 };
const SHEET_WIDTH_PX = 512;
const MONDAY = 0;
const TUESDAY = 1;

test.describe.serial('The day sheet beside the Rota on a computer', () => {
  let page: Page;
  let owner: Owner;
  let venueId: string;
  let rotaPath: string;
  let week: string;

  function dayHeading(offset: number) {
    return page
      .getByRole('columnheader')
      .filter({ hasText: formatLocalDate(addDays(week, offset)) })
      .getByRole('button');
  }

  function sheetOf(offset: number) {
    return page.getByRole('dialog', { name: formatLocalDate(addDays(week, offset)) });
  }

  function weekHeading() {
    return page.getByRole('heading', { name: `Week of ${formatLocalDate(week, { withYear: true })}` });
  }

  async function openSheetOf(offset: number) {
    await dayHeading(offset).click();
    await expect(sheetOf(offset)).toBeVisible();
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone });
    venueId = venue.id;
    const chef = await addRole(owner, { venueId: venue.id, name: 'Chef' });
    const ana = await addStaffMember(owner, venue.id, { name: 'Ana Ash', roleId: chef.id, email: 'ana@example.com' });
    await addStaffMember(owner, venue.id, { name: 'Bo Birch', roleId: chef.id, email: 'bo@example.com' });
    page = await openJourneyPage(browser, { viewport: computer });
    await logIn(page, owner, venueName);
    week = addDays(await thisWeekShownTo(page, venue.id), 7);
    await addShift(owner, venue, { staffMemberId: ana.id, date: week, startTime: '09:00', endTime: '17:00' });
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

  test('opens down the right side, with focus inside and no previous or next day buttons', async ({
    browserName,
  }, testInfo) => {
    await openSheetOf(MONDAY);
    await expect
      .poll(() => sheetOf(MONDAY).boundingBox())
      .toEqual({ x: computer.width - SHEET_WIDTH_PX, y: 0, width: SHEET_WIDTH_PX, height: computer.height });
    await expect(sheetOf(MONDAY).locator(':focus')).toHaveCount(1);
    await expect(page.locator('[data-slot="sheet-overlay"]')).toHaveCount(0);
    await expect(sheetOf(MONDAY).getByRole('button', { name: /^(Previous|Next) day/ })).toHaveCount(0);
    await screenshotCloseUp(sheetOf(MONDAY), { name: 'sheet', browserName, testInfo });
  });

  test('switches to another day in one click on its heading, and takes focus with it', async () => {
    await openSheetOf(TUESDAY);
    await expect(page.getByRole('dialog')).toHaveCount(1);
    await expect(sheetOf(TUESDAY).locator(':focus')).toHaveCount(1);
  });

  test('closes on the same heading, which keeps focus', async () => {
    await dayHeading(TUESDAY).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(dayHeading(TUESDAY)).toBeFocused();
  });

  test('closes on ✕ and returns focus to the heading', async () => {
    await openSheetOf(MONDAY);
    await sheetOf(MONDAY).getByRole('button', { name: 'Close' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(dayHeading(MONDAY)).toBeFocused();
  });

  test('closes on Escape from the Rota, and returns focus to the heading', async () => {
    await openSheetOf(MONDAY);
    await weekHeading().click();
    await expect(sheetOf(MONDAY)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(dayHeading(MONDAY)).toBeFocused();
  });

  test('closes on Back, staying on the Rota, with focus back on the heading', async () => {
    await page.goto(`/venues/${venueId}/rota/${addDays(week, -7)}`);
    await page.getByRole('link', { name: 'Next Week' }).click();
    await expect(weekHeading()).toBeVisible();
    await openSheetOf(MONDAY);
    await page.goBack();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(dayHeading(MONDAY)).toBeFocused();
    await expect(page).toHaveURL(new RegExp(`${rotaPath}$`));
  });

  test('keeps the sheet open behind a Shift being edited from it', async () => {
    await openSheetOf(MONDAY);
    const edit = sheetOf(MONDAY).getByRole('button', { name: /^Edit Ana Ash's Shift/ });
    await edit.click();
    await expect(page.getByRole('dialog', { name: 'Edit Shift' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name: 'Edit Shift' })).toBeHidden();
    await expect(sheetOf(MONDAY)).toBeVisible();
    await expect(edit).toBeFocused();
  });

  test('gives way to a Staff Member panel opened from the Rota beside it', async () => {
    await page.getByRole('button', { name: 'Bo Birch: weekends and Bank Holidays' }).click();
    await expect(page.getByRole('dialog', { name: 'Bo Birch' })).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(1);
  });
});
