import { expect, test, type Browser, type Page } from '@playwright/test';
import { addDays, formatLocalDate } from '@rota-ready/shared';
import { openJourneyPage, openSection, pickTime, screenshotCloseUp, screenshotStep } from './journey-page';
import { resizeWindow } from './resize-window';
import {
  addRole,
  addShift,
  addSpecialDay,
  addStaffMember,
  createVenue,
  logIn,
  setOpeningHours,
  signUpOwner,
  thisWeekShownTo,
} from './seed';

const venueName = 'The Wheatsheaf';
const timeZone = 'Europe/London';
const everyDay = [1, 2, 3, 4, 5, 6, 7];

test.describe.serial('Make an ordinary Saturday a Special Day from the Rota', () => {
  let page: Page;
  let venueId: string;
  let week: string;
  let saturday: string;

  function daySheet() {
    return page.getByRole('dialog', { name: formatLocalDate(saturday), exact: true });
  }

  function offer() {
    return page.getByRole('button', { name: 'Make it a Special Day', exact: true });
  }

  function addDialog() {
    return page.getByRole('dialog', { name: 'Add a Special Day' });
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    const owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone });
    venueId = venue.id;
    await setOpeningHours(owner, venueId, {
      weekdays: everyDay,
      periods: [{ opensAt: '12:00', closesAt: '23:00' }],
    });
    const bar = await addRole(owner, { venueId, name: 'Bar' });
    const sam = await addStaffMember(owner, venueId, { name: 'Sam Jones', roleId: bar.id });
    page = await openJourneyPage(browser);
    await logIn(page, owner, venueName);
    week = addDays(await thisWeekShownTo(page, venueId), 14);
    saturday = addDays(week, 5);
    await addShift(owner, venue, { staffMemberId: sam.id, date: saturday, startTime: '17:00', endTime: '23:00' });
    await page.goto(`/venues/${venueId}/rota/${week}`);
  });

  test.afterAll(async () => {
    await page.close();
  });

  test('offers it on the day view with the date filled in', async ({ browserName }, testInfo) => {
    await page
      .getByRole('columnheader', { name: new RegExp(formatLocalDate(saturday)) })
      .getByRole('button')
      .click();
    await expect(daySheet()).toBeVisible();
    await screenshotStep(page, { browserName, testInfo, name: 'day-view-offer' });
    await screenshotCloseUp(daySheet(), { name: 'day-sheet', browserName, testInfo });
    await offer().click();

    await expect(addDialog().getByLabel('Date', { exact: true })).toHaveText(
      formatLocalDate(saturday, { withYear: true }),
    );
    await expect(addDialog().getByLabel('Note (optional)')).toHaveValue('');
    await expect(addDialog().getByRole('checkbox', { name: 'Repeat every year' })).not.toBeChecked();
  });
});

test.describe.serial('when a Special Day closes at 20:00 under a Shift to 23:00', () => {
  let page: Page;
  let venueId: string;
  let week: string;

  test.beforeAll(async ({ browser, baseURL }) => {
    const opened = await openSaturdayShift(browser, baseURL);
    ({ page, venueId, week } = opened);
    await addSpecialDay(opened.owner, {
      venueId,
      date: opened.saturday,
      note: null,
      periods: [{ opensAt: '12:00', closesAt: '20:00' }],
    });
    await page.goto(`/venues/${venueId}/rota/${week}`);
  });

  test.afterAll(async () => {
    await page.close();
  });

  test('warns that the Shift runs past the close', async () => {
    await expect(page.getByRole('button', { name: /but the Venue closes at/ })).toBeVisible();
  });

  test('opens the Shift to end it sooner', async () => {
    await page
      .getByRole('table')
      .getByRole('row', { name: 'Sam Jones' })
      .getByRole('cell')
      .nth(6)
      .getByRole('button')
      .first()
      .click();
    await expect(page.getByRole('dialog', { name: 'Edit Shift' })).toBeVisible();
  });

  test('closes it on Save with an end of 21:00', async () => {
    const dialog = page.getByRole('dialog', { name: 'Edit Shift' });
    await pickTime(dialog, 'End', '21:00');
    await dialog.getByRole('button', { name: 'Save' }).click();
    await expect(dialog).toHaveCount(0);
  });

  test('drops the warning once the Shift ends by close plus Close-down Time', async () => {
    await expect(page.getByRole('button', { name: /but the Venue closes at/ })).toHaveCount(0);
  });

  test('opens the Shift to end it later', async () => {
    await page
      .getByRole('table')
      .getByRole('row', { name: 'Sam Jones' })
      .getByRole('cell')
      .nth(6)
      .getByRole('button')
      .first()
      .click();
    await expect(page.getByRole('dialog', { name: 'Edit Shift' })).toBeVisible();
  });

  test('closes it on Save with an end of 22:00', async () => {
    const dialog = page.getByRole('dialog', { name: 'Edit Shift' });
    await pickTime(dialog, 'End', '22:00');
    await dialog.getByRole('button', { name: 'Save' }).click();
    await expect(dialog).toHaveCount(0);
  });

  test('warns again once the Shift ends an hour later', async () => {
    await expect(page.getByRole('button', { name: /but the Venue closes at/ })).toBeVisible();
  });
});

