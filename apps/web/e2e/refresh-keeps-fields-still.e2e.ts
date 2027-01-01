import { addDays, formatLocalDate, unavailableDays, unavailableTime, type Shift } from '@rota-ready/shared';
import { expect, test, type Locator, type Page } from '@playwright/test';
import {
  fastForwardOnceApiIsIdle,
  openJourneyPage,
  phoneOptions,
  screenshotStep,
  waitForAnimations,
} from './journey-page';
import {
  addRole,
  addRotaRow,
  addShift,
  addStaffMember,
  addUnavailableEveryWeek,
  askForCoverAsStaffMember,
  changeShift,
  createVenue,
  logIn,
  publishWeek,
  setStaffMemberHours,
  signUpOwner,
  staffLinkOf,
  takeBackCoverAsStaffMember,
  thisWeekShownTo,
  type Owner,
} from './seed';

const venueName = 'The Red Lion';
const timeZone = 'Europe/London';
const REFRESH_DUE_MS = 31_000;
const LONG_REASON =
  'My car failed its test this morning and the only bus from the village does not get in until after two o clock';

let page: Page;
let owner: Owner;
let venueId: string;
let floorRoleId: string;
let thisWeek: string;

test.beforeAll(async ({ browser, baseURL }) => {
  owner = await signUpOwner(baseURL);
  venueId = (await createVenue(owner, { name: venueName, timeZone })).id;
  floorRoleId = (await addRole(owner, { venueId, name: 'Floor' })).id;
  page = await openJourneyPage(browser);
  await logIn(page, owner, venueName);
  thisWeek = await thisWeekShownTo(page, venueId);
});

test.afterEach(async ({ browserName }, testInfo) => {
  await screenshotStep(page, { browserName, testInfo });
});

test.afterAll(async () => {
  await page.close();
  await owner.api.dispose();
});

test.describe.serial('when someone else changes the hours of the Staff Member whose Shift is open', () => {
  let weekStart: string;
  let tuesdays: Shift;
  let top: number;

  test.beforeAll(async () => {
    weekStart = weeksAfterThisWeek(9);
    const kimId = await addStaff('Kim Lee');
    await setStaffMemberHours(owner, { venueId, staffMemberId: kimId, hours: { targetHours: null, maximumHours: 6 } });
    await addFourHours({ staffMemberId: kimId, date: weekStart });
    tuesdays = await addFourHours({ staffMemberId: kimId, date: addDays(weekStart, 1) });
    await openShift(page, { name: 'Kim Lee', date: weekStart });
    await expect(page.getByRole('dialog', { name: 'Edit Shift' }).getByText('Maximum Hours').first()).toBeAttached();
    await page.getByRole('dialog', { name: 'Edit Shift' }).getByLabel('Notes (optional)').fill('Mine');
    await page.getByRole('dialog', { name: 'Edit Shift' }).getByLabel('Notes (optional)').press('ArrowLeft');
    top = await topOfNotes(page.getByRole('dialog', { name: 'Edit Shift' }));
  });

  test('the warning going leaves Notes where it was', async () => {
    const endsAt = hoursAfter(tuesdays.startsAt, 1);
    tuesdays = await changeShift(owner, { venueId, shift: tuesdays, changes: { endsAt } });
    await letARefreshFallDue(page);
    await expect(page.getByRole('dialog', { name: 'Edit Shift' }).getByText('Maximum Hours')).toHaveCount(0);
    expect(await topOfNotes(page.getByRole('dialog', { name: 'Edit Shift' }))).toBe(top);
  });

  test('the warning coming back leaves Notes where it was', async () => {
    const endsAt = hoursAfter(tuesdays.startsAt, 4);
    await changeShift(owner, { venueId, shift: tuesdays, changes: { endsAt } });
    await letARefreshFallDue(page);
    await expect(page.getByRole('dialog', { name: 'Edit Shift' }).getByText('Maximum Hours').first()).toBeAttached();
    expect(await topOfNotes(page.getByRole('dialog', { name: 'Edit Shift' }))).toBe(top);
  });

  test('Notes keeps what was typed', async () => {
    await expect(page.getByRole('dialog', { name: 'Edit Shift' }).getByLabel('Notes (optional)')).toHaveValue('Mine');
  });

  test('the cursor stays in Notes where it was', async () => {
    await expect(page.getByRole('dialog', { name: 'Edit Shift' }).getByLabel('Notes (optional)')).toBeFocused();
    await expect(page.getByRole('dialog', { name: 'Edit Shift' }).getByLabel('Notes (optional)')).toHaveJSProperty(
      'selectionStart',
      3,
    );
  });
});

