import { addDays, formatLocalDate } from '@rota-ready/shared';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { openJourneyPage, pickTime, screenshotCloseUp, screenshotStep } from './journey-page';
import {
  addDepartment,
  addRole,
  addRoleToDepartment,
  addShift,
  addStaffMember,
  createVenue,
  logIn,
  setStaffMemberRoles,
  signUpOwner,
  thisWeekShownTo,
  type Owner,
} from './seed';

const venueName = 'The Rose & Crown';
const timeZone = 'Europe/London';

let page: Page;
let owner: Owner;
let venueId: string;
let chefId: string;
let bartenderId: string;
let samId: string;
let plannedWeek: string;
let samsRow: Locator;
let mondayShift: Locator;
let tuesdayShift: Locator;
let editShift: Locator;
let newShiftDialog: Locator;

test.beforeAll(async ({ browser, baseURL }) => {
  owner = await signUpOwner(baseURL);
  venueId = (await createVenue(owner, { name: venueName, timeZone })).id;
  chefId = (await addRole(owner, { venueId, name: 'Chef' })).id;
  await addDepartment(owner, venueId, { name: 'Bar', currentDepartmentName: 'Kitchen' });
  bartenderId = (await addRoleToDepartment(owner, { venueId, name: 'Bartender', departmentName: 'Bar' })).id;
  samId = (await addStaffMember(owner, venueId, { name: 'Sam Jones', roleId: chefId })).id;
  await addStaffMember(owner, venueId, { name: 'Jo Bloggs', roleId: chefId });
  await setStaffMemberRoles(owner, {
    venueId,
    staffMemberId: samId,
    roles: { roleIds: [chefId, bartenderId], usualRoleId: chefId },
  });
  page = await openJourneyPage(browser);
  await logIn(page, owner, venueName);
  plannedWeek = addDays(await thisWeekShownTo(page, venueId), 14);
  samsRow = page.getByRole('table').getByRole('row').filter({ hasText: 'Sam Jones' });
  editShift = page.getByRole('dialog', { name: 'Edit Shift' });
  newShiftDialog = page.getByRole('dialog', { name: 'Add a Shift' });
  mondayShift = samsRow.getByRole('button', {
    name: `Edit Sam Jones's Shift on ${formatLocalDate(plannedWeek)}, 15:00–23:00`,
  });
  tuesdayShift = samsRow.getByRole('button', {
    name: `Edit Sam Jones's Shift on ${formatLocalDate(addDays(plannedWeek, 1))}, 09:00–17:00`,
  });
  await addWeekOfShifts(plannedWeek);
  await addSamsShift({ date: addDays(plannedWeek, 1), startTime: '09:00', endTime: '17:00' });
});

test.afterEach(async ({ browserName }, testInfo) => {
  await screenshotStep(page, { browserName, testInfo });
});

test.afterAll(async () => {
  await page.close();
  await owner.api.dispose();
});

