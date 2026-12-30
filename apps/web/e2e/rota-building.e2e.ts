import { expect, test, type Page } from '@playwright/test';
import { addDays, daysBetween, formatLocalDate } from '@rota-ready/shared';
import { openJourneyPage, screenshotStep, screenshotCloseUp } from './journey-page';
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
  staffMemberNamed,
  weekHeadingName,
  type Owner,
} from './seed';

const venueName = 'The Rose & Crown';
const rotaWeekUrl = /\/rota\/\d{4}-\d{2}-\d{2}$/;

type StaffMemberDay = { staffMemberName: string; day: string };

test.describe.serial('Building the Rota', () => {
  let page: Page;
  let owner: Owner;
  let thisWeek: string;
  let plannedWeek: string;
  let nextWeek: string;
  let venueId: string;
  let kitchenRoleId: string;

  function weekHeading(weekStart: string) {
    return page.getByRole('heading', {
      name: weekHeadingName(weekStart),
    });
  }

  async function openRota(weekStart: string) {
    if (!rotaWeekUrl.test(page.url())) {
      await page.getByRole('tab', { name: 'Rota' }).click();
      await page.waitForURL(rotaWeekUrl);
    }
    const shownWeek = page.url().slice(-10);
    const weeksAway = daysBetween({ from: shownWeek, to: weekStart }) / 7;
    const link = weeksAway > 0 ? 'Next Week' : 'Previous Week';
    for (let step = 1; step <= Math.abs(weeksAway); step++) {
      const direction = Math.sign(weeksAway);
      await goToWeek(page, { link, weekStart: addDays(shownWeek, 7 * direction * step) });
    }
    await expect(weekHeading(weekStart)).toBeVisible();
  }

  async function blurWhatHasFocus() {
    await page.evaluate(() => (document.activeElement as HTMLElement).blur());
  }

  function rotaGrid() {
    return page.getByRole('table', { name: 'Rota' });
  }

  function rotaCell({ staffMemberName, day }: StaffMemberDay, weekStart = plannedWeek) {
    return rotaGrid()
      .getByRole('row', { name: staffMemberName })
      .getByRole('cell')
      .nth(1 + daysBetween({ from: weekStart, to: day }));
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone: 'Europe/London' });
    venueId = venue.id;
    kitchenRoleId = (await addRole(owner, { venueId: venue.id, name: 'Kitchen' })).id;
    const floor = await addRole(owner, { venueId: venue.id, name: 'Floor' });
    const bar = await addRole(owner, { venueId: venue.id, name: 'Bar' });
    const sam = await addStaffMember(owner, venue.id, {
      name: 'Sam Jones',
      roleId: floor.id,
      email: 'sam@example.com',
    });
    await setStaffMemberRoles(owner, {
      venueId: venue.id,
      staffMemberId: sam.id,
      roles: {
        roleIds: [floor.id, bar.id, kitchenRoleId],
        usualRoleId: floor.id,
      },
    });
    await addStaffMember(owner, venue.id, { name: 'Alex Smith', roleId: bar.id, email: 'alex@example.com' });
    page = await openJourneyPage(browser);
    await logIn(page, owner, venueName);
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo });
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test("opens this Week's Draft Rota listing everyone who works one of its Roles", async () => {
    await page.getByRole('tab', { name: 'Rota' }).click();
    await page.waitForURL(rotaWeekUrl);
    thisWeek = page.url().slice(-10);
    plannedWeek = addDays(thisWeek, 14);
    nextWeek = addDays(plannedWeek, 7);
    await expect(weekHeading(thisWeek)).toBeVisible();
    await expect(page.getByRole('tabpanel').getByText('Draft', { exact: true })).toBeVisible();
    await expect(
      rotaGrid()
        .getByRole('row')
        .filter({ has: page.getByRole('cell') }),
    ).toHaveText([/Alex Smith/, /Sam Jones/]);
    await expect(page.getByLabel('Add a row')).toHaveCount(0);
  });

  test('lists Jo, who joined after this Week was saved, with Add row', async () => {
    await addRotaRow(owner, venueId, {
      departmentName: 'Main',
      weekStart: thisWeek,
      staffMemberId: (await staffMemberNamed(owner, { venueId, name: 'Sam Jones' })).id,
    });
    await addStaffMember(owner, venueId, { name: 'Jo Bloggs', roleId: kitchenRoleId, email: 'jo@example.com' });
    await page.reload();
    await expect(rotaGrid().getByRole('row', { name: 'Jo Bloggs' })).toHaveCount(0);
    await page.getByLabel('Add a row').selectOption({ label: 'Jo Bloggs' });
    await page.getByRole('button', { name: 'Add row' }).click();
    await expect(
      rotaGrid()
        .getByRole('row')
        .filter({ has: page.getByRole('cell') }),
    ).toHaveText([/Alex Smith/, /Jo Bloggs/, /Sam Jones/]);
    await expect(page.getByLabel('Add a row')).toHaveCount(0);
  });

  test('starts next Week with the same rows', async () => {
    await goToWeek(page, { link: 'Next Week', weekStart: addDays(thisWeek, 7) });
    await expect(
      rotaGrid()
        .getByRole('row')
        .filter({ has: page.getByRole('cell') }),
    ).toHaveText([/Alex Smith/, /Jo Bloggs/, /Sam Jones/]);
    await goToWeek(page, { link: 'Previous Week', weekStart: thisWeek });
  });

  test('leaves focus alone when a refused Copy Last Week never had it, or its Week was left', async () => {
    const weekAfter = addDays(nextWeek, 7);
    const venue = { id: venueId, timeZone: 'Europe/London' };
    const alex = await staffMemberNamed(owner, { venueId, name: 'Alex Smith' });
    await addShift(owner, venue, { staffMemberId: alex.id, date: nextWeek, startTime: '09:00', endTime: '17:00' });
    await addShift(owner, venue, {
      staffMemberId: (await staffMemberNamed(owner, { venueId, name: 'Sam Jones' })).id,
      date: addDays(nextWeek, 3),
      startTime: '18:00',
      endTime: '23:00',
      roleId: kitchenRoleId,
      notes: 'Open up at 17:45',
    });
    await openRota(weekAfter);
    const copy = page.getByRole('button', { name: 'Copy Last Week' });
    const refusals = page.locator('[data-sonner-toast]').filter({ hasText: 'This Week already has Shifts' });
    let release: (() => void) | undefined;
    await page.route(/\/copy-last-week$/, async (route) => {
      await new Promise<void>((resolve) => (release = resolve));
      await route.fulfill({ status: 409, json: { code: 'rota_has_shifts' } });
    });

    await blurWhatHasFocus();
    await copy.dispatchEvent('click');
    await expect(copy).toBeDisabled();
    release?.();
    await expect(refusals).toHaveCount(1);
    await expect(page.locator('body')).toBeFocused();

    await copy.press('Enter');
    await expect(copy).toBeDisabled();
    await openRota(nextWeek);
    await blurWhatHasFocus();
    release?.();
    await expect(refusals).toHaveCount(2);
    await expect(page.locator('body')).toBeFocused();
    await page.unroute(/\/copy-last-week$/);
  });

  test('fills the empty Week after next with Copy Last Week, keeping times, Role and notes', async () => {
    const weekAfter = addDays(nextWeek, 7);
    await openRota(weekAfter);
    await expect(page.getByRole('button', { name: 'Publish' })).toBeDisabled();
    await expect(page.getByRole('button', { name: 'Publish' })).toHaveAccessibleDescription(
      'Add a Shift before you Publish.',
    );
    await page.getByRole('button', { name: 'Copy Last Week' }).click();
    await expect(page.getByRole('button', { name: 'Publish' })).toBeEnabled();
    await expect(rotaCell({ staffMemberName: 'Alex Smith', day: weekAfter }, weekAfter)).toHaveText('09:00–17:00');
    await expect(rotaCell({ staffMemberName: 'Sam Jones', day: addDays(weekAfter, 3) }, weekAfter)).toHaveText(
      '18:00–23:00KitchenOpen up at 17:45',
    );
    await expect(page.getByRole('tabpanel').getByText('Draft', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Copy Last Week' })).toHaveCount(0);
    await expect(page.getByRole('heading', { level: 2, name: /^Week of/ })).toBeFocused();
  });

  test('keeps the copied Shifts after a reload', async () => {
    const weekAfter = addDays(nextWeek, 7);
    await page.reload();
    await expect(rotaCell({ staffMemberName: 'Alex Smith', day: weekAfter }, weekAfter)).toHaveText('09:00–17:00');
    await expect(rotaCell({ staffMemberName: 'Sam Jones', day: addDays(weekAfter, 3) }, weekAfter)).toHaveText(
      '18:00–23:00KitchenOpen up at 17:45',
    );
  });

  test("shows a row added to this Week on a later Week that was already open and isn't saved", async () => {
    await addStaffMember(owner, venueId, { name: 'Kim Lee', roleId: kitchenRoleId, email: 'kim@example.com' });
    await page.reload();
    await openRota(thisWeek);
    await openRota(addDays(thisWeek, 7));
    await expect(rotaGrid().getByRole('row', { name: 'Kim Lee' })).toHaveCount(0);
    await openRota(thisWeek);
    await page.getByLabel('Add a row').selectOption({ label: 'Kim Lee' });
    await page.getByRole('button', { name: 'Add row' }).click();
    await expect(rotaGrid().getByRole('row', { name: 'Kim Lee' })).toBeVisible();
    await openRota(addDays(thisWeek, 7));
    await expect(rotaGrid().getByRole('row', { name: 'Kim Lee' })).toBeVisible();
  });

  test('lists someone removed from a Week again after Copy Last Week, under Not working', async ({
    browserName,
  }, testInfo) => {
    const removedFrom = addDays(thisWeek, 35);
    const copiedInto = addDays(removedFrom, 7);
    const alex = await staffMemberNamed(owner, { venueId, name: 'Alex Smith' });
    await addShift(
      owner,
      { id: venueId, timeZone: 'Europe/London' },
      { staffMemberId: alex.id, date: removedFrom, startTime: '09:00', endTime: '17:00' },
    );
    await page.goto(`/venues/${venueId}/rota/${removedFrom}`);
    await page.getByRole('button', { name: 'Remove Jo Bloggs from the Rota' }).click();
    await expect(rotaGrid().getByRole('row', { name: 'Jo Bloggs' })).toHaveCount(0);
    await openRota(copiedInto);
    await expect(rotaGrid().getByRole('row', { name: 'Jo Bloggs' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Copy Last Week' }).click();
    await expect(rotaGrid().getByRole('row', { name: 'Jo Bloggs' })).toBeVisible();
    await page
      .getByRole('columnheader')
      .filter({ hasText: formatLocalDate(copiedInto) })
      .getByRole('button')
      .click();
    const notWorking = page.getByRole('list', { name: 'Not working', exact: true });
    await expect(notWorking).toContainText('Jo Bloggs');
    await screenshotCloseUp(page.getByRole('dialog'), { name: 'not-working', browserName, testInfo });
  });
});