test.describe.serial('when a Special Day’s close moves later than a Shift’s end', () => {
  let page: Page;
  let venueId: string;
  let week: string;

  test.beforeAll(async ({ browser, baseURL }) => {
    const opened = await openSaturdayShift(browser, baseURL, { shiftEnd: '22:00' });
    ({ page, venueId, week } = opened);
    await addSpecialDay(opened.owner, {
      venueId,
      date: opened.saturday,
      note: null,
      periods: [{ opensAt: '12:00', closesAt: '20:00' }],
    });
    await page.goto(`/venues/${venueId}/rota/${week}`);
    await expect(page.getByRole('button', { name: /but the Venue closes at/ })).toBeVisible();
    await page.goto(`/venues/${venueId}`);
    await page.getByRole('button', { name: /^Edit the Special Day on/ }).click();
  });

  test.afterAll(async () => {
    await page.close();
  });

  test('closes the Special Day on Save with a later close', async () => {
    const dialog = page.getByRole('dialog');
    await pickTime(dialog, 'Closes', '22:00');
    await dialog.getByRole('button', { name: 'Save' }).click();
    await expect(dialog).toHaveCount(0);
  });

  test('drops the warning once the hours change', async () => {
    await page.goto(`/venues/${venueId}/rota/${week}`);
    await expect(
      page.getByRole('table').getByRole('row', { name: 'Sam Jones' }).getByRole('cell').nth(6),
    ).toContainText('22:00');
    await expect(page.getByRole('button', { name: /but the Venue closes at/ })).toHaveCount(0);
  });
});

test.describe.serial('when a Saturday Special Day closes before a Shift ends', () => {
  let page: Page;
  let saturday: string;

  test.beforeAll(async ({ browser, baseURL }) => {
    ({ page, saturday } = await openSaturdayShift(browser, baseURL));
    await page
      .getByRole('columnheader', { name: new RegExp(formatLocalDate(saturday)) })
      .getByRole('button')
      .click();
    await page.getByRole('button', { name: 'Make it a Special Day', exact: true }).click();
    await page
      .getByRole('dialog', { name: 'Add a Special Day' })
      .getByRole('radio', { name: 'Open with its own hours' })
      .click();
  });

  test.afterAll(async () => {
    await page.close();
  });

  test('closes the new Special Day on Save', async () => {
    await pickTime(page.getByRole('dialog', { name: 'Add a Special Day' }), 'Opens', '12:00');
    await pickTime(page.getByRole('dialog', { name: 'Add a Special Day' }), 'Closes', '20:00');
    await page.getByRole('dialog', { name: 'Add a Special Day' }).getByRole('button', { name: 'Save' }).click();
    await expect(page.getByRole('dialog', { name: 'Add a Special Day' })).toHaveCount(0);
  });

  test('takes the offer off the day view', async () => {
    await expect(page.getByRole('button', { name: 'Make it a Special Day', exact: true })).toHaveCount(0);
  });

  test('names the Shift that runs past the new close', async ({ browserName }, testInfo) => {
    await page.keyboard.press('Escape');
    await expect(page.getByRole('button', { name: /but the Venue closes at/ })).toHaveText(
      `Sam Jones has a Shift on ${formatLocalDate(saturday)}, 17:00–23:00, but the Venue closes at 20:00`,
    );
    await screenshotStep(page, { browserName, testInfo, name: 'week-warning' });
  });

  test('leaves Publish on', async () => {
    await expect(page.getByRole('button', { name: 'Publish' })).toBeEnabled();
  });

  test('opens the warning from one line on a phone', async ({ browserName }, testInfo) => {
    await resizeWindow(page, { width: 390, height: 844 });
    await openSection(page.getByRole('button', { name: /^1 warning/ }), page.locator('body'));
    await expect(page.getByRole('list', { name: 'Other warnings' })).toContainText('but the Venue closes at 20:00');
    await screenshotStep(page, { browserName, testInfo, name: 'week-warning-phone', viewportOnly: true });
  });
});

async function openSaturdayShift(
  browser: Browser,
  baseURL: string | undefined,
  { shiftEnd = '23:00' }: { shiftEnd?: string } = {},
) {
  const owner = await signUpOwner(baseURL);
  const venue = await createVenue(owner, { name: venueName, timeZone });
  await setOpeningHours(owner, venue.id, { weekdays: everyDay, periods: [{ opensAt: '12:00', closesAt: '23:00' }] });
  const bar = await addRole(owner, { venueId: venue.id, name: 'Bar' });
  const sam = await addStaffMember(owner, venue.id, { name: 'Sam Jones', roleId: bar.id });
  const page = await openJourneyPage(browser);
  await logIn(page, owner, venueName);
  const week = addDays(await thisWeekShownTo(page, venue.id), 14);
  const saturday = addDays(week, 5);
  await addShift(owner, venue, { staffMemberId: sam.id, date: saturday, startTime: '17:00', endTime: shiftEnd });
  await page.goto(`/venues/${venue.id}/rota/${week}`);
  return { page, owner, venueId: venue.id, week, saturday };
}
