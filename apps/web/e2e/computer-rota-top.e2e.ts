import { addDays } from '@rota-ready/shared';
import { expect, test, type Page } from '@playwright/test';
import { openJourneyPage, openSection, pickTime, screenshotCloseUp, screenshotStep } from './journey-page';
import { resizeWindow } from './resize-window';
import {
  addRole,
  addShift,
  addStaffMember,
  createVenue,
  logIn,
  setStaffMemberHours,
  signUpOwner,
  thisWeekShownTo,
  type Owner,
} from './seed';

const venueName = 'The Bell';
const longName = 'Bartholomew Alexander Featherstonehaugh-Cholmondeley of Little Wittering and the Marshes';
const others = ['Cat Ng', 'Dee Park', 'Eve Ross', 'Fay Hall', 'Gus Webb', 'Hal Cole', 'Ian Ward', 'Jo Bloggs'];

test.describe.serial('The top of the Rota on a computer', () => {
  let page: Page;
  let owner: Owner;
  let venueId: string;
  let week: string;
  let lineTop: number;
  let gridTop: number;

  function announced() {
    return page.getByRole('status').filter({ hasText: /\d+ warnings?\./ });
  }

  function foldedLine(name: string | RegExp) {
    return page.getByRole('button', { name, expanded: false });
  }

  function rotaGrid() {
    return page.getByRole('table', { name: 'Rota' });
  }

  function otherWarnings() {
    return page.getByRole('list', { name: 'Other warnings' });
  }

  function dayNames() {
    return rotaGrid().getByRole('columnheader').nth(1);
  }

  async function topOf(locator: ReturnType<Page['locator']>) {
    return Math.round(await locator.evaluate((element) => element.getBoundingClientRect().top + window.scrollY));
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone: 'Europe/London' });
    venueId = venue.id;
    const bar = await addRole(owner, { venueId, name: 'Bar' });
    const add = (name: string) => addStaffMember(owner, venueId, { name, roleId: bar.id });
    const sam = await add('Alex Smith');
    const bo = await add('Bo Jones');
    for (const name of others) {
      await add(name);
    }
    const long = await add(longName);
    for (const staffMember of [sam, bo, long]) {
      await setStaffMemberHours(owner, {
        venueId,
        staffMemberId: staffMember.id,
        hours: { targetHours: null, maximumHours: 4 },
      });
    }
    page = await openJourneyPage(browser);
    await logIn(page, owner, venueName);
    week = addDays(await thisWeekShownTo(page, venueId), 7);
    const shift = (staffMemberId: string, date: string) =>
      addShift(owner, venue, { staffMemberId, date, startTime: '09:00', endTime: '17:00' });
    await shift(sam.id, week);
    await shift(long.id, addDays(week, 7));
    await shift(sam.id, addDays(week, 14));
    await shift(long.id, addDays(week, 14));
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo });
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test('shows the only warning in its own words', async ({ browserName }, testInfo) => {
    await page.goto(`/venues/${venueId}/rota/${week}`);
    await expect(otherWarnings()).toHaveText('Alex Smith: 8h this Week, over the Maximum of 4h');
    await expect(foldedLine(/warning|Maximum/)).toHaveCount(0);
    await screenshotCloseUp(otherWarnings().locator('../..'), { name: 'one-warning', browserName, testInfo });
    gridTop = await topOf(rotaGrid());
  });

  test('folds a second warning into the same line', async ({ browserName }, testInfo) => {
    await page
      .getByRole('button', { name: /^Add Shift for Bo Jones/ })
      .first()
      .click();
    const dialog = page.getByRole('dialog', { name: 'Add a Shift' });
    await pickTime(dialog, 'Start', '09:00');
    await pickTime(dialog, 'End', '17:00');
    await dialog.getByRole('button', { name: 'Add Shift' }).click();
    await expect(foldedLine('2 warnings')).toBeVisible();
    await screenshotCloseUp(foldedLine('2 warnings'), { name: 'two-warnings', browserName, testInfo });
  });

  test('announces the new number', async () => {
    await expect(announced()).toHaveText('2 warnings. You can still save and Publish.');
  });

  test('leaves the grid where it was', async () => {
    expect(await topOf(rotaGrid())).toBe(gridTop);
  });

  test('opens the warnings from the line', async ({ browserName }, testInfo) => {
    const line = page.getByRole('button', { name: '2 warnings' });
    lineTop = await topOf(line);
    await openSection(line, otherWarnings());
    await expect(otherWarnings().getByRole('listitem')).toHaveCount(2);
    await screenshotCloseUp(line.locator('../..'), { name: 'open-warnings', browserName, testInfo });
  });

  test('keeps the pressed line where it was', async () => {
    expect(await topOf(page.getByRole('button', { name: '2 warnings' }))).toBe(lineTop);
  });

  test('shows a short title for one warning too long for the line', async ({ browserName }, testInfo) => {
    await resizeWindow(page, { width: 1024, height: 720 });
    await page.goto(`/venues/${venueId}/rota/${addDays(week, 7)}`);
    const line = foldedLine(`${longName}: over Maximum Hours`);
    await expect(line).toBeVisible();
    await screenshotCloseUp(line, { name: 'long-warning', browserName, testInfo });
  });

  test('opens the long warning', async ({ browserName }, testInfo) => {
    const line = page.getByRole('button', { name: `${longName}: over Maximum Hours` });
    await openSection(line, otherWarnings());
    await expect(otherWarnings()).toHaveText(`${longName}: 8h this Week, over the Maximum of 4h`);
    await screenshotCloseUp(line.locator('../..'), { name: 'open-long-warning', browserName, testInfo });
  });

  test('shows the short title once only the long warning is left', async () => {
    await page.goto(`/venues/${venueId}/rota/${addDays(week, 14)}`);
    await rotaGrid()
      .getByRole('button', { name: /^Edit Alex Smith's Shift/ })
      .click();
    await page.getByRole('dialog', { name: 'Edit Shift' }).getByRole('button', { name: 'Delete Shift' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click();
    await expect(foldedLine(`${longName}: over Maximum Hours`)).toBeVisible();
  });

  test('shows the whole key when its line is pressed', async ({ browserName }, testInfo) => {
    const line = page.getByRole('button', { name: 'Key' });
    await openSection(line, page.getByRole('list', { name: 'Key' }));
    await expect(page.getByRole('list', { name: 'Key' }).getByRole('listitem')).toHaveCount(6);
    await screenshotCloseUp(rotaGrid(), { name: 'grid', browserName, testInfo });
  });

  test('keeps the day names in view at the bottom of the Rota', async ({ browserName }, testInfo) => {
    await page.goto(`/venues/${venueId}/rota/${week}`);
    await page
      .getByRole('button', { name: /^Add Shift for Jo Bloggs/ })
      .last()
      .scrollIntoViewIfNeeded();
    await expect(dayNames()).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole('button', { name: 'Key' })).not.toBeInViewport();
    await screenshotCloseUp(dayNames().locator('..'), { name: 'day-names', browserName, testInfo });
  });

  test('keeps a warned Shift clear of the day names', async () => {
    await page.evaluate(() => window.scrollTo(0, 0));
    await openSection(page.getByRole('button', { name: '2 warnings' }), otherWarnings());
    await otherWarnings()
      .getByRole('button', { name: /^Bo Jones/ })
      .click();
    const boName = rotaGrid().getByRole('button', { name: 'Bo Jones', exact: false }).first();
    await expect(boName).toBeFocused();
    const headings = await dayNames().boundingBox();
    const row = await boName.boundingBox();
    expect(row?.y ?? 0).toBeGreaterThanOrEqual((headings?.y ?? 0) + (headings?.height ?? 0));
  });
});
