import { expect, test, type Page } from '@playwright/test';
import { addDays, formatLocalDate } from '@rota-ready/shared';
import { openJourneyPage, pickTime, screenshotStep } from './journey-page';
import {
  addRole,
  addShift,
  addStaffMember,
  createVenue,
  goToWeek,
  logIn,
  setStaffMemberRoles,
  signUpOwner,
  thisWeekShownTo,
  weekHeadingName,
  type Owner,
} from './seed';

const venueName = 'The Rose & Crown';
const timeZone = 'Europe/London';

let page: Page;
let owner: Owner;
let venueId: string;
let samId: string;
let thisWeek: string;

test.beforeAll(async ({ browser, baseURL }) => {
  owner = await signUpOwner(baseURL);
  venueId = (await createVenue(owner, { name: venueName, timeZone })).id;
  const kitchenRoleId = (await addRole(owner, { venueId, name: 'Kitchen' })).id;
  const floorRoleId = (await addRole(owner, { venueId, name: 'Floor' })).id;
  const barRoleId = (await addRole(owner, { venueId, name: 'Bar' })).id;
  samId = (await addStaffMember(owner, venueId, { name: 'Sam Jones', roleId: floorRoleId })).id;
  await setStaffMemberRoles(owner, {
    venueId,
    staffMemberId: samId,
    roles: { roleIds: [floorRoleId, barRoleId, kitchenRoleId], usualRoleId: floorRoleId },
  });
  await addStaffMember(owner, venueId, { name: 'Alex Smith', roleId: barRoleId });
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

test.describe.serial("when the Owner presses the + in Sam's Sunday", () => {
  let sunday: string;

  test.beforeAll(async () => {
    const week = addDays(thisWeek, 14);
    sunday = addDays(week, 6);
    await openWeek(week);
  });

  test('a dialog opens for Sam', async () => {
    await page.getByRole('button', { name: `Add Shift for Sam Jones, ${formatLocalDate(sunday)}` }).click();
    await expect(page.getByRole('dialog', { name: 'Add a Shift' })).toContainText('Sam Jones');
  });

  test('Sunday is pressed', async () => {
    const dialog = page.getByRole('dialog', { name: 'Add a Shift' });
    await expect(dialog.getByRole('button', { name: formatLocalDate(sunday) })).toHaveAttribute('aria-pressed', 'true');
  });

  test('there is no Staff Member box', async () => {
    await expect(page.getByRole('dialog', { name: 'Add a Shift' }).getByLabel('Staff Member')).toHaveCount(0);
  });

  test('there is no Day box', async () => {
    await expect(page.getByRole('dialog', { name: 'Add a Shift' }).getByLabel('Day', { exact: true })).toHaveCount(0);
  });

  test("Sam's usual Role is chosen", async () => {
    const role = page.getByRole('dialog', { name: 'Add a Shift' }).getByLabel('Role', { exact: true });
    await expect(role.locator('option:checked')).toHaveText('Floor (usual)');
  });
});

test.describe.serial('when the Owner picks an End for a Shift starting at 20:00', () => {
  test.beforeAll(async () => {
    const week = addDays(thisWeek, 14);
    await openWeek(week);
    await page.getByRole('button', { name: `Add Shift for Sam Jones, ${formatLocalDate(addDays(week, 6))}` }).click();
    await pickTime(page.getByRole('dialog', { name: 'Add a Shift' }), 'Start', '20:00');
  });

  test('an End of 23:45 shows the length', async () => {
    const dialog = page.getByRole('dialog', { name: 'Add a Shift' });
    await pickTime(dialog, 'End', '23:45');
    await expect(dialog.getByText('Shift length: 3h 45m')).toBeVisible();
  });

  test('nothing says next day', async () => {
    const dialog = page.getByRole('dialog', { name: 'Add a Shift' });
    await expect(dialog.getByText('next day', { exact: true })).toHaveCount(0);
  });

  test('an End of 00:00 makes the length 4h', async () => {
    const dialog = page.getByRole('dialog', { name: 'Add a Shift' });
    await pickTime(dialog, 'End', '00:00');
    await expect(dialog.getByText('Shift length: 4h')).toBeVisible();
  });

  test('it now says next day', async () => {
    const dialog = page.getByRole('dialog', { name: 'Add a Shift' });
    await expect(dialog.getByText('next day', { exact: true })).toBeVisible();
  });

  test('an End of 21:00 takes next day away', async () => {
    const dialog = page.getByRole('dialog', { name: 'Add a Shift' });
    await pickTime(dialog, 'End', '21:00');
    await expect(dialog.getByText('next day', { exact: true })).toHaveCount(0);
  });
});

test.describe.serial('when the Owner adds an Overnight Shift', () => {
  let sunday: string;

  test.beforeAll(async () => {
    const week = addDays(thisWeek, 28);
    sunday = addDays(week, 6);
    await openWeek(week);
    await page.getByRole('button', { name: `Add Shift for Sam Jones, ${formatLocalDate(sunday)}` }).click();
    await pickTime(page.getByRole('dialog', { name: 'Add a Shift' }), 'Start', '20:00');
    await pickTime(page.getByRole('dialog', { name: 'Add a Shift' }), 'End', '02:00');
  });

  test('Add Shift closes the dialog', async () => {
    const dialog = page.getByRole('dialog', { name: 'Add a Shift' });
    await dialog.getByRole('button', { name: 'Add Shift' }).click();
    await expect(dialog).toBeHidden();
  });

  test('the Shift shows on Sunday, the day it starts, marked (+1)', async () => {
    const sam = page.getByRole('table', { name: 'Rota' }).getByRole('row', { name: 'Sam Jones' });
    await expect(sam.getByRole('cell').nth(7)).toHaveText('20:00–02:00 (+1)');
  });

  test("focus returns to the + in Sam's Sunday", async () => {
    await expect(
      page.getByRole('button', { name: `Add Shift for Sam Jones, ${formatLocalDate(sunday)}` }),
    ).toBeFocused();
  });

  test('the Shift is still there after a reload', async () => {
    await page.reload();
    const sam = page.getByRole('table', { name: 'Rota' }).getByRole('row', { name: 'Sam Jones' });
    await expect(sam.getByRole('cell').nth(7)).toHaveText('20:00–02:00 (+1)');
  });
});

test.describe.serial("when the Owner adds a split shift under Sam's Sunday Overnight Shift", () => {
  let sunday: string;

  test.beforeAll(async () => {
    const week = addDays(thisWeek, 42);
    sunday = addDays(week, 6);
    await addShift(
      owner,
      { id: venueId, timeZone },
      { staffMemberId: samId, date: sunday, startTime: '20:00', endTime: '02:00' },
    );
    await openWeek(week);
    await page.getByRole('button', { name: `Add Shift for Sam Jones, ${formatLocalDate(sunday)}` }).click();
    await pickTime(page.getByRole('dialog', { name: 'Add a Shift' }), 'Start', '11:00');
    await pickTime(page.getByRole('dialog', { name: 'Add a Shift' }), 'End', '15:00');
  });

  test('Add Shift closes the dialog', async () => {
    const dialog = page.getByRole('dialog', { name: 'Add a Shift' });
    await dialog.getByRole('button', { name: 'Add Shift' }).click();
    await expect(dialog).toBeHidden();
  });

  test('Sunday shows both Shifts with a Rest warning', async () => {
    const sam = page.getByRole('table', { name: 'Rota' }).getByRole('row', { name: 'Sam Jones' });
    await expect(sam.getByRole('cell').nth(7)).toHaveText(
      `11:00–15:0020:00–02:00 (+1)Only 5h rest since ${formatLocalDate(sunday)}, 11:00–15:00Rest`,
    );
  });
});

test.describe.serial("when Sam works next Monday and the Owner adds Sam's Sunday Overnight Shift", () => {
  let sunday: string;
  let nextMonday: string;

  test.beforeAll(async () => {
    const week = addDays(thisWeek, 112);
    sunday = addDays(week, 6);
    nextMonday = addDays(week, 7);
    await addShift(
      owner,
      { id: venueId, timeZone },
      { staffMemberId: samId, date: nextMonday, startTime: '09:00', endTime: '17:00' },
    );
    await openWeek(week);
    await page.getByRole('button', { name: `Add Shift for Sam Jones, ${formatLocalDate(sunday)}` }).click();
    await pickTime(page.getByRole('dialog', { name: 'Add a Shift' }), 'Start', '20:00');
    await pickTime(page.getByRole('dialog', { name: 'Add a Shift' }), 'End', '02:00');
  });

  test('Add Shift closes the dialog', async () => {
    const dialog = page.getByRole('dialog', { name: 'Add a Shift' });
    await dialog.getByRole('button', { name: 'Add Shift' }).click();
    await expect(dialog).toBeHidden();
  });

  test('Next Week warns of only 7h rest on Monday', async () => {
    await goToWeek(page, { link: 'Next Week', weekStart: nextMonday });
    const sam = page.getByRole('table', { name: 'Rota' }).getByRole('row', { name: 'Sam Jones' });
    await expect(sam.getByRole('cell').nth(1)).toHaveText(
      `09:00–17:00Only 7h rest since ${formatLocalDate(sunday)}, 20:00–02:00 (+1)Rest`,
    );
  });
});

test.describe.serial('when the Owner tries to add a 17-hour Shift', () => {
  test.beforeAll(async () => {
    const week = addDays(thisWeek, 14);
    await openWeek(week);
    await page.getByRole('button', { name: `Add Shift for Alex Smith, ${formatLocalDate(week)}` }).click();
    await pickTime(page.getByRole('dialog', { name: 'Add a Shift' }), 'Start', '06:00');
    await pickTime(page.getByRole('dialog', { name: 'Add a Shift' }), 'End', '23:00');
  });

  test('Add Shift shows the 16-hour limit under End', async () => {
    const dialog = page.getByRole('dialog', { name: 'Add a Shift' });
    await dialog.getByRole('button', { name: 'Add Shift' }).click();
    await expect(dialog.getByLabel('End hour')).toHaveAccessibleDescription('Shifts can be at most 16 hours.');
  });

  test('Cancel asks before discarding', async () => {
    await page.getByRole('dialog', { name: 'Add a Shift' }).getByRole('button', { name: 'Cancel' }).click();
    await expect(page.getByRole('alertdialog').getByRole('button', { name: 'Discard changes' })).toBeVisible();
  });

  test("Discard changes leaves Alex's Monday empty", async () => {
    await page.getByRole('alertdialog').getByRole('button', { name: 'Discard changes' }).click();
    const alex = page.getByRole('table', { name: 'Rota' }).getByRole('row', { name: 'Alex Smith' });
    await expect(alex.getByRole('cell').nth(1)).toHaveText('');
  });
});

test.describe.serial('when the Owner adds a Shift with the keyboard alone', () => {
  let monday: string;
  let sundayBefore: string;

  test.beforeAll(async () => {
    monday = addDays(thisWeek, 70);
    sundayBefore = addDays(monday, -1);
    await addShift(
      owner,
      { id: venueId, timeZone },
      { staffMemberId: samId, date: sundayBefore, startTime: '20:00', endTime: '02:00' },
    );
    await openWeek(monday);
    await page.getByRole('button', { name: 'Remove Sam Jones from the Rota' }).focus();
  });

  test("Tab reaches the + in Sam's Monday", async () => {
    await page.keyboard.press('Tab');
    await expect(
      page.getByRole('button', { name: `Add Shift for Sam Jones, ${formatLocalDate(monday)}` }),
    ).toBeFocused();
  });

  test('Enter opens the dialog', async () => {
    await page.keyboard.press('Enter');
    await expect(page.getByRole('dialog', { name: 'Add a Shift' })).toBeVisible();
  });

  test('Enter on Add Shift closes the dialog', async () => {
    const dialog = page.getByRole('dialog', { name: 'Add a Shift' });
    await pickTime(dialog, 'Start', '09:00');
    await pickTime(dialog, 'End', '17:00');
    await dialog.getByRole('button', { name: 'Add Shift' }).press('Enter');
    await expect(dialog).toBeHidden();
  });

  test('Monday shows the Shift with a Rest warning', async () => {
    const sam = page.getByRole('table', { name: 'Rota' }).getByRole('row', { name: 'Sam Jones' });
    await expect(sam.getByRole('cell').nth(1)).toHaveText(
      `09:00–17:00Only 7h rest since ${formatLocalDate(sundayBefore)}, 20:00–02:00 (+1)Rest`,
    );
  });

  test("focus returns to the + in Sam's Monday", async () => {
    await expect(
      page.getByRole('button', { name: `Add Shift for Sam Jones, ${formatLocalDate(monday)}` }),
    ).toBeFocused();
  });
});

test.describe.serial('when Sam already has Shifts around Monday', () => {
  let monday: string;

  test.beforeAll(async () => {
    monday = addDays(thisWeek, 84);
    await addShift(
      owner,
      { id: venueId, timeZone },
      { staffMemberId: samId, date: addDays(monday, -1), startTime: '20:00', endTime: '02:00' },
    );
    await addShift(
      owner,
      { id: venueId, timeZone },
      { staffMemberId: samId, date: monday, startTime: '09:00', endTime: '17:00' },
    );
    await openWeek(monday);
  });

  test('a new Shift on Monday cannot start at 09', async () => {
    await page.getByRole('button', { name: `Add Shift for Sam Jones, ${formatLocalDate(monday)}` }).click();
    const hours = page.getByRole('dialog', { name: 'Add a Shift' }).getByLabel('Start hour');
    await expect(hours.locator('option[value="09"]')).toBeDisabled();
  });

  test('09 reads as working', async () => {
    const hours = page.getByRole('dialog', { name: 'Add a Shift' }).getByLabel('Start hour');
    await expect(hours.locator('option[value="09"]')).toHaveText('09 · working');
  });

  test('17 is free', async () => {
    const hours = page.getByRole('dialog', { name: 'Add a Shift' }).getByLabel('Start hour');
    await expect(hours.locator('option[value="17"]')).toBeEnabled();
  });

  test('the dialog says Sam is already working 09:00 to 17:00', async () => {
    const dialog = page.getByRole('dialog', { name: 'Add a Shift' });
    await expect(dialog.getByText('Already working 09:00 to 17:00')).toBeVisible();
  });

  test("01 is blocked by last Week's Overnight Shift", async () => {
    const hours = page.getByRole('dialog', { name: 'Add a Shift' }).getByLabel('Start hour');
    await expect(hours.locator('option[value="01"]')).toBeDisabled();
  });

  test('02 is free', async () => {
    const hours = page.getByRole('dialog', { name: 'Add a Shift' }).getByLabel('Start hour');
    await expect(hours.locator('option[value="02"]')).toBeEnabled();
  });
});

test.describe.serial('when the Owner gives Alex the times Sam already works on Monday', () => {
  test.beforeAll(async () => {
    const monday = addDays(thisWeek, 98);
    await addShift(
      owner,
      { id: venueId, timeZone },
      { staffMemberId: samId, date: monday, startTime: '09:00', endTime: '17:00' },
    );
    await openWeek(monday);
    await page.getByRole('button', { name: `Add Shift for Alex Smith, ${formatLocalDate(monday)}` }).click();
    await pickTime(page.getByRole('dialog', { name: 'Add a Shift' }), 'Start', '09:00');
    await pickTime(page.getByRole('dialog', { name: 'Add a Shift' }), 'End', '17:00');
  });

  test("Add Shift puts them on Alex's Monday", async () => {
    await page.getByRole('dialog', { name: 'Add a Shift' }).getByRole('button', { name: 'Add Shift' }).click();
    const alex = page.getByRole('table', { name: 'Rota' }).getByRole('row', { name: 'Alex Smith' });
    await expect(alex.getByRole('cell').nth(1)).toHaveText('09:00–17:00');
  });
});

async function openWeek(weekStart: string) {
  await page.goto(`/venues/${venueId}/rota/${weekStart}`);
  await expect(page.getByRole('heading', { name: weekHeadingName(weekStart) })).toBeVisible();
}
