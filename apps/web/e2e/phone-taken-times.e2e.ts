import { addDays, formatLocalDate } from '@rota-ready/shared';
import { expect, test, type BrowserContext, type Locator, type Page } from '@playwright/test';
import { expectTime, openPageIn, pickTime, screenshotCloseUp, screenshotStep } from './journey-page';
import {
  addRole,
  addShift,
  addUnavailableDate,
  addStaffMember,
  addUnavailableEveryWeek,
  createVenue,
  logIn,
  setCloseDownTime,
  setOpeningHours,
  signUpOwner,
  thisWeekShownTo,
  type Owner,
} from './seed';

const venueName = 'The Mill';
const staffName = 'Pat Split';
const nightOwlName = 'Nia Night';
const nedName = 'Ned Sunday';
const unaName = 'Una Close';
const phone390 = { width: 390, height: 844 };

function addShiftNamed(name: string, date: string) {
  return new RegExp(`^Add Shift for ${name}, ${formatLocalDate(date)}`);
}

async function optionStates(select: Locator) {
  return select
    .locator('option')
    .evaluateAll((options) =>
      Object.fromEntries(
        options.map((option) => [(option as HTMLOptionElement).value, (option as HTMLOptionElement).disabled]),
      ),
    );
}

test.describe.serial('Hours someone already works on a phone', () => {
  let context: BrowserContext;
  let page: Page;
  let owner: Owner;
  let venueId: string;
  let week: string;
  let day: string;

  async function openAddShift() {
    await page.goto(`/venues/${venueId}/rota/${week}`);
    await page
      .getByRole('button', { name: new RegExp(`^Edit ${staffName}'s Shift on ${formatLocalDate(day)}, 09:00`) })
      .click();
    await page.getByRole('dialog', { name: 'Edit Shift' }).getByRole('button', { name: 'Add another' }).click();
    const dialog = page.getByRole('dialog', { name: 'Add a Shift' });
    await expect(dialog).toBeVisible();
    return dialog;
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone: 'Europe/London' });
    venueId = venue.id;
    const role = await addRole(owner, { venueId, name: 'Cook' });
    const staffMember = await addStaffMember(owner, venueId, { name: staffName, roleId: role.id });
    await setOpeningHours(owner, venueId, {
      weekdays: [1, 2, 3, 4, 5],
      periods: [{ opensAt: '08:00', closesAt: '23:00' }],
    });
    await setCloseDownTime(owner, venueId, 30);
    context = await browser.newContext({ viewport: phone390, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
    page = await openPageIn(context);
    await logIn(page, owner, venueName);
    week = addDays(await thisWeekShownTo(page, venueId), 7);
    day = addDays(week, 1);
    const nightOwl = await addStaffMember(owner, venueId, { name: nightOwlName, roleId: role.id });
    await addShift(
      owner,
      { id: venueId, timeZone: 'Europe/London' },
      { staffMemberId: nightOwl.id, date: addDays(week, 4), startTime: '10:00', endTime: '12:00' },
    );
    const ned = await addStaffMember(owner, venueId, { name: nedName, roleId: role.id });
    const mill = { id: venueId, timeZone: 'Europe/London' };
    await addShift(owner, mill, { staffMemberId: ned.id, date: day, startTime: '09:00', endTime: '14:00' });
    await addShift(owner, mill, {
      staffMemberId: ned.id,
      date: addDays(week, 7),
      startTime: '00:30',
      endTime: '08:00',
    });
    await addUnavailableDate(owner, { venueId, staffMemberId: ned.id, dates: { firstDate: addDays(week, 2) } });
    await addUnavailableEveryWeek(owner, {
      venueId,
      staffMemberId: nightOwl.id,
      entry: { days: 'tuesday', time: 'before', endsAt: '06:00' },
    });
    await addUnavailableEveryWeek(owner, {
      venueId,
      staffMemberId: staffMember.id,
      entry: { days: 'every_day', time: 'after', startsAt: '22:00' },
    });
    await addShift(
      owner,
      { id: venueId, timeZone: 'Europe/London' },
      { staffMemberId: staffMember.id, date: day, startTime: '09:00', endTime: '14:00' },
    );
    await addShift(
      owner,
      { id: venueId, timeZone: 'Europe/London' },
      { staffMemberId: staffMember.id, date: day, startTime: '17:00', endTime: '17:30' },
    );
    const una = await addStaffMember(owner, venueId, { name: unaName, roleId: role.id });
    await addShift(owner, mill, {
      staffMemberId: una.id,
      date: day,
      startTime: '18:00',
      endTime: '',
      untilClose: true,
    });
  });

  test.afterAll(async () => {
    await context.close();
    await owner.api.dispose();
  });

  test('blocks the hours already worked and says why, and keeps the gap open', async ({ browserName }, testInfo) => {
    const dialog = await openAddShift();
    const hours = await optionStates(dialog.getByLabel('Start hour'));
    expect({ before: hours['08'], first: hours['09'], last: hours['13'], gap: hours['14'] }).toEqual({
      before: false,
      first: true,
      last: true,
      gap: false,
    });
    await expect(dialog.getByText('Already working 09:00 to 14:00')).toBeVisible();
    await screenshotCloseUp(dialog.getByRole('group', { name: 'Start' }), {
      name: 'start-time',
      browserName,
      testInfo,
    });
    await screenshotStep(page, { browserName, testInfo });
  });

  test('marks Unavailable times and still lets them be picked', async ({ browserName }, testInfo) => {
    const dialog = await openAddShift();
    await expect(dialog.getByText('Unavailable from 22:00')).toBeVisible();
    await dialog.getByLabel('Start hour').selectOption('22');
    expect(await optionStates(dialog.getByLabel('Start minutes'))).toMatchObject({ '00': false });
    await expect(dialog.getByLabel('Start hour').locator('option:checked')).toHaveText('22');
    await expect(dialog.getByLabel('Start minutes').locator('option:checked')).toHaveText('00');
    await expect(dialog.getByLabel('Start hour').locator('option[value="23"]')).toHaveText('23 · unavailable');
    await expect(dialog.getByLabel('Start minutes').locator('option[value="15"]')).toHaveText('22:15 · unavailable');
    await expectTime(dialog, 'Start', '22:00');
    await screenshotCloseUp(dialog.getByRole('group', { name: 'Start' }), {
      name: 'unavailable-start',
      browserName,
      testInfo,
    });
    await screenshotStep(page, { browserName, testInfo });
  });

  test('adds a second Shift in the gap, around the first', async () => {
    const dialog = await openAddShift();
    await pickTime(dialog, 'Start', '14:00');
    await pickTime(dialog, 'End', '16:00');
    await dialog.getByRole('button', { name: 'Add Shift' }).click();
    await expect(dialog).toHaveCount(0);
    const date = formatLocalDate(day);
    await expect(
      page.getByRole('button', { name: new RegExp(`^Edit ${staffName}'s Shift on ${date}, 14:00–16:00`) }),
    ).toBeVisible();
  });

  test('stops an end time that would run into the first Shift, but lets it end where the Shift starts', async () => {
    const dialog = await openAddShift();
    await pickTime(dialog, 'Start', '07:00');
    const hours = await optionStates(dialog.getByLabel('End hour'));
    expect({ before: hours['08'], at: hours['09'], after: hours['10'] }).toEqual({
      before: false,
      at: false,
      after: true,
    });
    await dialog.getByLabel('End hour').selectOption('09');
    const minutes = await optionStates(dialog.getByLabel('End minutes'));
    expect(minutes).toEqual({ '00': false, '15': true, '30': true, '45': true });
  });

  test('marks only the End hours inside Unavailable time when Start is inside it', async () => {
    const dialog = await openAddShift();
    await pickTime(dialog, 'Start', '22:00');
    const endHour = dialog.getByLabel('End hour');
    await expect(endHour.locator('option[value="23"]')).toHaveText('23 · unavailable');
    await expect(endHour.locator('option[value="08"]')).toHaveText('08 · next day');
    await expect(endHour.locator('option[value="08"]')).toBeEnabled();
  });

  test('a Shift starting where another one ends can be picked', async () => {
    const dialog = await openAddShift();
    await dialog.getByLabel('Start hour').selectOption('17');
    await expect(dialog.getByLabel('Start minutes').locator('option[value="30"]')).toBeEnabled();
  });

  test('Edit Shift leaves the Shift’s own hours open', async () => {
    await page.goto(`/venues/${venueId}/rota/${week}`);
    const date = formatLocalDate(day);
    await page.getByRole('button', { name: new RegExp(`^Edit ${staffName}'s Shift on ${date}, 09:00`) }).click();
    const dialog = page.getByRole('dialog', { name: 'Edit Shift' });
    const hours = await optionStates(dialog.getByLabel('Start hour'));
    expect({ own: hours['10'], other: hours['15'] }).toEqual({ own: false, other: true });
    await expectTime(dialog, 'Start', '09:00');
    await expect(dialog.getByText('Already working 14:00 to 16:00')).toBeVisible();
    await expect(dialog.getByText('Already working 09:00 to 14:00')).toHaveCount(0);
  });

  test('a part-taken hour stays open, and the minutes move to the first free quarter', async () => {
    const dialog = await openAddShift();
    await pickTime(dialog, 'Start', '18:00');
    await dialog.getByLabel('Start hour').selectOption('17');
    const minutes = await optionStates(dialog.getByLabel('Start minutes'));
    expect(minutes).toEqual({ '00': true, '15': true, '30': false, '45': false });
    expect((await optionStates(dialog.getByLabel('Start hour')))['17']).toBe(false);
    await expectTime(dialog, 'Start', '17:30');
  });

  test('clears an End that the new Start makes taken', async () => {
    const dialog = await openAddShift();
    await pickTime(dialog, 'Start', '18:00');
    await pickTime(dialog, 'End', '20:00');
    await pickTime(dialog, 'Start', '07:00');
    await expect(dialog.getByLabel('End hour')).toHaveValue('');
  });

  test('marks an end time after midnight that runs into the next day’s Unavailable time', async () => {
    await page.goto(`/venues/${venueId}/rota/${week}`);
    await page
      .getByRole('button', { name: new RegExp(`^Add Shift for ${nightOwlName}, ${formatLocalDate(week)}`) })
      .click();
    const dialog = page.getByRole('dialog', { name: 'Add a Shift' });
    await pickTime(dialog, 'Start', '20:00');
    await dialog.getByLabel('End hour').selectOption('02');
    await expect(dialog.getByLabel('End minutes').locator('option[value="15"]')).toContainText('unavailable');
    await dialog.getByLabel('End hour').selectOption('23');
    await expect(dialog.getByLabel('End minutes').locator('option[value="15"]')).not.toContainText('unavailable');
  });

  test('blocks the end of a Sunday Shift that would run into next Monday’s Shift', async () => {
    await page.goto(`/venues/${venueId}/rota/${week}`);
    await page.getByRole('button', { name: addShiftNamed(nedName, addDays(week, 6)) }).click();
    const dialog = page.getByRole('dialog', { name: 'Add a Shift' });
    await pickTime(dialog, 'Start', '20:00');
    await dialog.getByLabel('End hour').selectOption('00');
    const minutes = await optionStates(dialog.getByLabel('End minutes'));
    expect({
      midnight: minutes['00'],
      quarterPast: minutes['15'],
      halfPast: minutes['30'],
      threeQuarters: minutes['45'],
    }).toEqual({
      midnight: false,
      quarterPast: false,
      halfPast: false,
      threeQuarters: true,
    });
    const hours = await optionStates(dialog.getByLabel('End hour'));
    expect({ nearly: hours['00'], later: hours['02'] }).toEqual({ nearly: false, later: true });
  });

  test('marks every Start on a day the Staff Member is Unavailable all day', async () => {
    await page.goto(`/venues/${venueId}/rota/${week}`);
    await page.getByRole('button', { name: addShiftNamed(nedName, addDays(week, 2)) }).click();
    const dialog = page.getByRole('dialog', { name: 'Add a Shift' });
    await expect(dialog.getByLabel('Start hour').locator('option[value="10"]')).toHaveText('10 · unavailable');
  });

  test('marks a Start from which Until close runs into another Shift', async () => {
    const dialog = await openAddShift();
    await dialog.getByLabel('Until close').check();
    expect(await optionStates(dialog.getByLabel('Start hour'))).toMatchObject({ '08': true, '19': false });
  });

  test('an Until close Shift runs to closing time plus close-down, not all night', async ({
    browserName,
  }, testInfo) => {
    await page.goto(`/venues/${venueId}/rota/${week}`);
    await page
      .getByRole('button', { name: new RegExp(`^Edit ${unaName}'s Shift on ${formatLocalDate(day)}, 18:00`) })
      .click();
    await page.getByRole('dialog', { name: 'Edit Shift' }).getByRole('button', { name: 'Add another' }).click();
    const dialog = page.getByRole('dialog', { name: 'Add a Shift' });
    await pickTime(dialog, 'Start', '06:00');
    const endHours = dialog.getByLabel('End hour');
    await expect(endHours.locator('option[value="17"]')).toHaveText('17');
    await expect(endHours.locator('option[value="18"]')).toHaveText('18');
    await expect(endHours.locator('option[value="19"]')).toHaveText('19 · overlaps a Shift');
    await expect(endHours.locator('option[value="02"]')).toHaveText('02 · overlaps a Shift');
    await expect(endHours.locator('option[value="02"]')).toBeDisabled();
    await screenshotCloseUp(dialog.getByRole('group', { name: 'End' }), {
      name: 'end-overlaps-until-close',
      browserName,
      testInfo,
    });
    await pickTime(dialog, 'Start', '23:30');
    await expect(endHours.locator('option[value="23"]')).toBeEnabled();
    await expect(endHours.locator('option[value="03"]')).toHaveText('03 · next day');
    await expect(endHours.locator('option[value="03"]')).toBeEnabled();
  });

  test('keeps the times through two Staff Member changes, and refuses to save an overlap', async ({
    browserName,
  }, testInfo) => {
    await page.goto(`/venues/${venueId}/rota/${week}`);
    await page
      .getByRole('button', { name: new RegExp(`^Edit ${staffName}'s Shift on ${formatLocalDate(day)}, 09:00`) })
      .click();
    const dialog = page.getByRole('dialog', { name: 'Edit Shift' });
    await dialog.getByLabel('Staff Member').selectOption({ label: nedName });
    await expect(dialog.getByText('Already working 09:00 to 14:00')).toBeVisible();
    await expectTime(dialog, 'Start', '09:00');
    await expectTime(dialog, 'End', '14:00');
    await dialog.getByLabel('Staff Member').selectOption({ label: nightOwlName });
    await expectTime(dialog, 'Start', '09:00');
    await expectTime(dialog, 'End', '14:00');
    await dialog.getByLabel('Staff Member').selectOption({ label: nedName });
    await dialog.getByRole('button', { name: 'Save changes' }).click();
    await expect(dialog.getByText('This Staff Member already has a Shift at that time.')).toBeVisible();
    await expectTime(dialog, 'Start', '09:00');
    await expectTime(dialog, 'End', '14:00');
    await screenshotStep(page, { browserName, testInfo });
  });
});