test.describe.serial('when the Staff Member asks for cover on the open Shift', () => {
  let weekStart: string;
  let top: number;

  test.beforeAll(async () => {
    weekStart = weeksAfterThisWeek(2);
    const samId = await addStaff('Sam Jones');
    const shift = await addFourHours({ staffMemberId: samId, date: weekStart });
    await publishWeek(owner, { venueId, weekStart });
    const staffLink = await staffLinkOf(owner, { venueId, staffMemberId: samId });
    await openShift(page, { name: 'Sam Jones', date: weekStart });
    await page.getByRole('dialog', { name: 'Edit Shift' }).getByLabel('Notes (optional)').fill('Mine');
    top = await topOfNotes(page.getByRole('dialog', { name: 'Edit Shift' }));
    await askForCoverAsStaffMember(owner, { staffLink, shiftId: shift.id });
    await addFourHours({ staffMemberId: samId, date: addDays(weekStart, 1) });
    await letARefreshFallDue(page);
  });

  test('the refresh has landed behind the box', async () => {
    await expect(page.locator(`[aria-label^="Edit Sam Jones's Shift"]`)).toHaveCount(2);
  });

  test('Notes stays where it was', async () => {
    expect(await topOfNotes(page.getByRole('dialog', { name: 'Edit Shift' }))).toBe(top);
  });
});

test.describe.serial('when the cover request on the open Shift is taken back', () => {
  let top: number;

  test.beforeAll(async () => {
    const weekStart = weeksAfterThisWeek(5);
    const ritaId = await addStaff('Rita Moss');
    const shift = await addFourHours({ staffMemberId: ritaId, date: weekStart });
    await publishWeek(owner, { venueId, weekStart });
    const staffLink = await staffLinkOf(owner, { venueId, staffMemberId: ritaId });
    await askForCoverAsStaffMember(owner, { staffLink, shiftId: shift.id });
    await openShift(page, { name: 'Rita Moss', date: weekStart });
    await expect(page.getByRole('dialog', { name: 'Edit Shift' })).toContainText('Needs cover');
    await page.getByRole('dialog', { name: 'Edit Shift' }).getByLabel('Notes (optional)').fill('Mine');
    top = await topOfNotes(page.getByRole('dialog', { name: 'Edit Shift' }));
    await takeBackCoverAsStaffMember(owner, { staffLink, shiftId: shift.id });
    await letARefreshFallDue(page);
    await expect(page.getByRole('dialog', { name: 'Edit Shift' })).not.toContainText('Needs cover');
  });

  test('Notes stays where it was', async () => {
    expect(await topOfNotes(page.getByRole('dialog', { name: 'Edit Shift' }))).toBe(top);
  });
});

test.describe.serial('when someone else makes the open Shift longer on a phone', () => {
  let phone: Page;
  let top: number;

  test.beforeAll(async ({ browser }) => {
    const weekStart = weeksAfterThisWeek(3);
    const joId = await addStaff('Jo Patel');
    const shift = await addFourHours({ staffMemberId: joId, date: weekStart });
    await publishWeek(owner, { venueId, weekStart });
    phone = await openJourneyPage(browser, phoneOptions(browser));
    await logIn(phone, owner, venueName);
    await openShift(phone, { name: 'Jo Patel', date: weekStart });
    await phone.getByRole('dialog', { name: 'Edit Shift' }).getByLabel('Notes (optional)').fill('Mine');
    top = await topOfNotes(phone.getByRole('dialog', { name: 'Edit Shift' }));
    const endsAt = hoursAfter(shift.endsAt, 2);
    await changeShift(owner, { venueId, shift, changes: { endsAt } });
    await addFourHours({ staffMemberId: joId, date: weekStart, startTime: '20:00', endTime: '22:00' });
    await letARefreshFallDue(phone);
    await expect(phone.locator('[aria-label*="20:00–22:00"]')).toHaveCount(1);
  });

  test.afterAll(async () => {
    await phone.close();
  });

  test('the line under the title keeps the times it opened with', async () => {
    await expect(phone.getByRole('dialog', { name: 'Edit Shift' })).toContainText('12:00–16:00');
  });

  test('Notes stays where it was', async () => {
    expect(await topOfNotes(phone.getByRole('dialog', { name: 'Edit Shift' }))).toBe(top);
  });
});

