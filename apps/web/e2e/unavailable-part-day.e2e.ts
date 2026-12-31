import { addDays, formatLocalDate, unavailableDaysSchema, unavailableTimeSchema } from '@rota-ready/shared';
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
const HALF_RED = 'linear-gradient(to right bottom, oklch(0.941 0.03 12.58) 50%, rgba(0, 0, 0, 0) 50%)';
const FILLED_RED = 'oklch(0.969 0.015 12.422)';
const NO_FILL = 'rgba(0, 0, 0, 0)';
const GREY_TEXT = 'oklch(0.556 0 0)';
const NORMAL_TEXT = 'oklch(0.145 0 0)';

let page: Page;
let owner: Owner;
let venue: Awaited<ReturnType<typeof createVenue>>;
let barRoleId: string;
let monday: string;

test.beforeAll(async ({ browser, baseURL }) => {
  owner = await signUpOwner(baseURL);
  venue = await createVenue(owner, { name: venueName, timeZone });
  barRoleId = (await addRole(owner, { venueId: venue.id, name: 'Bar' })).id;
  page = await openJourneyPage(browser);
  await logIn(page, owner, venueName);
  monday = addDays(await thisWeekShownTo(page, venue.id), 14);
});

test.afterEach(async ({ browserName }, testInfo) => {
  await screenshotStep(page, { browserName, testInfo });
});

test.afterAll(async () => {
  await page.close();
  await owner.api.dispose();
});

test.describe.serial('when a Staff Member is Unavailable for part of a day', () => {
  test.beforeAll(async () => {
    const priya = await addStaffMember(owner, venue.id, {
      name: 'Priya Shah',
      roleId: barRoleId,
      email: 'priya@example.com',
    });
    await addUnavailableEveryWeek(owner, {
      venueId: venue.id,
      staffMemberId: priya.id,
      entry: { days: unavailableDaysSchema.enum.monday, time: unavailableTimeSchema.enum.before, endsAt: '12:00' },
    });
    await page.goto(`/venues/${venue.id}/rota/${monday}`);
  });

  test('splits the empty day half red', async ({ browserName }, testInfo) => {
    await expect(mondayCell()).toHaveCSS('background-image', HALF_RED);
    await screenshotCloseUp(priyasRow(), { name: 'part-day-empty', browserName, testInfo });
  });

  test('puts the time on the empty day', async () => {
    await expect(mark()).toHaveText('before 12:00');
  });

  test('takes the split away when a Shift clear of the morning is added', async () => {
    await mondayCell()
      .getByRole('button', { name: `Add Shift for Priya Shah, ${formatLocalDate(monday)}` })
      .click();
    const dialog = page.getByRole('dialog', { name: 'Add a Shift' });
    await pickTime(dialog, 'Start', '12:00');
    await pickTime(dialog, 'End', '17:00');
    await dialog.getByRole('button', { name: 'Add Shift', exact: true }).click();
    await expect(mondayCell()).toHaveCSS('background-image', 'none');
  });

  test('leaves the day with the clear Shift unfilled', async ({ browserName }, testInfo) => {
    await expect(mondayCell()).toHaveCSS('background-color', NO_FILL);
    await screenshotCloseUp(priyasRow(), { name: 'part-day-clear', browserName, testInfo });
  });

  test('keeps the time in grey beside the clear Shift', async () => {
    await expect(mark()).toHaveCSS('color', GREY_TEXT);
  });

  test('fills the day when the Shift is moved into the morning', async ({ browserName }, testInfo) => {
    await mondayCell()
      .getByRole('button', { name: /^Edit Priya Shah's Shift/ })
      .click();
    const dialog = page.getByRole('dialog', { name: 'Edit Shift' });
    await pickTime(dialog, 'Start', '09:00');
    await dialog.getByRole('button', { name: 'Save changes' }).click();
    await expect(mondayCell()).toHaveCSS('background-color', FILLED_RED);
    await screenshotCloseUp(priyasRow(), { name: 'part-day-clash', browserName, testInfo });
  });

  test('warns on the moved Shift', async () => {
    await expect(mondayCell().getByText('Unavailable', { exact: true })).toBeVisible();
  });

  test('brings the half red back when the Shift is deleted', async () => {
    await mondayCell()
      .getByRole('button', { name: /^Edit Priya Shah's Shift/ })
      .click();
    await page.getByRole('dialog', { name: 'Edit Shift' }).getByRole('button', { name: 'Delete Shift' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click();
    await expect(mondayCell()).toHaveCSS('background-image', HALF_RED);
  });
});

test.describe.serial('when a Shift from the night before runs into the Unavailable time', () => {
  test.beforeAll(async () => {
    const tom = await addStaffMember(owner, venue.id, {
      name: 'Tom Okafor',
      roleId: barRoleId,
      email: 'tom@example.com',
    });
    await addUnavailableEveryWeek(owner, {
      venueId: venue.id,
      staffMemberId: tom.id,
      entry: { days: unavailableDaysSchema.enum.every_day, time: unavailableTimeSchema.enum.before, endsAt: '12:00' },
    });
    const tomsShiftOn = (offset: number, startTime: string, endTime: string) =>
      addShift(owner, venue, {
        staffMemberId: tom.id,
        date: addDays(monday, offset),
        startTime,
        endTime,
        roleId: barRoleId,
      });
    await tomsShiftOn(0, '22:00', '03:00');
    await tomsShiftOn(2, '22:00', '03:00');
    await tomsShiftOn(3, '14:00', '17:00');
    await tomsShiftOn(4, '14:00', '17:00');
    await page.goto(`/venues/${venue.id}/rota/${monday}`);
  });

  test('splits the empty Tuesday half red', async ({ browserName }, testInfo) => {
    await expect(tomsCell(2)).toHaveCSS('background-image', HALF_RED);
    await screenshotCloseUp(tomsRow(), { name: 'part-day-overnight', browserName, testInfo });
  });

  test('splits the Thursday whose own Shift is clear', async () => {
    await expect(tomsCell(4)).toHaveCSS('background-image', HALF_RED);
  });

  test("leaves Thursday's own Shift in normal text", async () => {
    await expect(tomsCell(4).getByRole('button', { name: /^Edit Tom Okafor's Shift/ })).toHaveCSS('color', NORMAL_TEXT);
  });

  test('has no red on the Friday that nothing reaches', async () => {
    await expect(tomsCell(5)).toHaveCSS('background-image', 'none');
  });

  test("badges Monday's Shift, which runs into Tuesday morning", async () => {
    await expect(tomsCell(1).getByText('Unavailable', { exact: true })).toBeVisible();
  });
});

function priyasRow() {
  return page.getByRole('table').getByRole('row').filter({ hasText: 'Priya Shah' });
}

function mondayCell() {
  return priyasRow().getByRole('cell').nth(1);
}

function mark() {
  return mondayCell().getByRole('button', { name: 'Unavailable before 12:00' });
}

function tomsRow() {
  return page.getByRole('table').getByRole('row').filter({ hasText: 'Tom Okafor' });
}

function tomsCell(column: number) {
  return tomsRow().getByRole('cell').nth(column);
}
