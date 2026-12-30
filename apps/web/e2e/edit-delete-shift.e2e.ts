import { expect, test, type Page } from '@playwright/test';
import { addDays, formatLocalDate } from '@rota-ready/shared';
import {
  expectTime,
  openJourneyPage,
  pickTime,
  screenshotCloseUp,
  screenshotStep,
  waitForAnimations,
} from './journey-page';
import {
  addRole,
  addShift,
  addStaffMember,
  createVenue,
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
let alexId: string;
let thisWeek: string;

test.beforeAll(async ({ browser, baseURL }) => {
  owner = await signUpOwner(baseURL);
  venueId = (await createVenue(owner, { name: venueName, timeZone })).id;
  const kitchenRoleId = (await addRole(owner, { venueId, name: 'Kitchen' })).id;
  const floorRoleId = (await addRole(owner, { venueId, name: 'Floor' })).id;
  const barRoleId = (await addRole(owner, { venueId, name: 'Bar' })).id;
  samId = (await addStaffMember(owner, venueId, { name: 'Sam Jones', roleId: floorRoleId, email: 'sam@example.com' }))
    .id;
  await setStaffMemberRoles(owner, {
    venueId,
    staffMemberId: samId,
    roles: { roleIds: [floorRoleId, barRoleId, kitchenRoleId], usualRoleId: floorRoleId },
  });
  alexId = (await addStaffMember(owner, venueId, { name: 'Alex Smith', roleId: barRoleId, email: 'alex@example.com' }))
    .id;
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

test.describe.serial("when the Owner opens Sam's Wednesday Shift from the grid", () => {
  let wednesday: string;

  test.beforeAll(async () => {
    const week = addDays(thisWeek, 14);
    wednesday = addDays(week, 2);
    await addShift(
      owner,
      { id: venueId, timeZone },
      { staffMemberId: samId, date: wednesday, startTime: '09:00', endTime: '17:00' },
    );
    await openWeek(week);
  });

  test('the dialog opens for Sam', async () => {
    await page
      .getByRole('button', { name: `Edit Sam Jones's Shift on ${formatLocalDate(wednesday)}, 09:00–17:00` })
      .click();
    await expect(page.getByRole('dialog').getByLabel('Staff Member').locator('option:checked')).toHaveText('Sam Jones');
  });

  test('Day is Wednesday', async () => {
    await expect(page.getByRole('dialog').getByLabel('Day')).toHaveValue(wednesday);
  });

  test('Start is 09:00', async () => {
    await expectTime(page.getByRole('dialog'), 'Start', '09:00');
  });

  test('End is 17:00', async () => {
    await expectTime(page.getByRole('dialog'), 'End', '17:00');
  });
});

test.describe.serial("when the Owner gives Sam's Wednesday Shift to Alex, who already works then", () => {
  let wednesday: string;
  let thursday: string;

  test.beforeAll(async () => {
    const week = addDays(thisWeek, 28);
    wednesday = addDays(week, 2);
    thursday = addDays(week, 3);
    await addShift(
      owner,
      { id: venueId, timeZone },
      { staffMemberId: samId, date: wednesday, startTime: '09:00', endTime: '17:00' },
    );
    await addShift(
      owner,
      { id: venueId, timeZone },
      { staffMemberId: alexId, date: wednesday, startTime: '09:00', endTime: '17:00' },
    );
    await openWeek(week);
    await page
      .getByRole('button', { name: `Edit Sam Jones's Shift on ${formatLocalDate(wednesday)}, 09:00–17:00` })
      .click();
  });

  test('choosing Alex says Alex is already working', async () => {
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Staff Member').selectOption({ label: 'Alex Smith' });
    await expect(dialog.getByText('Already working 09:00 to 17:00')).toBeVisible();
  });

  test('Start stays at 09:00 for Alex', async () => {
    await expectTime(page.getByRole('dialog'), 'Start', '09:00');
  });

  test('End stays at 17:00 for Alex', async () => {
    await expectTime(page.getByRole('dialog'), 'End', '17:00');
  });

  test('choosing Thursday takes the warning away', async () => {
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Day').selectOption({ label: formatLocalDate(thursday) });
    await expect(dialog.getByText('Already working 09:00 to 17:00')).toHaveCount(0);
  });

  test('choosing Wednesday again brings the warning back', async () => {
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Day').selectOption({ label: formatLocalDate(wednesday) });
    await expect(dialog.getByText('Already working 09:00 to 17:00')).toBeVisible();
  });

  test('Start stays at 09:00 after the Day changes', async () => {
    await expectTime(page.getByRole('dialog'), 'Start', '09:00');
  });

  test('End stays at 17:00 after the Day changes', async () => {
    await expectTime(page.getByRole('dialog'), 'End', '17:00');
  });

  test('Save changes refuses to save over the Shift Alex has', async () => {
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('button', { name: 'Save changes' }).click();
    await expect(dialog.getByText('This Staff Member already has a Shift at that time.')).toBeVisible();
  });

  test('choosing Thursday again takes the warning away', async () => {
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Day').selectOption({ label: formatLocalDate(thursday) });
    await expect(dialog.getByText('Already working 09:00 to 17:00')).toHaveCount(0);
  });

  test('Save changes closes the dialog', async () => {
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('button', { name: 'Save changes' }).click();
    await expect(dialog).toBeHidden();
  });

  test("the Shift shows on Alex's Thursday", async () => {
    const alex = page.getByRole('table', { name: 'Rota' }).getByRole('row', { name: 'Alex Smith' });
    await expect(alex.getByRole('cell').nth(4)).toHaveText('09:00–17:00');
  });

  test("Sam's Wednesday is empty", async () => {
    const sam = page.getByRole('table', { name: 'Rota' }).getByRole('row', { name: 'Sam Jones' });
    await expect(sam.getByRole('cell').nth(3)).toHaveText('');
  });

  test("a reload keeps the Shift on Alex's Thursday", async () => {
    await page.reload();
    const alex = page.getByRole('table', { name: 'Rota' }).getByRole('row', { name: 'Alex Smith' });
    await expect(alex.getByRole('cell').nth(4)).toHaveText('09:00–17:00');
  });

  test("Sam's Wednesday is still empty", async () => {
    const sam = page.getByRole('table', { name: 'Rota' }).getByRole('row', { name: 'Sam Jones' });
    await expect(sam.getByRole('cell').nth(3)).toHaveText('');
  });
});

test.describe.serial("when the Owner deletes Alex's Tuesday Shift", () => {
  let tuesday: string;

  test.beforeAll(async () => {
    const week = addDays(thisWeek, 42);
    tuesday = addDays(week, 1);
    await addShift(
      owner,
      { id: venueId, timeZone },
      { staffMemberId: alexId, date: week, startTime: '09:00', endTime: '17:00' },
    );
    await addShift(
      owner,
      { id: venueId, timeZone },
      { staffMemberId: alexId, date: tuesday, startTime: '09:00', endTime: '17:00' },
    );
    await openWeek(week);
    await page
      .getByRole('button', { name: `Edit Alex Smith's Shift on ${formatLocalDate(tuesday)}, 09:00–17:00` })
      .click();
  });

  test('Delete Shift asks about that Shift', async () => {
    await page.getByRole('dialog').getByRole('button', { name: 'Delete Shift' }).click();
    await expect(page.getByRole('alertdialog')).toContainText(`Alex Smith, ${formatLocalDate(tuesday)}, 09:00–17:00.`);
  });

  test("the question says it can't be undone", async () => {
    await expect(page.getByRole('alertdialog')).toContainText("This can't be undone.");
  });

  test('a refused Delete shows the failure inside the question', async () => {
    await page.route('**/shifts/*', (route) =>
      route.request().method() === 'DELETE'
        ? route.fulfill({ status: 404, json: { code: 'not_found' } })
        : route.continue(),
    );
    const question = page.getByRole('alertdialog');
    await question.getByRole('button', { name: 'Delete' }).click();
    await expect(question.getByRole('alert')).toBeVisible();
    await page.unroute('**/shifts/*');
  });

  test('Delete can be pressed again', async () => {
    await expect(page.getByRole('alertdialog').getByRole('button', { name: 'Delete' })).toBeEnabled();
  });

  test('Delete closes the question', async () => {
    await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click();
    await expect(page.getByRole('alertdialog')).toBeHidden();
  });

  test('the Edit Shift dialog closes too', async () => {
    await expect(page.getByRole('dialog')).toBeHidden();
  });

  test('the Shift leaves the grid', async () => {
    const alex = page.getByRole('table', { name: 'Rota' }).getByRole('row', { name: 'Alex Smith' });
    await expect(alex.getByRole('cell').nth(2)).toHaveText('');
  });

  test('a reload keeps the Shift deleted', async () => {
    await page.reload();
    const alex = page.getByRole('table', { name: 'Rota' }).getByRole('row', { name: 'Alex Smith' });
    await expect(alex.getByRole('cell').nth(2)).toHaveText('');
  });

  test("Alex's Monday Shift is still there", async () => {
    const alex = page.getByRole('table', { name: 'Rota' }).getByRole('row', { name: 'Alex Smith' });
    await expect(alex.getByRole('cell').nth(1)).toHaveText('09:00–17:00');
  });
});

test.describe.serial('when the Owner adds a Shift with a Role and notes', () => {
  let thursday: string;

  test.beforeAll(async () => {
    const week = addDays(thisWeek, 56);
    thursday = addDays(week, 3);
    await openWeek(week);
    await page.getByRole('button', { name: `Add Shift for Sam Jones, ${formatLocalDate(thursday)}` }).click();
    const dialog = page.getByRole('dialog', { name: 'Add a Shift' });
    await pickTime(dialog, 'Start', '18:00');
    await pickTime(dialog, 'End', '23:00');
    await dialog.getByLabel('Role', { exact: true }).selectOption({ label: 'Bar' });
    await dialog.getByLabel('Notes (optional)').fill('Cash up at close');
  });

  test("the Role list offers Sam's Roles with the usual one first", async () => {
    const role = page.getByRole('dialog', { name: 'Add a Shift' }).getByLabel('Role', { exact: true });
    await expect(role.getByRole('option')).toHaveText(['Floor (usual)', 'Bar', 'Kitchen', 'New Role…']);
  });

  test('Add Shift shows the Role on the grid', async () => {
    await page.getByRole('dialog', { name: 'Add a Shift' }).getByRole('button', { name: 'Add Shift' }).click();
    const sam = page.getByRole('table', { name: 'Rota' }).getByRole('row', { name: 'Sam Jones' });
    await expect(sam.getByRole('cell').nth(4)).toHaveText(/^18:00–23:00Bar/);
  });

  test('the grid shows the notes', async () => {
    const sam = page.getByRole('table', { name: 'Rota' }).getByRole('row', { name: 'Sam Jones' });
    await expect(sam.getByRole('cell').nth(4)).toHaveText(/BarCash up at close$/);
  });

  test("Sam's hours for the Week read 5h", async () => {
    const sam = page.getByRole('table', { name: 'Rota' }).getByRole('row', { name: 'Sam Jones' });
    await expect(sam.getByRole('cell').first()).toHaveText('Sam JonesFloor5hRemove');
  });

  test('the new Shift opens with Bar chosen', async ({ browserName }, testInfo) => {
    await page
      .getByRole('button', { name: `Edit Sam Jones's Shift on ${formatLocalDate(thursday)}, 18:00–23:00` })
      .click();
    const dialog = page.getByRole('dialog', { name: 'Edit Shift' });
    await expect(dialog.getByLabel('Role', { exact: true }).locator('option:checked')).toHaveText('Bar');
    await screenshotCloseUp(dialog, { name: 'edit-shift', browserName, testInfo });
  });
});

test.describe.serial('when the Owner changes the Role and notes of a Shift just added', () => {
  test.beforeAll(async () => {
    const week = addDays(thisWeek, 84);
    const thursday = addDays(week, 3);
    await openWeek(week);
    await page.getByRole('button', { name: `Add Shift for Sam Jones, ${formatLocalDate(thursday)}` }).click();
    const add = page.getByRole('dialog', { name: 'Add a Shift' });
    await pickTime(add, 'Start', '18:00');
    await pickTime(add, 'End', '23:00');
    await add.getByRole('button', { name: 'Add Shift' }).click();
    await page
      .getByRole('button', { name: `Edit Sam Jones's Shift on ${formatLocalDate(thursday)}, 18:00–23:00` })
      .click();
    const edit = page.getByRole('dialog', { name: 'Edit Shift' });
    await edit.getByLabel('Role', { exact: true }).selectOption({ label: 'Kitchen' });
    await edit.getByLabel('Notes (optional)').fill('Open up at 17:45');
  });

  test('Save changes shows the new Role on the grid', async () => {
    await page.getByRole('dialog', { name: 'Edit Shift' }).getByRole('button', { name: 'Save changes' }).click();
    const sam = page.getByRole('table', { name: 'Rota' }).getByRole('row', { name: 'Sam Jones' });
    await expect(sam.getByRole('cell').nth(4)).toHaveText(/^18:00–23:00Kitchen/);
  });

  test('the grid shows the new notes', async () => {
    const sam = page.getByRole('table', { name: 'Rota' }).getByRole('row', { name: 'Sam Jones' });
    await expect(sam.getByRole('cell').nth(4)).toHaveText(/KitchenOpen up at 17:45$/);
  });
});

test.describe.serial("when the Owner adds another Shift from Alex's Edit Shift", () => {
  let monday: string;

  test.beforeAll(async () => {
    monday = addDays(thisWeek, 70);
    await addShift(
      owner,
      { id: venueId, timeZone },
      { staffMemberId: alexId, date: monday, startTime: '09:00', endTime: '17:00' },
    );
    await openWeek(monday);
  });

  test("Edit Shift's buttons sit on one row", async ({ browserName }, testInfo) => {
    await page
      .getByRole('button', { name: `Edit Alex Smith's Shift on ${formatLocalDate(monday)}, 09:00–17:00` })
      .click();
    const edit = page.getByRole('dialog', { name: 'Edit Shift' });
    await waitForAnimations(edit);
    const buttonMiddles = await Promise.all(
      ['Add another Shift', 'Delete Shift', 'Cancel', 'Save changes'].map(async (name) => {
        const box = await edit.getByRole('button', { name }).boundingBox();
        return box && box.y + box.height / 2;
      }),
    );
    expect(new Set(buttonMiddles).size).toBe(1);
    await screenshotCloseUp(edit, { name: 'edit-shift', browserName, testInfo });
  });

  test('Add another Shift opens a dialog for Alex', async () => {
    await page.getByRole('dialog', { name: 'Edit Shift' }).getByRole('button', { name: 'Add another Shift' }).click();
    await expect(page.getByRole('dialog', { name: 'Add a Shift' })).toContainText('Alex Smith');
  });

  test("the Shift's day is pressed", async () => {
    const dialog = page.getByRole('dialog', { name: 'Add a Shift' });
    await expect(dialog.getByRole('button', { name: formatLocalDate(monday) })).toHaveAttribute('aria-pressed', 'true');
  });

  test('Escape closes the add dialog', async () => {
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name: 'Add a Shift' })).toBeHidden();
  });

  test('focus returns to the Shift', async () => {
    await expect(
      page.getByRole('button', { name: `Edit Alex Smith's Shift on ${formatLocalDate(monday)}, 09:00–17:00` }),
    ).toBeFocused();
  });

  test('the Shift opens again with its End still 17:00', async () => {
    await page
      .getByRole('button', { name: `Edit Alex Smith's Shift on ${formatLocalDate(monday)}, 09:00–17:00` })
      .click();
    await expectTime(page.getByRole('dialog', { name: 'Edit Shift' }), 'End', '17:00');
  });

  test('an End of 13:00 makes the length 4h', async () => {
    const edit = page.getByRole('dialog', { name: 'Edit Shift' });
    await pickTime(edit, 'End', '13:00');
    await expect(edit.getByText('Shift length: 4h')).toBeVisible();
  });

  test('Add another Shift after the change opens the add dialog', async () => {
    await page.getByRole('dialog', { name: 'Edit Shift' }).getByRole('button', { name: 'Add another Shift' }).click();
    await expect(page.getByRole('dialog', { name: 'Add a Shift' })).toBeVisible();
  });

  test('18:00 to 22:00 makes the new length 4h', async () => {
    const dialog = page.getByRole('dialog', { name: 'Add a Shift' });
    await pickTime(dialog, 'Start', '18:00');
    await pickTime(dialog, 'End', '22:00');
    await expect(dialog.getByText('Shift length: 4h')).toBeVisible();
  });

  test('Add Shift shows the new Shift on Monday', async () => {
    await page.getByRole('dialog', { name: 'Add a Shift' }).getByRole('button', { name: 'Add Shift' }).click();
    const alex = page.getByRole('table', { name: 'Rota' }).getByRole('row', { name: 'Alex Smith' });
    await expect(alex.getByRole('cell').nth(1)).toContainText('18:00–22:00');
  });

  test('the first Shift shows its new End', async () => {
    const alex = page.getByRole('table', { name: 'Rota' }).getByRole('row', { name: 'Alex Smith' });
    await expect(alex.getByRole('cell').nth(1)).toContainText('09:00–13:00');
  });

  test('focus returns to the changed Shift', async () => {
    await expect(
      page.getByRole('button', { name: `Edit Alex Smith's Shift on ${formatLocalDate(monday)}, 09:00–13:00` }),
    ).toBeFocused();
  });
});