test.describe.serial('when the recent times change while a Shift is being added', () => {
  let weekStart: string;
  let top: number;

  test.beforeAll(async () => {
    weekStart = weeksAfterThisWeek(4);
    const alexId = await addStaff('Alex Reid');
    const beaId = await addStaff('Bea Fox');
    await addFourHours({ staffMemberId: beaId, date: weekStart });
    await addRotaRow(owner, venueId, { weekStart, staffMemberId: alexId });
    await page.goto(`/venues/${venueId}/rota/${weekStart}`);
    await page.getByRole('button', { name: `Add Shift for Alex Reid, ${formatLocalDate(weekStart)}` }).click();
    await expect(
      page.getByRole('dialog', { name: 'Add a Shift' }).getByRole('group', { name: 'Usual times' }),
    ).toBeVisible();
    await page.getByRole('dialog', { name: 'Add a Shift' }).getByLabel('Notes (optional)').fill('Mine');
    top = await topOfNotes(page.getByRole('dialog', { name: 'Add a Shift' }));
    await addFourHours({ staffMemberId: alexId, date: addDays(weekStart, 1) });
    await letARefreshFallDue(page);
    await expect(page.locator(`[aria-label^="Edit Alex Reid's Shift"]`)).toHaveCount(1);
  });

  test('Notes stays where it was', async () => {
    expect(await topOfNotes(page.getByRole('dialog', { name: 'Add a Shift' }))).toBe(top);
  });
});

test.describe.serial('when the Staff Member asks for cover on a Shift open on a phone', () => {
  let phone: Page;
  let top: number;

  test.beforeAll(async ({ browser }) => {
    const weekStart = weeksAfterThisWeek(6);
    const omarId = await addStaff('Omar Said');
    const shift = await addFourHours({ staffMemberId: omarId, date: weekStart });
    await publishWeek(owner, { venueId, weekStart });
    const staffLink = await staffLinkOf(owner, { venueId, staffMemberId: omarId });
    phone = await openJourneyPage(browser, phoneOptions(browser));
    await logIn(phone, owner, venueName);
    await openShift(phone, { name: 'Omar Said', date: weekStart });
    await expect(phone.getByRole('dialog', { name: 'Edit Shift' })).toContainText('Not seen');
    await phone.getByRole('dialog', { name: 'Edit Shift' }).getByLabel('Notes (optional)').fill('Mine');
    top = await topOfNotes(phone.getByRole('dialog', { name: 'Edit Shift' }));
    await askForCoverAsStaffMember(owner, { staffLink, shiftId: shift.id, reason: LONG_REASON });
    await addFourHours({ staffMemberId: omarId, date: weekStart, startTime: '20:00', endTime: '22:00' });
    await letARefreshFallDue(phone);
    await expect(phone.locator('[aria-label*="20:00–22:00"]')).toHaveCount(1);
  });

  test.afterAll(async () => {
    await phone.close();
  });

  test('Notes stays where it was', async () => {
    expect(await topOfNotes(phone.getByRole('dialog', { name: 'Edit Shift' }))).toBe(top);
  });
});

test.describe.serial('when cover is asked for again with a longer reason on the open Shift', () => {
  let top: number;

  test.beforeAll(async () => {
    const weekStart = weeksAfterThisWeek(7);
    const lenaId = await addStaff('Lena Park');
    const shift = await addFourHours({ staffMemberId: lenaId, date: weekStart });
    await publishWeek(owner, { venueId, weekStart });
    const staffLink = await staffLinkOf(owner, { venueId, staffMemberId: lenaId });
    await askForCoverAsStaffMember(owner, { staffLink, shiftId: shift.id, reason: 'Dentist' });
    await openShift(page, { name: 'Lena Park', date: weekStart });
    await expect(page.getByRole('dialog', { name: 'Edit Shift' })).toContainText('Dentist');
    await page.getByRole('dialog', { name: 'Edit Shift' }).getByLabel('Notes (optional)').fill('Mine');
    top = await topOfNotes(page.getByRole('dialog', { name: 'Edit Shift' }));
    await takeBackCoverAsStaffMember(owner, { staffLink, shiftId: shift.id });
    await askForCoverAsStaffMember(owner, { staffLink, shiftId: shift.id, reason: LONG_REASON });
    await addFourHours({ staffMemberId: lenaId, date: addDays(weekStart, 1) });
    await letARefreshFallDue(page);
    await expect(page.locator(`[aria-label^="Edit Lena Park's Shift"]`)).toHaveCount(2);
  });

  test('Notes stays where it was', async () => {
    expect(await topOfNotes(page.getByRole('dialog', { name: 'Edit Shift' }))).toBe(top);
  });
});

