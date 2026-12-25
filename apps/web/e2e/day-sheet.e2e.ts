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
  weekHeadingName,
} from './seed';
import { resizeWindow } from './resize-window';

const venueName = 'The Plough';
const timeZone = 'Europe/London';
const computer = { width: 1280, height: 800 };
const SHEET_WIDTH_PX = 512;
const MONDAY = 0;
const TUESDAY = 1;
const SUNDAY = 6;
const SHEET_PADDING_PX = 16;
const short = { width: computer.width, height: 360 };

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
    return page.getByRole('heading', { name: weekHeadingName(week) });
  }

  function nextDayOf(offset: number) {
    return sheetOf(offset).getByRole('button', { name: /^Next day/ });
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
    const bo = await addStaffMember(owner, venue.id, { name: 'Bo Birch', roleId: chef.id, email: 'bo@example.com' });
    page = await openJourneyPage(browser, { viewport: computer });
    await logIn(page, owner, venueName);
    week = addDays(await thisWeekShownTo(page, venue.id), 7);
    await addShift(owner, venue, { staffMemberId: ana.id, date: week, startTime: '09:00', endTime: '17:00' });
    const sunday = addDays(week, SUNDAY);
    await addShift(owner, venue, { staffMemberId: bo.id, date: sunday, startTime: '12:00', endTime: '16:00' });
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

  test('opens down the right side, with focus inside and only a next day button on Monday', async ({
    browserName,
  }, testInfo) => {
    await openSheetOf(MONDAY);
    await expect
      .poll(() => sheetOf(MONDAY).boundingBox())
      .toEqual({ x: computer.width - SHEET_WIDTH_PX, y: 0, width: SHEET_WIDTH_PX, height: computer.height });
    await expect(sheetOf(MONDAY).locator(':focus')).toHaveCount(1);
    await expect(page.locator('[data-slot="sheet-overlay"]')).toHaveCount(0);
    await expect(sheetOf(MONDAY).getByRole('button', { name: /^Previous day/ })).toHaveCount(0);
    await expect(nextDayOf(MONDAY)).toBeVisible();
    await screenshotCloseUp(sheetOf(MONDAY), { name: 'sheet', browserName, testInfo });
  });

  test('goes from Monday to Sunday with the next day button, past the headings under the sheet', async ({
    browserName,
  }, testInfo) => {
    await nextDayOf(MONDAY).focus();
    for (let offset = MONDAY; offset < SUNDAY; offset += 1) {
      await expect(nextDayOf(offset)).toBeFocused();
      await page.keyboard.press('Enter');
    }
    await expect(sheetOf(SUNDAY).getByRole('list', { name: 'Working', exact: true })).toContainText('Bo Birch');
    await expect(nextDayOf(SUNDAY)).toHaveCount(0);
    await expect(sheetOf(SUNDAY).getByRole('button', { name: /^Previous day/ })).toBeVisible();
    await expect(sheetOf(SUNDAY).getByRole('button', { name: /^Previous day/ })).toBeFocused();
    await screenshotCloseUp(sheetOf(SUNDAY), { name: 'sunday', browserName, testInfo });
  });

  test('keeps focus in the sheet going back to Monday with the previous day button', async () => {
    for (let offset = SUNDAY; offset > MONDAY; offset -= 1) {
      await page.keyboard.press('Enter');
    }
    await expect(nextDayOf(MONDAY)).toBeFocused();
    for (let offset = MONDAY; offset < SUNDAY; offset += 1) {
      await nextDayOf(offset).click();
    }
    await expect(sheetOf(SUNDAY)).toBeVisible();
  });

  test('keeps the day buttons at the bottom while the list scrolls', async () => {
    await resizeWindow(page, short);
    const previous = sheetOf(SUNDAY).getByRole('button', { name: /^Previous day/ });
    const notWorking = sheetOf(SUNDAY).getByRole('list', { name: 'Not working', exact: true });
    await expect(notWorking).not.toBeInViewport({ ratio: 1 });
    await notWorking.scrollIntoViewIfNeeded();
    await expect(notWorking).toBeInViewport();
    const box = await previous.boundingBox();
    expect((box?.y ?? 0) + (box?.height ?? 0)).toBe(short.height - SHEET_PADDING_PX);
    await resizeWindow(page, computer);
  });

  test('shows Monday again from its heading after the buttons moved away from it', async () => {
    await dayHeading(MONDAY).click();
    await expect(sheetOf(MONDAY)).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(1);
  });

  test('closes on the heading of the day it shows, after a day button moved it there', async () => {
    await nextDayOf(MONDAY).click();
    await expect(sheetOf(TUESDAY)).toBeVisible();
    await dayHeading(TUESDAY).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(dayHeading(TUESDAY)).toBeFocused();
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

  test('takes over from that panel on a day heading, and gives way to the name again', async () => {
    const panel = page.getByRole('dialog', { name: 'Bo Birch' });
    await openSheetOf(TUESDAY);
    await expect(page.getByRole('dialog')).toHaveCount(1);
    await expect(sheetOf(TUESDAY).locator(':focus')).toHaveCount(1);
    await page.getByRole('button', { name: 'Bo Birch: weekends and Bank Holidays' }).click();
    await expect(panel).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(1);
    await expect(panel.locator(':focus')).toHaveCount(1);
  });

  test('stays open across the computer and phone widths, and stays closed once closed', async () => {
    const tablet = { width: 800, height: 900 };
    const phoneLayoutBar = page.locator('[data-slot="phone-rota-bar"]');
    const close = sheetOf(MONDAY).getByRole('button', { name: 'Close' });
    await openSheetOf(MONDAY);
    await resizeWindow(page, tablet);
    await expect(sheetOf(MONDAY)).toBeVisible();
    await close.click();
    await expect(phoneLayoutBar).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await openSheetOf(MONDAY);
    await resizeWindow(page, computer);
    await expect(sheetOf(MONDAY)).toBeVisible();
    await sheetOf(MONDAY).getByRole('button', { name: 'Back' }).click();
    await expect(phoneLayoutBar).toBeHidden();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });
});