test.describe.serial("when the Owner changes Sam's Tuesday Shift without saving", () => {
  test.beforeAll(async () => {
    await page.goto(`/venues/${venueId}/rota/${plannedWeek}`);
  });

  test('Edit Shift shows the saved rest warning in full', async ({ browserName }, testInfo) => {
    await tuesdayShift.click();
    await expect(editShift.locator('[data-shift-warnings]')).toContainText(
      `Only 10h rest since ${formatLocalDate(plannedWeek)}, 15:00–23:00`,
    );
    await screenshotCloseUp(editShift, { name: 'edit-dialog-warning', browserName, testInfo });
  });

  test("Start at 08:00 warns of 9 hours' rest since Monday's Shift", async () => {
    await pickTime(editShift, 'Start', '08:00');
    await expect(editShift.locator('[data-shift-warnings]')).toContainText(
      `Only 9h rest since ${formatLocalDate(plannedWeek)}, 15:00–23:00`,
    );
  });

  test("moving to Thursday announces 6 hours' rest since the Shift in Bar", async ({ browserName }, testInfo) => {
    await editShift.getByLabel('Day').selectOption(addDays(plannedWeek, 3));
    await expect(editShift.getByRole('status').filter({ hasText: restSinceBar(plannedWeek, 6) })).toBeVisible();
    await screenshotCloseUp(editShift, { name: 'edit-dialog-before-saving', browserName, testInfo });
  });

  test("moving back to Tuesday warns of Monday's Shift again", async () => {
    await editShift.getByLabel('Day').selectOption(addDays(plannedWeek, 1));
    await expect(editShift.locator('[data-shift-warnings]')).toContainText(
      `Only 9h rest since ${formatLocalDate(plannedWeek)}, 15:00–23:00`,
    );
  });

  test('Start at 10:00 leaves no rest warning', async () => {
    await answeredAfter(() => pickTime(editShift, 'Start', '10:00'));
    await expect(editShift).not.toContainText('rest since');
  });

  test('Cancel asks about the changes', async () => {
    await editShift.getByRole('button', { name: 'Cancel' }).click();
    await expect(page.getByRole('alertdialog').getByRole('button', { name: 'Discard changes' })).toBeVisible();
  });

  test('Discard changes closes Edit Shift', async () => {
    await page.getByRole('alertdialog').getByRole('button', { name: 'Discard changes' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('opening the Shift again shows the saved rest warning', async () => {
    await tuesdayShift.click();
    await expect(editShift.locator('[data-shift-warnings]')).toContainText('Only 10h rest since');
  });

  test('Cancel closes the unchanged Shift', async () => {
    await editShift.getByRole('button', { name: 'Cancel' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });
});

test.describe.serial('when asking about a new time fails while a warning shows', () => {
  test.beforeAll(async () => {
    await page.goto(`/venues/${venueId}/rota/${plannedWeek}`);
    await tuesdayShift.click();
    await editShift.getByLabel('Day').selectOption(addDays(plannedWeek, 3));
    await pickTime(editShift, 'Start', '08:00');
    await expect(editShift).toContainText(restSinceBar(plannedWeek, 6));
  });

  test.afterAll(async () => {
    await page.unroute('**/rest-warnings');
  });

  test('the warning that was showing stays', async () => {
    await failedAfter(() => pickTime(editShift, 'Start', '07:00'));
    await expect(editShift.locator('[data-shift-warnings]')).toContainText(restSinceBar(plannedWeek, 6));
  });
});

test.describe.serial('when asking about another Staff Member fails', () => {
  test.beforeAll(async () => {
    await page.goto(`/venues/${venueId}/rota/${plannedWeek}`);
    await tuesdayShift.click();
    await expect(editShift).toContainText('Only 10h rest since');
  });

  test.afterAll(async () => {
    await page.unroute('**/rest-warnings');
  });

  test("choosing Jo Bloggs shows none of Sam's rest warning", async () => {
    await failedAfter(() => editShift.getByLabel('Staff Member').selectOption({ label: 'Jo Bloggs' }));
    await expect(editShift).not.toContainText('rest since');
  });

  test("choosing Sam Jones again shows Sam's saved rest warning", async () => {
    await editShift.getByLabel('Staff Member').selectOption({ label: 'Sam Jones' });
    await expect(editShift.locator('[data-shift-warnings]')).toContainText('Only 10h rest since');
  });
});

test.describe.serial("when the Owner's new times can't be saved after leaving enough rest", () => {
  test.beforeAll(async () => {
    await page.goto(`/venues/${venueId}/rota/${plannedWeek}`);
    await tuesdayShift.click();
    await expect(editShift).toContainText('Only 10h rest since');
  });

  test('Start at 11:00 leaves no rest warning', async () => {
    await answeredAfter(() => pickTime(editShift, 'Start', '11:00'));
    await expect(editShift).not.toContainText('rest since');
  });

  test('End at 08:00 does not bring the saved rest warning back', async () => {
    await pickTime(editShift, 'End', '08:00');
    await expect(editShift).not.toContainText('rest since');
  });

  test('putting the saved times back shows the saved rest warning', async () => {
    await pickTime(editShift, 'Start', '09:00');
    await pickTime(editShift, 'End', '17:00');
    await expect(editShift.locator('[data-shift-warnings]')).toContainText('Only 10h rest since');
  });
});

test.describe.serial("when the Owner opens the Shift before Sam's short rest", () => {
  test.beforeAll(async () => {
    await page.goto(`/venues/${venueId}/rota/${plannedWeek}`);
  });

  test("Edit Shift warns that the rest before Tuesday's Shift is short", async () => {
    await mondayShift.click();
    await expect(editShift.locator('[data-shift-warnings]')).toContainText(
      `Only 10h rest before ${formatLocalDate(addDays(plannedWeek, 1))}, 09:00–17:00`,
    );
  });
});

test.describe.serial('when the Owner fills in a Shift for Sam 7 hours after the Bar Shift', () => {
  let monday: string;
  let thursday: string;

  test.beforeAll(async () => {
    monday = addDays(plannedWeek, 14);
    thursday = addDays(monday, 3);
    await addWeekOfShifts(monday);
    await page.goto(`/venues/${venueId}/rota/${monday}`);
    await page.getByRole('button', { name: `Add Shift for Sam Jones, ${formatLocalDate(thursday)}` }).click();
  });

  test('the short rest is announced before the Shift is added', async () => {
    await pickTime(newShiftDialog, 'Start', '09:00');
    await pickTime(newShiftDialog, 'End', '17:00');
    await expect(newShiftDialog.getByRole('status').filter({ hasText: restSinceBar(monday, 7) })).toBeVisible();
  });

  test('Add Shift closes the form', async () => {
    await newShiftDialog.getByRole('button', { name: 'Add Shift' }).click();
    await expect(newShiftDialog).toHaveCount(0);
  });

  test('the added Shift is described by the same warning', async () => {
    const added = samsRow.getByRole('button', {
      name: `Edit Sam Jones's Shift on ${formatLocalDate(thursday)}, 09:00–17:00`,
    });
    await expect(added).toHaveAccessibleDescription(restSinceBar(monday, 7));
  });
});

test.describe.serial("when Monday's Shift ends early after the Owner looked at Tuesday's", () => {
  let earlierShift: Locator;
  let laterShift: Locator;

  test.beforeAll(async () => {
    const monday = addDays(plannedWeek, 28);
    await addWeekOfShifts(monday);
    await addSamsShift({ date: addDays(monday, 1), startTime: '09:00', endTime: '17:00' });
    earlierShift = samsRow.getByRole('button', {
      name: `Edit Sam Jones's Shift on ${formatLocalDate(monday)}, 15:00–23:00`,
    });
    laterShift = samsRow.getByRole('button', {
      name: `Edit Sam Jones's Shift on ${formatLocalDate(addDays(monday, 1))}, 09:00–17:00`,
    });
    await page.goto(`/venues/${venueId}/rota/${monday}`);
    await answeredAfter(() => laterShift.click());
    await editShift.getByRole('button', { name: 'Cancel' }).click();
    await expect(editShift).toHaveCount(0);
    await earlierShift.click();
    await pickTime(editShift, 'End', '21:00');
  });

  test.afterAll(async () => {
    await page.unroute('**/rest-warnings');
  });

  test("saving Monday's early end closes Edit Shift", async () => {
    await editShift.getByRole('button', { name: 'Save' }).click();
    await expect(editShift).toHaveCount(0);
  });

  test("the warning comes off Tuesday's Shift", async () => {
    await expect(laterShift).not.toHaveAccessibleDescription(/rest since/);
  });

  test('a failed ask on opening Tuesday does not bring the old warning back', async () => {
    await failedAfter(() => laterShift.click());
    await expect(editShift).not.toContainText('rest since');
  });
});

function restSinceBar(monday: string, hours: number) {
  return `Only ${hours}h rest since ${formatLocalDate(addDays(monday, 2))}, 18:00–02:00 (+1) in Bar`;
}

async function answeredAfter(change: () => Promise<unknown>) {
  const answered = page.waitForResponse((response) => response.url().endsWith('/rest-warnings'));
  await change();
  await answered;
}

async function failedAfter(change: () => Promise<unknown>) {
  await page.route('**/rest-warnings', (route) => route.abort());
  const failed = page.waitForEvent('requestfailed', (request) => request.url().endsWith('/rest-warnings'));
  await change();
  await failed;
}

type SamsShiftArguments = { date: string; startTime: string; endTime: string; roleId?: string };

async function addSamsShift({ date, startTime, endTime, roleId = chefId }: SamsShiftArguments) {
  await addShift(owner, { id: venueId, timeZone }, { staffMemberId: samId, date, startTime, endTime, roleId });
}

async function addWeekOfShifts(monday: string) {
  await addSamsShift({ date: monday, startTime: '15:00', endTime: '23:00' });
  await addSamsShift({ date: addDays(monday, 2), startTime: '18:00', endTime: '02:00', roleId: bartenderId });
  for (const offset of [4, 5, 6]) {
    await addSamsShift({ date: addDays(monday, offset), startTime: '09:00', endTime: '17:00' });
  }
}
