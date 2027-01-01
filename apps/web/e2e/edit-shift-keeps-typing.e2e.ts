import { addDays, formatLocalDate, type Shift } from '@rota-ready/shared';
import { expect, test, type Page } from '@playwright/test';
import {
  fastForwardOnceApiIsIdle,
  openJourneyPage,
  phoneOptions,
  screenshotCloseUp,
  screenshotStep,
  waitForAnimations,
} from './journey-page';
import {
  addRole,
  addShift,
  addStaffMember,
  changeShift,
  createVenue,
  deleteShift,
  logIn,
  signUpOwner,
  thisWeekShownTo,
  type Owner,
} from './seed';

const venueName = 'The Red Lion';
const timeZone = 'Europe/London';
const REFRESH_DUE_MS = 31_000;

let page: Page;
let owner: Owner;
let venueId: string;
let samId: string;
let joId: string;
let barRoleId: string;
let kitId: string;
let thisWeek: string;

test.beforeAll(async ({ browser, baseURL }) => {
  owner = await signUpOwner(baseURL);
  venueId = (await createVenue(owner, { name: venueName, timeZone })).id;
  const roleId = (await addRole(owner, { venueId, name: 'Floor' })).id;
  samId = (await addStaffMember(owner, venueId, { name: 'Sam Jones', roleId })).id;
  joId = (await addStaffMember(owner, venueId, { name: 'Jo Patel', roleId })).id;
  barRoleId = (await addRole(owner, { venueId, name: 'Bar' })).id;
  kitId = (await addStaffMember(owner, venueId, { name: 'Kit Morgan', roleId: barRoleId })).id;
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

test.describe.serial('when someone else deletes the Shift the Owner is typing in', () => {
  let saveTop: number | undefined;

  test.beforeAll(async () => {
    const weekStart = addDays(thisWeek, 14);
    const shift = await addSamsShift(weekStart);
    await typeANoteOnSamsShift(page, weekStart);
    await waitForAnimations(page.getByRole('dialog', { name: 'Edit Shift' }));
    saveTop = (await page.getByRole('button', { name: 'Save changes' }).boundingBox())?.y;
    await deleteShift(owner, { venueId, shift });
  });

  test('a refresh says the Shift has been deleted', async ({ browserName }, testInfo) => {
    await letARefreshFallDue(page);
    const box = page.getByRole('dialog', { name: 'Edit Shift' });
    await expect(box.locator('[data-shift-warnings]')).toContainText('This Shift has been deleted.');
    await screenshotCloseUp(box, { name: 'deleted', browserName, testInfo });
  });

  test('the note is still there', async () => {
    await expect(page.getByRole('dialog', { name: 'Edit Shift' }).getByLabel('Notes (optional)')).toHaveValue('Mine');
  });

  test('Save changes is off', async () => {
    await expect(page.getByRole('button', { name: 'Save changes' })).toBeDisabled();
  });

  test('Delete Shift is off', async () => {
    await expect(page.getByRole('button', { name: 'Delete Shift' })).toBeDisabled();
  });

  test('Save changes has not moved', async () => {
    const box = await page.getByRole('button', { name: 'Save changes' }).boundingBox();
    expect(box?.y).toBe(saveTop);
  });
});

test.describe.serial('when the Owner saves a Shift someone else has just deleted', () => {
  test.beforeAll(async () => {
    const weekStart = addDays(thisWeek, 21);
    const shift = await addSamsShift(weekStart);
    await typeANoteOnSamsShift(page, weekStart);
    await deleteShift(owner, { venueId, shift });
  });

  test('Save says in the box that the Shift has been deleted', async () => {
    await page.getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByRole('dialog', { name: 'Edit Shift' }).locator('[data-shift-warnings]')).toContainText(
      'This Shift has been deleted.',
    );
  });

  test('the note is still there', async () => {
    await expect(page.getByRole('dialog', { name: 'Edit Shift' }).getByLabel('Notes (optional)')).toHaveValue('Mine');
  });
});

test.describe.serial('when someone else changes the times of the Shift the Owner is typing in', () => {
  let weekStart: string;

  test.beforeAll(async () => {
    weekStart = addDays(thisWeek, 28);
    const shift = await addSamsShift(weekStart);
    await typeANoteOnSamsShift(page, weekStart);
    await makeLonger(shift);
  });

  test('Save says what they changed', async () => {
    await page.getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByRole('alertdialog', { name: 'Someone else changed this Shift' })).toContainText('18:00');
  });

  test('OK leaves the note in Edit Shift', async () => {
    await page.getByRole('alertdialog').getByRole('button', { name: 'OK' }).click();
    await expect(page.getByRole('dialog', { name: 'Edit Shift' }).getByLabel('Notes (optional)')).toHaveValue('Mine');
  });

  test('the box shows their End time', async () => {
    await expect(page.getByRole('dialog', { name: 'Edit Shift' }).getByLabel('End hour')).toHaveValue('18');
  });

  test('Save changes adds the note to their times', async () => {
    await page.getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByRole('table').getByRole('row', { name: /Sam Jones/ })).toContainText('12:00–18:00Mine');
  });
});

