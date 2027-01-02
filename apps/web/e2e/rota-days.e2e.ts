import { expect, test, type Page } from '@playwright/test';
import { addDays, daysBetween, formatLocalDate, weekDays, type Venue } from '@rota-ready/shared';
import { openJourneyPage, openSection, pickTime, screenshotCloseUp, screenshotStep } from './journey-page';
import {
  addClosedSpecialDay,
  addRole,
  addShift,
  addStaffMember,
  createVenue,
  logIn,
  setOpeningHours,
  signUpOwner,
  thisWeekShownTo,
  type Owner,
  weekHeadingName,
} from './seed';

const venueName = 'The Rose & Crown';

type AddSamsShiftArguments = { day: string; startTime: string; endTime: string };

type RotaCellArguments = { day: string; weekStart: string };

let page: Page;
let owner: Owner;
let venue: Venue;
let thisWeek: string;
let lastWeek: string;
let plannedWeek: string;
let sam: Awaited<ReturnType<typeof addStaffMember>>;

test.beforeAll(async ({ browser, baseURL }) => {
  owner = await signUpOwner(baseURL);
  venue = await createVenue(owner, { name: venueName, timeZone: 'Europe/London' });
  await setOpeningHours(owner, venue.id, {
    weekdays: [1, 2, 3, 4, 5, 6],
    periods: [{ opensAt: '11:00', closesAt: '23:00' }],
  });
  const floor = await addRole(owner, { venueId: venue.id, name: 'Floor' });
  sam = await addStaffMember(owner, venue.id, {
    name: 'Sam Jones',
    roleId: floor.id,
    email: 'sam@example.com',
  });
  page = await openJourneyPage(browser);
  await logIn(page, owner, venueName);
  thisWeek = await thisWeekShownTo(page, venue.id);
  lastWeek = addDays(thisWeek, -7);
  plannedWeek = addDays(thisWeek, 14);
});

test.afterEach(async ({ browserName }, testInfo) => {
  await screenshotStep(page, { browserName, testInfo });
});

test.afterAll(async () => {
  await page.close();
  await owner.api.dispose();
});

test.describe.serial('when the Rota shows this Week', () => {
  test('marks one day of this Week as Today', async () => {
    await openWeek(thisWeek);
    await expect(dayHeaders().filter({ hasText: 'Today' })).toHaveCount(1);
  });

  test('explains the markers when the Key is opened', async () => {
    await openSection(page.getByRole('button', { name: 'Key' }), page.locator('body'));
    await expect(page.getByRole('list', { name: 'Key' }).getByRole('listitem')).toHaveText([
      'Today',
      'Past day: Shifts can still be added and edited',
      'Closed: no Opening Hours that weekday, or a closed Special Day',
      'Bank Holiday: hours stay the same unless you add a Special Day',
      'Unavailable all day: dates off, or all day every week',
      'Unavailable part of the day: the times show in the cell',
    ]);
  });

  test('puts the Key above the Rota', async () => {
    const key = page.getByRole('button', { name: 'Key' });
    const [keyBox, gridBox] = await Promise.all([key.boundingBox(), rotaGrid().boundingBox()]);
    expect((keyBox?.y ?? 0) + (keyBox?.height ?? 0)).toBeLessThanOrEqual(gridBox?.y ?? 0);
  });
});

test.describe.serial('when the Rota shows last Week', () => {
  test('marks Sunday Closed, from the Opening Hours, and every day of last Week as Past', async () => {
    await openWeek(lastWeek);
    await expect(dayHeaders()).toHaveText(
      weekDays(lastWeek).map((day, index) =>
        index === 6 ? `${formatLocalDate(day)}PastClosed` : `${formatLocalDate(day)}Past`,
      ),
    );
  });

  test('warns that a Shift on a past day has already started', async () => {
    await addSamsShift({ day: lastWeek, startTime: '09:00', endTime: '17:00' });
    await addShiftDialog().locator('[data-shift-warnings]').getByRole('button', { expanded: false }).click();
    await expect(addShiftDialog().locator('[data-shift-warnings]').getByRole('listitem')).toHaveText([
      'This Shift has already started. You can still save it.',
    ]);
  });

  test('still adds the Shift on the past day', async () => {
    await addShiftDialog().getByRole('button', { name: 'Add Shift' }).click();
    await expect(addShiftDialog()).toBeHidden();
    await expect(rotaCell({ day: lastWeek, weekStart: lastWeek })).toHaveText('09:00–17:00');
  });

  test('warns again when the started Shift is edited, and still saves the change', async () => {
    await page
      .getByRole('button', { name: `Edit Sam Jones's Shift on ${formatLocalDate(lastWeek)}, 09:00–17:00` })
      .click();
    await expect(editShiftDialog().locator('[data-shift-warnings]')).toHaveText(
      'This Shift has already started. You can still save it.',
    );
    await pickTime(editShiftDialog(), 'End', '18:00');
    await editShiftDialog().getByRole('button', { name: 'Save changes' }).click();
    await expect(editShiftDialog()).toBeHidden();
    await expect(rotaCell({ day: lastWeek, weekStart: lastWeek })).toHaveText('09:00–18:00');
  });
});