test.describe.serial('when an Unavailable time arrives while a Shift is being added on a narrow phone', () => {
  let phone: Page;
  let top: number;

  test.beforeAll(async ({ browser }) => {
    const weekStart = weeksAfterThisWeek(8);
    const ivyId = await addStaff('Ivy Cole');
    await addFourHours({ staffMemberId: ivyId, date: addDays(weekStart, 1) });
    phone = await openJourneyPage(browser, { ...phoneOptions(browser), viewport: { width: 320, height: 740 } });
    await logIn(phone, owner, venueName);
    await phone.goto(`/venues/${venueId}/rota/${weekStart}`);
    await phone.getByRole('button', { name: `Add Shift for Ivy Cole, ${formatLocalDate(weekStart)}` }).click();
    await phone.getByRole('dialog', { name: 'Add a Shift' }).getByLabel('Notes (optional)').fill('Mine');
    top = await topOfNotes(phone.getByRole('dialog', { name: 'Add a Shift' }));
    const entry = { days: unavailableDays.monday, time: unavailableTime.before, endsAt: '12:00' };
    await addUnavailableEveryWeek(owner, { venueId, staffMemberId: ivyId, entry });
    await letARefreshFallDue(phone);
    await expect(phone.getByRole('dialog', { name: 'Add a Shift' }).getByText('Part off')).toBeVisible();
  });

  test.afterAll(async () => {
    await phone.close();
  });

  test('Notes stays where it was', async () => {
    expect(await topOfNotes(phone.getByRole('dialog', { name: 'Add a Shift' }))).toBe(top);
  });

  test('the day tag stays within its own chip', async () => {
    const tag = phone.getByRole('dialog', { name: 'Add a Shift' }).getByText('Part off');
    const spill = await tag.evaluate((words) => {
      const range = document.createRange();
      range.selectNodeContents(words);
      const drawn = range.getBoundingClientRect();
      const chip = words.closest('button')?.getBoundingClientRect();
      return chip ? Math.max(chip.left - drawn.left, drawn.right - chip.right) : Infinity;
    });
    expect(spill).toBeLessThanOrEqual(0);
  });
});

function weeksAfterThisWeek(weeks: number) {
  return addDays(thisWeek, weeks * 7);
}

function hoursAfter(time: string, hours: number) {
  return new Date(Date.parse(time) + hours * 60 * 60 * 1000).toISOString();
}

function addStaff(name: string) {
  return addStaffMember(owner, venueId, { name, roleId: floorRoleId }).then(({ id }) => id);
}

type AddFourHoursArguments = { staffMemberId: string; date: string; startTime?: string; endTime?: string };

function addFourHours({ staffMemberId, date, startTime = '12:00', endTime = '16:00' }: AddFourHoursArguments) {
  return addShift(owner, { id: venueId, timeZone }, { staffMemberId, date, startTime, endTime });
}

type OpenShiftArguments = { name: string; date: string };

async function openShift(shown: Page, { name, date }: OpenShiftArguments) {
  await shown.goto(`/venues/${venueId}/rota/${date}`);
  await shown.getByRole('button', { name: `Edit ${name}'s Shift on ${formatLocalDate(date)}, 12:00–16:00` }).click();
}

async function topOfNotes(dialog: Locator) {
  await waitForAnimations(dialog);
  const box = await dialog.getByLabel('Notes (optional)').boundingBox();
  return box?.y ?? 0;
}

async function letARefreshFallDue(shown: Page) {
  await fastForwardOnceApiIsIdle(shown, REFRESH_DUE_MS);
  await shown.evaluate(() => dispatchEvent(new Event('visibilitychange')));
  await fastForwardOnceApiIsIdle(shown, 0);
}