test.describe.serial('when someone else moves the Shift the Owner is typing in to Jo Patel', () => {
  test.beforeAll(async () => {
    const weekStart = addDays(thisWeek, 35);
    const shift = await addSamsShift(weekStart);
    await typeANoteOnSamsShift(page, weekStart);
    await changeShift(owner, { venueId, shift, changes: { staffMemberId: joId } });
    await page.getByRole('button', { name: 'Save changes' }).click();
  });

  test('OK shows Jo Patel in the box', async () => {
    await page.getByRole('alertdialog').getByRole('button', { name: 'OK' }).click();
    await expect(page.getByRole('dialog', { name: 'Edit Shift' }).getByLabel('Staff Member')).toHaveValue(joId);
  });

  test('Save changes puts the note on the Shift in Jo Patel’s row', async () => {
    await page.getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByRole('table').getByRole('row', { name: /Jo Patel/ })).toContainText('12:00–16:00Mine');
  });
});

test.describe.serial('when someone else changes a Shift the Owner has typed in and then deletes', () => {
  test.beforeAll(async () => {
    const weekStart = addDays(thisWeek, 42);
    const shift = await addSamsShift(weekStart);
    await typeANoteOnSamsShift(page, weekStart);
    await makeLonger(shift);
    await page.getByRole('button', { name: 'Delete Shift' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Delete', exact: true }).click();
  });

  test('OK leaves the note in Edit Shift', async () => {
    await page
      .getByRole('alertdialog', { name: 'Someone else changed this Shift' })
      .getByRole('button', { name: 'OK' })
      .click();
    await expect(page.getByRole('dialog', { name: 'Edit Shift' }).getByLabel('Notes (optional)')).toHaveValue('Mine');
  });

  test('Delete Shift asks first', async () => {
    await page.getByRole('button', { name: 'Delete Shift' }).click();
    await expect(page.getByRole('alertdialog', { name: 'Delete this Shift?' })).toBeVisible();
  });

  test('confirming closes Edit Shift', async () => {
    await page.getByRole('alertdialog').getByRole('button', { name: 'Delete', exact: true }).click();
    await expect(page.getByRole('dialog', { name: 'Edit Shift' })).toBeHidden();
  });

  test('no question is left', async () => {
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
  });

  test('the Shift leaves Sam Jones’s row', async () => {
    await expect(page.getByRole('table').getByRole('row', { name: /Sam Jones/ })).not.toContainText('12:00');
  });
});

test.describe.serial('when the Owner’s change of Staff Member switches the Role and the save is refused', () => {
  test.beforeAll(async () => {
    const weekStart = addDays(thisWeek, 70);
    const shift = await addSamsShift(weekStart);
    await openSamsShift(page, weekStart);
    await page.getByRole('dialog', { name: 'Edit Shift' }).getByLabel('Staff Member').selectOption(kitId);
    await changeShift(owner, { venueId, shift, changes: { notes: 'Theirs' } });
    await page.getByRole('button', { name: 'Save changes' }).click();
  });

  test('OK shows their note', async () => {
    await page.getByRole('alertdialog').getByRole('button', { name: 'OK' }).click();
    await expect(page.getByRole('dialog', { name: 'Edit Shift' }).getByLabel('Notes (optional)')).toHaveValue('Theirs');
  });

  test('the new Role is still picked', async () => {
    await expect(page.getByRole('dialog', { name: 'Edit Shift' }).getByLabel('Role')).toHaveValue(barRoleId);
  });
});

test.describe.serial('when a new Start has cleared the End and the delete is refused', () => {
  test.beforeAll(async () => {
    const weekStart = addDays(thisWeek, 84);
    const shift = await addSamsShift(weekStart);
    await openSamsShift(page, weekStart);
    await page.getByRole('dialog', { name: 'Edit Shift' }).getByLabel('Start hour').selectOption('16');
    await changeShift(owner, { venueId, shift, changes: { notes: 'Theirs' } });
    await page.getByRole('button', { name: 'Delete Shift' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Delete', exact: true }).click();
  });

  test('OK leaves the End empty', async () => {
    await page
      .getByRole('alertdialog', { name: 'Someone else changed this Shift' })
      .getByRole('button', { name: 'OK' })
      .click();
    await expect(page.getByRole('dialog', { name: 'Edit Shift' }).getByLabel('End hour')).toHaveValue('');
  });
});

test.describe.serial('when the Shift the Owner keeps typing in has moved to Jo Patel', () => {
  let weekStart: string;

  test.beforeAll(async () => {
    weekStart = addDays(thisWeek, 77);
    const shift = await addSamsShift(weekStart);
    await typeANoteOnSamsShift(page, weekStart);
    await changeShift(owner, { venueId, shift, changes: { staffMemberId: joId } });
    await page.getByRole('button', { name: 'Save changes' }).click();
  });

  test('OK names Jo Patel under the title', async () => {
    await page.getByRole('alertdialog').getByRole('button', { name: 'OK' }).click();
    await expect(page.getByRole('dialog', { name: 'Edit Shift' })).toContainText(
      `Jo Patel, ${formatLocalDate(weekStart)}, 12:00–16:00`,
    );
  });

  test('Delete Shift asks about Jo Patel’s Shift', async () => {
    await page.getByRole('button', { name: 'Delete Shift' }).click();
    await expect(page.getByRole('alertdialog', { name: 'Delete this Shift?' })).toContainText('Jo Patel');
  });
});

test.describe.serial('when Escape closes a Shift someone else has deleted', () => {
  let weekStart: string;

  test.beforeAll(async () => {
    weekStart = addDays(thisWeek, 49);
    const shift = await addSamsShift(weekStart);
    await addShift(owner, { id: venueId, timeZone }, fourHours({ staffMemberId: samId, date: addDays(weekStart, 1) }));
    await openSamsShift(page, weekStart);
    await deleteShift(owner, { venueId, shift });
    await letARefreshFallDue(page);
    await expect(page.getByText('This Shift has been deleted.').first()).toBeAttached();
  });

  test('focus goes to Add Shift in the same cell', async () => {
    await page.keyboard.press('Escape');
    const add = `Add Shift for Sam Jones, ${formatLocalDate(weekStart)}`;
    await expect(page.getByRole('button', { name: add })).toBeFocused();
  });
});

test.describe.serial('when Escape closes a Shift someone else has moved', () => {
  let weekStart: string;

  test.beforeAll(async () => {
    weekStart = addDays(thisWeek, 56);
    const shift = await addSamsShift(weekStart);
    await addShift(owner, { id: venueId, timeZone }, fourHours({ staffMemberId: samId, date: addDays(weekStart, 1) }));
    await openSamsShift(page, weekStart);
    await changeShift(owner, { venueId, shift, changes: { staffMemberId: joId } });
    await addShift(owner, { id: venueId, timeZone }, fourHours({ staffMemberId: joId, date: addDays(weekStart, 2) }));
    await letARefreshFallDue(page);
    await expect(page.locator(`[aria-label^="Edit Jo Patel's Shift"]`)).toHaveCount(1);
  });

  test('focus goes to Add Shift in the cell it was opened from', async () => {
    await page.keyboard.press('Escape');
    const add = `Add Shift for Sam Jones, ${formatLocalDate(weekStart)}`;
    await expect(page.getByRole('button', { name: add })).toBeFocused();
  });
});

test.describe.serial('when someone else deletes the Shift open on a phone', () => {
  let phone: Page;

  test.beforeAll(async ({ browser }) => {
    const weekStart = addDays(thisWeek, 63);
    const shift = await addSamsShift(weekStart);
    phone = await openJourneyPage(browser, phoneOptions(browser));
    await logIn(phone, owner, venueName);
    await typeANoteOnSamsShift(phone, weekStart);
    await deleteShift(owner, { venueId, shift });
  });

  test.afterAll(async () => {
    await phone.close();
  });

  test('a refresh says the Shift has been deleted', async ({ browserName }, testInfo) => {
    await letARefreshFallDue(phone);
    const box = phone.getByRole('dialog', { name: 'Edit Shift' });
    await expect(box.locator('[data-shift-warnings]')).toContainText('This Shift has been deleted.');
    await screenshotCloseUp(box, { name: 'deleted-phone', browserName, testInfo });
  });

  test('the note is still there', async () => {
    await expect(phone.getByRole('dialog', { name: 'Edit Shift' }).getByLabel('Notes (optional)')).toHaveValue('Mine');
  });
});

type FourHoursArguments = { staffMemberId: string; date: string };

function fourHours({ staffMemberId, date }: FourHoursArguments) {
  return { staffMemberId, date, startTime: '12:00', endTime: '16:00' };
}

function addSamsShift(weekStart: string) {
  return addShift(owner, { id: venueId, timeZone }, fourHours({ staffMemberId: samId, date: weekStart }));
}

async function openSamsShift(shown: Page, weekStart: string) {
  await shown.goto(`/venues/${venueId}/rota/${weekStart}`);
  await shown
    .getByRole('button', { name: `Edit Sam Jones's Shift on ${formatLocalDate(weekStart)}, 12:00–16:00` })
    .click();
}

async function typeANoteOnSamsShift(shown: Page, weekStart: string) {
  await openSamsShift(shown, weekStart);
  await shown.getByRole('dialog', { name: 'Edit Shift' }).getByLabel('Notes (optional)').fill('Mine');
}

function makeLonger(shift: Shift) {
  const endsAt = new Date(Date.parse(shift.endsAt) + 2 * 60 * 60 * 1000).toISOString();
  return changeShift(owner, { venueId, shift, changes: { endsAt } });
}

async function letARefreshFallDue(shown: Page) {
  await fastForwardOnceApiIsIdle(shown, REFRESH_DUE_MS);
  await shown.evaluate(() => dispatchEvent(new Event('visibilitychange')));
}