test.describe.serial('when the Owner adds a Shift last Week and Publishes it', () => {
  let lastWeek: string;

  test.beforeAll(async () => {
    lastWeek = addDays(thisWeek, -7);
    await openWeek(lastWeek);
    await page.getByRole('button', { name: `Add Shift for Sam Jones, ${formatLocalDate(lastWeek)}` }).click();
    await pickTime(page.getByRole('dialog', { name: 'Add a Shift' }), 'Start', '09:00');
    await pickTime(page.getByRole('dialog', { name: 'Add a Shift' }), 'End', '17:00');
  });

  test('Add Shift puts the Shift on the grid', async () => {
    await page.getByRole('dialog', { name: 'Add a Shift' }).getByRole('button', { name: 'Add Shift' }).click();
    const sam = page.getByRole('table', { name: 'Rota' }).getByRole('row', { name: 'Sam Jones' });
    await expect(sam.getByRole('cell').nth(1)).toHaveText('09:00–17:00');
  });

  test('Publish asks first', async () => {
    await page.getByRole('button', { name: 'Publish' }).click();
    await expect(page.getByRole('alertdialog').getByRole('button', { name: 'Publish' })).toBeVisible();
  });

  test('confirming Publish offers Done', async () => {
    await page.getByRole('alertdialog').getByRole('button', { name: 'Publish' }).click();
    await expect(page.getByRole('alertdialog').getByRole('button', { name: 'Done' })).toBeVisible();
  });

  test('Done shows the Shift that has started as No reply', async () => {
    await page.getByRole('alertdialog').getByRole('button', { name: 'Done' }).click();
    const sam = page.getByRole('table', { name: 'Rota' }).getByRole('row', { name: 'Sam Jones' });
    await expect(sam.getByRole('cell').nth(1)).toHaveText('09:00–17:00No reply');
  });
});

async function openWeek(weekStart: string) {
  await page.goto(`/venues/${venueId}/rota/${weekStart}`);
  await expect(page.getByRole('heading', { name: weekHeadingName(weekStart) })).toBeVisible();
}
