import { addDays, formatLocalDate, type Shift } from '@rota-ready/shared';
import { expect, test, type Page } from '@playwright/test';
import { openJourneyPage, screenshotStep } from './journey-page';
import {
  addRole,
  addShift,
  addStaffMember,
  changeShift,
  createVenue,
  logIn,
  setOpeningHours,
  setStaffMemberRoles,
  signUpOwner,
  thisWeekShownTo,
  type Owner,
} from './seed';

const timeZone = 'Europe/London';

let page: Page;
let owner: Owner;
let venueId: string;
let floorRoleId: string;
let barRoleId: string;
let samId: string;
let joId: string;
let thisWeek: string;

test.beforeAll(async ({ browser, baseURL }) => {
  owner = await signUpOwner(baseURL);
  venueId = (await createVenue(owner, { name: 'The Red Lion', timeZone })).id;
  await setOpeningHours(owner, venueId, {
    weekdays: [1, 2, 3, 4, 5, 6, 7],
    periods: [{ opensAt: '11:00', closesAt: '23:00' }],
  });
  floorRoleId = (await addRole(owner, { venueId, name: 'Floor' })).id;
  barRoleId = (await addRole(owner, { venueId, name: 'Bar' })).id;
  samId = (await addStaffMember(owner, venueId, { name: 'Sam Jones', roleId: floorRoleId })).id;
  await setStaffMemberRoles(owner, {
    venueId,
    staffMemberId: samId,
    roles: { roleIds: [floorRoleId, barRoleId], usualRoleId: floorRoleId },
  });
  joId = (await addStaffMember(owner, venueId, { name: 'Jo Patel', roleId: floorRoleId })).id;
  page = await openJourneyPage(browser);
  await logIn(page, owner, 'The Red Lion');
  thisWeek = await thisWeekShownTo(page, venueId);
});

test.afterEach(async ({ browserName }, testInfo) => {
  await screenshotStep(page, { browserName, testInfo });
});

test.afterAll(async () => {
  await page.close();
  await owner.api.dispose();
});

test.describe.serial('when the Owner types an End that somebody else replaces with Until close', () => {
  test.beforeAll(async () => {
    const weekStart = addDays(thisWeek, 14);
    const shift = await addSamsShift(weekStart);
    await openSamsShift(weekStart);
    await editShift().getByLabel('End hour').selectOption('18');
    await makeUntilClose(shift, weekStart);
    await editShift().getByRole('button', { name: 'Save changes' }).click();
  });

  test('OK leaves Until close unticked', async () => {
    await pressOk();
    await expect(editShift().getByRole('checkbox', { name: 'Until close' })).not.toBeChecked();
  });

  test('the typed End is still shown', async () => {
    await expect(editShift().getByLabel('End hour')).toHaveValue('18');
  });

  test('Save changes puts the typed End on the Rota', async () => {
    await editShift().getByRole('button', { name: 'Save changes' }).click();
    await expect(samsRow()).toContainText('12:00–18:00');
  });
});

test.describe.serial('when the Owner ticks Until close and somebody else changes the End', () => {
  test.beforeAll(async () => {
    const weekStart = addDays(thisWeek, 21);
    const shift = await addSamsShift(weekStart);
    await openSamsShift(weekStart);
    await editShift().getByRole('checkbox', { name: 'Until close' }).click();
    const endsAt = `${weekStart}T19:00:00.000Z`;
    await changeShift(owner, { venueId, shift, changes: { endsAt } });
    await editShift().getByRole('button', { name: 'Save changes' }).click();
  });

  test('OK leaves Until close ticked', async () => {
    await pressOk();
    await expect(editShift().getByRole('checkbox', { name: 'Until close' })).toBeChecked();
  });
});

test.describe.serial('when the Owner picks a Staff Member and somebody else changes the Role', () => {
  test.beforeAll(async () => {
    const weekStart = addDays(thisWeek, 28);
    const shift = await addSamsShift(weekStart);
    await openSamsShift(weekStart);
    await editShift().getByLabel('Staff Member').selectOption(joId);
    await changeShift(owner, { venueId, shift, changes: { roleId: barRoleId } });
    await editShift().getByRole('button', { name: 'Save changes' }).click();
  });

  test('OK keeps the Role that went with the Staff Member', async () => {
    await pressOk();
    await expect(editShift().getByLabel('Role')).toHaveValue(floorRoleId);
  });
});

test.describe.serial('when a new Start has cleared Until close and the delete is refused', () => {
  test.beforeAll(async () => {
    const weekStart = addDays(thisWeek, 35);
    const shift = await addSamsShift(weekStart);
    const untilClose = await makeUntilClose(shift, weekStart);
    await openSamsShift(weekStart);
    await editShift().getByLabel('Start hour').selectOption('23');
    await changeShift(owner, { venueId, shift: untilClose, changes: { notes: 'Theirs' } });
    await refuseADelete();
  });

  test('OK leaves Until close unticked', async () => {
    await pressOk();
    await expect(editShift().getByRole('checkbox', { name: 'Until close' })).not.toBeChecked();
  });
});

test.describe.serial('when a new Start has cleared a taken End and the delete is refused', () => {
  test.beforeAll(async () => {
    const weekStart = addDays(thisWeek, 42);
    const shift = await addSamsShift(weekStart);
    const evening = { staffMemberId: samId, date: weekStart, startTime: '18:00', endTime: '22:00' };
    await addShift(owner, { id: venueId, timeZone }, evening);
    await openSamsShift(weekStart);
    await editShift().getByLabel('Start hour').selectOption('17');
    await expect(editShift().getByLabel('End hour')).toHaveValue('');
    await changeShift(owner, { venueId, shift, changes: { notes: 'Theirs' } });
    await refuseADelete();
  });

  test('OK leaves the taken End empty', async () => {
    await pressOk();
    await expect(editShift().getByLabel('End hour')).toHaveValue('');
  });
});

function addSamsShift(weekStart: string) {
  const times = { date: weekStart, startTime: '12:00', endTime: '16:00' };
  return addShift(owner, { id: venueId, timeZone }, { staffMemberId: samId, ...times });
}

function makeUntilClose(shift: Shift, weekStart: string) {
  const changes = { untilClose: true, endsAt: `${weekStart}T23:00:00.000Z` };
  return changeShift(owner, { venueId, shift, changes });
}

function editShift() {
  return page.getByRole('dialog', { name: 'Edit Shift' });
}

function samsRow() {
  return page.getByRole('table').getByRole('row', { name: /Sam Jones/ });
}

async function openSamsShift(weekStart: string) {
  await page.goto(`/venues/${venueId}/rota/${weekStart}`);
  const name = new RegExp(`^Edit Sam Jones's Shift on ${formatLocalDate(weekStart)}, .*12:00`);
  await page.getByRole('button', { name }).click();
}

async function refuseADelete() {
  await editShift().getByRole('button', { name: 'Delete Shift' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete', exact: true }).click();
}

async function pressOk() {
  await page
    .getByRole('alertdialog', { name: 'Someone else changed this Shift' })
    .getByRole('button', { name: 'OK' })
    .click();
}
