import { addDays, formatLocalDate, unavailableDaysSchema, unavailableTimeSchema } from '@rota-ready/shared';
import { expect, test, type Page } from '@playwright/test';
import { openJourneyPage, pickTime, screenshotCloseUp, screenshotStep } from './journey-page';
import {
  addClosedSpecialDay,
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
const RED_TEXT = 'oklch(0.41 0.159 10.272)';
const CLOSED_FILL = 'oklch(0.923 0.003 48.717)';
const CLOSED_TEXT = 'oklch(0.268 0.007 34.298)';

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
    await expect(
      page.getByRole('table').getByRole('row').filter({ hasText: 'Priya Shah' }).getByRole('cell').nth(1),
    ).toHaveCSS('background-image', HALF_RED);
    await screenshotCloseUp(page.getByRole('table').getByRole('row').filter({ hasText: 'Priya Shah' }), {
      name: 'part-day-empty',
      browserName,
      testInfo,
    });
  });

  test('puts the time on the empty day', async () => {
    await expect(
      page
        .getByRole('table')
        .getByRole('row')
        .filter({ hasText: 'Priya Shah' })
        .getByRole('cell')
        .nth(1)
        .getByRole('button', { name: 'Unavailable before 12:00' }),
    ).toHaveText('before 12:00');
  });

  test('takes the split away when a Shift clear of the morning is added', async () => {
    await page
      .getByRole('table')
      .getByRole('row')
      .filter({ hasText: 'Priya Shah' })
      .getByRole('cell')
      .nth(1)
      .getByRole('button', { name: `Add Shift for Priya Shah, ${formatLocalDate(monday)}` })
      .click();
    const dialog = page.getByRole('dialog', { name: 'Add a Shift' });
    await pickTime(dialog, 'Start', '12:00');
    await pickTime(dialog, 'End', '17:00');
    await dialog.getByRole('button', { name: 'Add Shift', exact: true }).click();
    await expect(
      page.getByRole('table').getByRole('row').filter({ hasText: 'Priya Shah' }).getByRole('cell').nth(1),
    ).toHaveCSS('background-image', 'none');
  });

  test('leaves the day with the clear Shift unfilled', async ({ browserName }, testInfo) => {
    await expect(
      page.getByRole('table').getByRole('row').filter({ hasText: 'Priya Shah' }).getByRole('cell').nth(1),
    ).toHaveCSS('background-color', NO_FILL);
    await screenshotCloseUp(page.getByRole('table').getByRole('row').filter({ hasText: 'Priya Shah' }), {
      name: 'part-day-clear',
      browserName,
      testInfo,
    });
  });

  test('keeps the time in grey beside the clear Shift', async () => {
    await expect(
      page
        .getByRole('table')
        .getByRole('row')
        .filter({ hasText: 'Priya Shah' })
        .getByRole('cell')
        .nth(1)
        .getByRole('button', { name: 'Unavailable before 12:00' }),
    ).toHaveCSS('color', GREY_TEXT);
  });

  test('fills the day when the Shift is moved into the morning', async ({ browserName }, testInfo) => {
    await page
      .getByRole('table')
      .getByRole('row')
      .filter({ hasText: 'Priya Shah' })
      .getByRole('cell')
      .nth(1)
      .getByRole('button', { name: /^Edit Priya Shah's Shift/ })
      .click();
    const dialog = page.getByRole('dialog', { name: 'Edit Shift' });
    await pickTime(dialog, 'Start', '09:00');
    await dialog.getByRole('button', { name: 'Save changes' }).click();
    await expect(
      page.getByRole('table').getByRole('row').filter({ hasText: 'Priya Shah' }).getByRole('cell').nth(1),
    ).toHaveCSS('background-color', FILLED_RED);
    await screenshotCloseUp(page.getByRole('table').getByRole('row').filter({ hasText: 'Priya Shah' }), {
      name: 'part-day-clash',
      browserName,
      testInfo,
    });
  });

  test('writes the time on the filled day in red', async () => {
    await expect(
      page
        .getByRole('table')
        .getByRole('row')
        .filter({ hasText: 'Priya Shah' })
        .getByRole('cell')
        .nth(1)
        .getByRole('button', { name: 'Unavailable before 12:00' }),
    ).toHaveCSS('color', RED_TEXT);
  });

  test('warns on the moved Shift', async () => {
    await expect(
      page
        .getByRole('table')
        .getByRole('row')
        .filter({ hasText: 'Priya Shah' })
        .getByRole('cell')
        .nth(1)
        .getByText('Unavailable', { exact: true }),
    ).toBeVisible();
  });

  test('brings the half red back when the Shift is deleted', async () => {
    await page
      .getByRole('table')
      .getByRole('row')
      .filter({ hasText: 'Priya Shah' })
      .getByRole('cell')
      .nth(1)
      .getByRole('button', { name: /^Edit Priya Shah's Shift/ })
      .click();
    await page.getByRole('dialog', { name: 'Edit Shift' }).getByRole('button', { name: 'Delete Shift' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click();
    await expect(
      page.getByRole('table').getByRole('row').filter({ hasText: 'Priya Shah' }).getByRole('cell').nth(1),
    ).toHaveCSS('background-image', HALF_RED);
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
    await tomsShiftOn(2, '09:00', '11:00');
    await tomsShiftOn(2, '22:00', '03:00');
    await tomsShiftOn(3, '14:00', '17:00');
    await tomsShiftOn(4, '14:00', '17:00');
    await tomsShiftOn(4, '22:00', '03:00');
    await addClosedSpecialDay(owner, { venueId: venue.id, date: addDays(monday, 5) });
    await addClosedSpecialDay(owner, { venueId: venue.id, date: addDays(monday, 6) });
    await page.goto(`/venues/${venue.id}/rota/${monday}`);
  });

  test('splits the empty Tuesday half red', async ({ browserName }, testInfo) => {
    await expect(
      page.getByRole('table').getByRole('row').filter({ hasText: 'Tom Okafor' }).getByRole('cell').nth(2),
    ).toHaveCSS('background-image', HALF_RED);
    await screenshotCloseUp(page.getByRole('table').getByRole('row').filter({ hasText: 'Tom Okafor' }), {
      name: 'part-day-overnight',
      browserName,
      testInfo,
    });
  });

  test('splits the Thursday whose own Shift is clear', async () => {
    await expect(
      page.getByRole('table').getByRole('row').filter({ hasText: 'Tom Okafor' }).getByRole('cell').nth(4),
    ).toHaveCSS('background-image', HALF_RED);
  });

  test("leaves Thursday's own Shift in normal text", async () => {
    await expect(
      page
        .getByRole('table')
        .getByRole('row')
        .filter({ hasText: 'Tom Okafor' })
        .getByRole('cell')
        .nth(4)
        .getByRole('button', { name: /^Edit Tom Okafor's Shift/ }),
    ).toHaveCSS('color', NORMAL_TEXT);
  });

  test('has no red on the Friday that nothing reaches', async () => {
    await expect(
      page.getByRole('table').getByRole('row').filter({ hasText: 'Tom Okafor' }).getByRole('cell').nth(5),
    ).toHaveCSS('background-image', 'none');
  });

  test('fills the Wednesday that has one early Shift and one clear one', async () => {
    await expect(
      page.getByRole('table').getByRole('row').filter({ hasText: 'Tom Okafor' }).getByRole('cell').nth(3),
    ).toHaveCSS('background-color', FILLED_RED);
  });

  test('splits the closed Saturday that a Friday night Shift runs into', async () => {
    await expect(
      page.getByRole('table').getByRole('row').filter({ hasText: 'Tom Okafor' }).getByRole('cell').nth(6),
    ).toHaveCSS('background-image', HALF_RED);
  });

  test('keeps the closed colour under the split on Saturday', async () => {
    await expect(
      page.getByRole('table').getByRole('row').filter({ hasText: 'Tom Okafor' }).getByRole('cell').nth(6),
    ).toHaveCSS('background-color', CLOSED_FILL);
  });

  test('shows the closed Sunday as closed', async () => {
    await expect(
      page.getByRole('table').getByRole('row').filter({ hasText: 'Tom Okafor' }).getByRole('cell').nth(7),
    ).toHaveCSS('background-color', CLOSED_FILL);
  });

  test('has no red on the closed Sunday', async () => {
    await expect(
      page.getByRole('table').getByRole('row').filter({ hasText: 'Tom Okafor' }).getByRole('cell').nth(7),
    ).toHaveCSS('background-image', 'none');
  });

  test('writes the time on the closed Sunday in the closed colour', async () => {
    await expect(
      page
        .getByRole('table')
        .getByRole('row')
        .filter({ hasText: 'Tom Okafor' })
        .getByRole('cell')
        .nth(7)
        .getByRole('button', { name: 'Unavailable before 12:00' }),
    ).toHaveCSS('color', CLOSED_TEXT);
  });

  test("badges Monday's Shift, which runs into Tuesday morning", async () => {
    await expect(
      page
        .getByRole('table')
        .getByRole('row')
        .filter({ hasText: 'Tom Okafor' })
        .getByRole('cell')
        .nth(1)
        .getByText('Unavailable', { exact: true }),
    ).toBeVisible();
  });
});