test.describe.serial('when the Rota shows a Week two Weeks ahead', () => {
  test.beforeAll(async () => {
    await addShift(owner, venue, {
      staffMemberId: sam.id,
      date: addDays(plannedWeek, 1),
      startTime: '12:00',
      endTime: '18:00',
    });
    await addClosedSpecialDay(owner, { venueId: venue.id, date: addDays(plannedWeek, 2) });
  });

  test('marks no day Today or Past two Weeks ahead, and marks Closed the closed Special Day and Sunday', async ({
    browserName,
  }, testInfo) => {
    await openWeek(plannedWeek);
    await expect(dayHeaders()).toHaveText(
      weekDays(plannedWeek).map((day, index) => `${formatLocalDate(day)}${[2, 6].includes(index) ? 'Closed' : ''}`),
    );
    await screenshotCloseUp(rotaGrid(), { name: 'rota', browserName, testInfo });
  });

  test('warns that the Venue is closed on Sundays when adding a Shift that day', async () => {
    await addSamsShift({ day: addDays(plannedWeek, 6), startTime: '12:00', endTime: '18:00' });
    await addShiftDialog().locator('[data-shift-warnings]').getByRole('button', { expanded: false }).click();
    await expect(addShiftDialog().locator('[data-shift-warnings]').getByRole('listitem')).toHaveText([
      'Closed on Sundays in the usual week. You can still save this Shift, but not Until close.',
    ]);
  });

  test('still adds the Shift on the closed day, marked Venue closed', async () => {
    await addShiftDialog().getByRole('button', { name: 'Add Shift' }).click();
    await expect(addShiftDialog()).toBeHidden();
    await expect(rotaCell({ day: addDays(plannedWeek, 6), weekStart: plannedWeek })).toHaveText(
      '12:00–18:00Venue closed',
    );
  });

  test('warns about the closed Special Day when a Shift moves onto it', async () => {
    const tuesday = addDays(plannedWeek, 1);
    await page
      .getByRole('button', { name: `Edit Sam Jones's Shift on ${formatLocalDate(tuesday)}, 12:00–18:00` })
      .click();
    await expect(editShiftDialog().locator('[data-shift-warnings]')).toHaveCount(0);
    await editShiftDialog()
      .getByLabel('Day')
      .selectOption({ label: formatLocalDate(addDays(plannedWeek, 2)) });
    await editShiftDialog().locator('[data-shift-warnings]').getByRole('button', { expanded: false }).click();
    await expect(editShiftDialog().locator('[data-shift-warnings]').getByRole('listitem')).toHaveText([
      'Closed that day for a Special Day. You can still save this Shift, but not Until close.',
    ]);
    await editShiftDialog().getByRole('button', { name: 'Cancel' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Discard changes' }).click();
  });
});

function rotaGrid() {
  return page.getByRole('table', { name: 'Rota' });
}

function dayHeaders() {
  return rotaGrid().getByRole('columnheader').filter({ hasNotText: 'Staff Member' });
}

function rotaCell({ day, weekStart }: RotaCellArguments) {
  return rotaGrid()
    .getByRole('row', { name: 'Sam Jones' })
    .getByRole('cell')
    .nth(1 + daysBetween({ from: weekStart, to: day }));
}

function addShiftDialog() {
  return page.getByRole('dialog', { name: 'Add a Shift' });
}

function editShiftDialog() {
  return page.getByRole('dialog', { name: 'Edit Shift' });
}

async function openWeek(weekStart: string) {
  await page.goto(`/venues/${venue.id}/rota/${weekStart}`);
  await expect(page.getByRole('heading', { name: weekHeadingName(weekStart) })).toBeVisible();
}

async function addSamsShift({ day, startTime, endTime }: AddSamsShiftArguments) {
  await page.getByRole('button', { name: `Add Shift for Sam Jones, ${formatLocalDate(day)}` }).click();
  await pickTime(addShiftDialog(), 'Start', startTime);
  await pickTime(addShiftDialog(), 'End', endTime);
}
