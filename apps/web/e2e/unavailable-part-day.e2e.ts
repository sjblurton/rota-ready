import { addDays, formatLocalDate } from '@rota-ready/shared';
import { expect, test, type Page } from '@playwright/test';
import { openJourneyPage, pickTime, screenshotCloseUp, screenshotStep } from './journey-page';
import {
  addRole,
  addShift,
  addStaffMember,
  addUnavailableEveryWeek,
  createVenue,
  logIn,
  signUpOwner,
  thisWeekShownTo,
  type Owner,
} from './seed';

const venueName = 'The Fox';
const timeZone = 'Europe/London';

test.describe.serial('when a Staff Member is Unavailable for part of a day', () => {
  let page: Page;
  let owner: Owner;
  let monday: string;

  function row() {
    return page.getByRole('table').getByRole('row').filter({ hasText: 'Priya Shah' });
  }

  function mondayCell() {
    return row().getByRole('cell').nth(1);
  }

  function mark() {
    return mondayCell().getByRole('button', { name: 'Unavailable before 12:00' });
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone });
    const bar = await addRole(owner, { venueId: venue.id, name: 'Bar' });
    const priya = await addStaffMember(owner, venue.id, {
      name: 'Priya Shah',
      roleId: bar.id,
      email: 'priya@example.com',
    });
    await addUnavailableEveryWeek(owner, {
      venueId: venue.id,
      staffMemberId: priya.id,
      entry: { days: 'monday', time: 'before', endsAt: '12:00' },
    });
    page = await openJourneyPage(browser);
    await logIn(page, owner, venueName);
    monday = addDays(await thisWeekShownTo(page, venue.id), 14);
    await page.goto(`/venues/${venue.id}/rota/${monday}`);
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo });
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test('splits the empty day, half red, with the time on it', async ({ browserName }, testInfo) => {
    await expect(mark()).toHaveText('before 12:00');
    await expect(mondayCell()).toHaveCSS('background-image', /^linear-gradient\(to right bottom/);
    await screenshotCloseUp(row(), { name: 'part-day-empty', browserName, testInfo });
  });

  test('takes the red away when a Shift clear of the morning is added', async ({ browserName }, testInfo) => {
    await mondayCell()
      .getByRole('button', { name: `Add Shift for Priya Shah, ${formatLocalDate(monday)}` })
      .click();
    const dialog = page.getByRole('dialog', { name: 'Add a Shift' });
    await pickTime(dialog, 'Start', '12:00');
    await pickTime(dialog, 'End', '17:00');
    await dialog.getByRole('button', { name: 'Add Shift', exact: true }).click();
    await expect(dialog).toHaveCount(0);
    await expect(mondayCell()).toHaveCSS('background-image', 'none');
    await expect(mondayCell()).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    await expect(mark()).toBeVisible();
    await screenshotCloseUp(row(), { name: 'part-day-clear', browserName, testInfo });
  });

  test('fills the day and warns when the Shift is moved into the morning', async ({ browserName }, testInfo) => {
    await mondayCell()
      .getByRole('button', { name: /^Edit Priya Shah's Shift/ })
      .click();
    const dialog = page.getByRole('dialog', { name: 'Edit Shift' });
    await pickTime(dialog, 'Start', '09:00');
    await dialog.getByRole('button', { name: 'Save changes' }).click();
    await expect(dialog).toHaveCount(0);
    await expect(mondayCell().getByText('Unavailable', { exact: true })).toBeVisible();
    await expect(mondayCell()).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    await screenshotCloseUp(row(), { name: 'part-day-clash', browserName, testInfo });
  });

  test('brings the half red back when the Shift is deleted', async () => {
    await mondayCell()
      .getByRole('button', { name: /^Edit Priya Shah's Shift/ })
      .click();
    await page.getByRole('dialog', { name: 'Edit Shift' }).getByRole('button', { name: 'Delete Shift' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click();
    await expect(mondayCell()).toHaveCSS('background-image', /^linear-gradient\(to right bottom/);
  });
});

test.describe.serial('when a Shift from the night before runs into the Unavailable time', () => {
  let page: Page;
  let owner: Owner;

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone });
    const bar = await addRole(owner, { venueId: venue.id, name: 'Bar' });
    const tom = await addStaffMember(owner, venue.id, { name: 'Tom Okafor', roleId: bar.id, email: 'tom@example.com' });
    await addUnavailableEveryWeek(owner, {
      venueId: venue.id,
      staffMemberId: tom.id,
      entry: { days: 'every_day', time: 'before', endsAt: '12:00' },
    });
    page = await openJourneyPage(browser);
    await logIn(page, owner, venueName);
    const monday = addDays(await thisWeekShownTo(page, venue.id), 14);
    const tomsShiftOn = (offset: number, startTime: string, endTime: string) =>
      addShift(owner, venue, {
        staffMemberId: tom.id,
        date: addDays(monday, offset),
        startTime,
        endTime,
        roleId: bar.id,
      });
    await tomsShiftOn(0, '22:00', '03:00');
    await tomsShiftOn(2, '22:00', '03:00');
    await tomsShiftOn(3, '14:00', '17:00');
    await tomsShiftOn(4, '14:00', '17:00');
    await page.goto(`/venues/${venue.id}/rota/${monday}`);
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo });
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test('splits the empty Tuesday half red', async ({ browserName }, testInfo) => {
    await expect(tomsCell(2)).toHaveCSS('background-image', /^linear-gradient\(to right bottom/);
    await screenshotCloseUp(tomsRow(), { name: 'part-day-overnight', browserName, testInfo });
  });

  test('splits the Thursday half red, though its own Shift is clear', async () => {
    await expect(tomsCell(4)).toHaveCSS('background-image', /^linear-gradient\(to right bottom/);
  });

  test("leaves Thursday's own Shift in normal text", async () => {
    await expect(tomsCell(4).getByRole('button', { name: /^Edit Tom Okafor's Shift/ })).toHaveCSS(
      'color',
      'oklch(0.145 0 0)',
    );
  });

  test('has no red on the Friday that nothing reaches', async () => {
    await expect(tomsCell(5)).toHaveCSS('background-image', 'none');
  });

  test("badges Monday's Shift, which runs into Tuesday morning", async () => {
    await expect(tomsCell(1).getByText('Unavailable', { exact: true })).toBeVisible();
  });

  function tomsRow() {
    return page.getByRole('table').getByRole('row').filter({ hasText: 'Tom Okafor' });
  }

  function tomsCell(column: number) {
    return tomsRow().getByRole('cell').nth(column);
  }
});
