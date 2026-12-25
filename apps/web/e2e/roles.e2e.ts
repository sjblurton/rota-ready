import { expect, test, type Page } from '@playwright/test';
import { addDays, daysBetween, formatLocalDate } from '@rota-ready/shared';
import { openJourneyPage, screenshotStep, screenshotCloseUp } from './journey-page';
import {
  addRole,
  addShift,
  addStaffMember,
  createVenue,
  logIn,
  setStaffMemberRoles,
  signUpOwner,
  thisWeekShownTo,
  type Owner,
  weekHeadingName,
} from './seed';

const venueName = 'The Rose & Crown';
const timeZone = 'Europe/London';
const rotaWeekUrl = /\/rota\/\d{4}-\d{2}-\d{2}$/;

test.describe.serial('Managing Roles on the Settings tab', () => {
  let page: Page;
  let owner: Owner;
  let lastWeek: string;
  let plannedWeek: string;

  function weekHeading(weekStart: string) {
    return page.getByRole('heading', { name: weekHeadingName(weekStart) });
  }

  async function openRota(weekStart: string) {
    if (!rotaWeekUrl.test(page.url())) {
      await page.getByRole('tab', { name: 'Rota' }).click();
      await page.waitForURL(rotaWeekUrl);
    }
    const shownWeek = page.url().slice(-10);
    const weeksAway = daysBetween({ from: shownWeek, to: weekStart }) / 7;
    const link = weeksAway > 0 ? 'Next Week' : 'Previous Week';
    for (let step = 1; step <= Math.abs(weeksAway); step++) {
      await page.getByRole('link', { name: link }).click();
      const direction = Math.sign(weeksAway);
      await expect(weekHeading(addDays(shownWeek, 7 * direction * step))).toBeVisible();
    }
    await expect(weekHeading(weekStart)).toBeVisible();
  }

  function tuesdayCell(staffMemberName: string) {
    return page
      .getByRole('table', { name: 'Rota' })
      .getByRole('row', { name: staffMemberName })
      .getByRole('cell')
      .nth(2);
  }

  function staffRow(name: string) {
    return page.getByRole('table', { name: 'Staff' }).getByRole('row', { name });
  }

  function roleBadges() {
    return page.getByRole('tabpanel').getByRole('list', { name: 'Roles' }).getByRole('listitem');
  }

  function dialog() {
    return page.getByRole('dialog');
  }

  function mergeQuestion() {
    return page.getByRole('alertdialog', { name: 'Merge Barista into Bar staff?' });
  }

  function wednesdayCell(staffMemberName: string) {
    return page
      .getByRole('table', { name: 'Rota' })
      .getByRole('row', { name: staffMemberName })
      .getByRole('cell')
      .nth(3);
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone });
    const kitchen = await addRole(owner, { venueId: venue.id, name: 'Kitchen' });
    const bar = await addRole(owner, { venueId: venue.id, name: 'Bar' });
    const barista = await addRole(owner, { venueId: venue.id, name: 'Barista' });
    const door = await addRole(owner, { venueId: venue.id, name: 'Door' });
    const sam = await addStaffMember(owner, venue.id, {
      name: 'Sam Jones',
      roleId: kitchen.id,
      email: 'sam@example.com',
    });
    await setStaffMemberRoles(owner, {
      venueId: venue.id,
      staffMemberId: sam.id,
      roles: { roleIds: [kitchen.id, door.id], usualRoleId: kitchen.id },
    });
    await addStaffMember(owner, venue.id, { name: 'Jo Bloggs', roleId: bar.id, email: 'jo@example.com' });
    page = await openJourneyPage(browser);
    await logIn(page, owner, venueName);
    const thisWeek = await thisWeekShownTo(page, venue.id);
    lastWeek = addDays(thisWeek, -7);
    plannedWeek = addDays(thisWeek, 14);
    for (const [weekStart, role] of [
      [lastWeek, bar],
      [plannedWeek, barista],
    ] as const) {
      await addShift(owner, venue, {
        staffMemberId: sam.id,
        date: addDays(weekStart, 1),
        startTime: '17:00',
        endTime: '23:00',
        roleId: role.id,
      });
      await addShift(owner, venue, {
        staffMemberId: sam.id,
        date: addDays(weekStart, 2),
        startTime: '18:00',
        endTime: '23:00',
        roleId: door.id,
      });
    }
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo });
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test("shows Sam's one-off Bar Shift last Week and Barista Shift in two Weeks", async () => {
    await openRota(lastWeek);
    await expect(tuesdayCell('Sam Jones')).toHaveText('17:00–23:00Bar');
    await openRota(plannedWeek);
    await expect(tuesdayCell('Sam Jones')).toHaveText('17:00–23:00Barista');
  });

  test('shows Bar as Jo’s Role on the Staff tab', async () => {
    await page.getByRole('tab', { name: 'Staff' }).click();
    await expect(staffRow('Jo Bloggs')).toContainText('Bar');
  });

  test("shows the Venue's Roles as badges beside the Venue card", async () => {
    await page.getByRole('tab', { name: 'Settings' }).click();
    await expect(roleBadges()).toHaveText(['Bar', 'Barista', 'Door', 'Kitchen']);
  });

  test('shows 4 of 50 Roles in Manage Roles', async ({ browserName }, testInfo) => {
    await page.getByRole('button', { name: 'Manage Roles' }).click();
    await expect(dialog().getByRole('heading', { name: 'Manage Roles' })).toBeVisible();
    await expect(dialog()).toContainText('4 of 50 Roles');
    await screenshotCloseUp(dialog(), { name: 'manage-roles', browserName, testInfo });
  });

  test("refuses renaming Bar to another Role's name, with the message under the name", async () => {
    await dialog().getByRole('button', { name: 'Rename Bar', exact: true }).click();
    await dialog().getByLabel('New name for Bar').fill('kitchen');
    await dialog().getByRole('button', { name: 'Save' }).click();
    await expect(dialog().getByText('This Venue already has a Role with that name.')).toBeVisible();
  });

  test('cancels the rename and shows Bar again', async () => {
    await dialog().getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog().getByLabel('New name for Bar')).toHaveCount(0);
  });

  test('renames Bar to Bar staff', async () => {
    await dialog().getByRole('button', { name: 'Rename Bar', exact: true }).click();
    await dialog().getByLabel('New name for Bar').fill('Bar staff');
    await dialog().getByRole('button', { name: 'Save' }).click();
    await expect(dialog().getByRole('list', { name: 'Roles' }).getByRole('listitem')).toHaveText([
      /^Bar staff/,
      /^Barista/,
      /^Door/,
      /^Kitchen/,
    ]);
  });

  test('picks Bar staff to merge Barista into', async () => {
    await dialog().getByRole('button', { name: 'Merge Barista into another Role' }).click();
    await dialog().getByLabel('Merge Barista into').selectOption({ label: 'Bar staff' });
    await expect(dialog().getByLabel('Merge Barista into')).toHaveAccessibleDescription(
      /Everyone and every Shift with Barista moves to the Role you choose/,
    );
  });

  test('asks before merging, naming both Roles, and Cancel keeps Barista', async ({ browserName }, testInfo) => {
    await dialog().getByRole('button', { name: 'Merge', exact: true }).click();
    await expect(mergeQuestion()).toHaveAccessibleDescription(
      "Everyone and every Shift with Barista moves to Bar staff, and Barista is removed. This can't be undone.",
    );
    await screenshotCloseUp(mergeQuestion(), { name: 'merge-question', browserName, testInfo });
    await mergeQuestion().getByRole('button', { name: 'Cancel' }).click();
    await expect(mergeQuestion()).toBeHidden();
    await expect(dialog().getByLabel('Merge Barista into').locator('option:checked')).toHaveText('Bar staff');
    await expect(dialog()).toContainText('4 of 50 Roles');
  });

  test('merges Barista into Bar staff, and Barista is gone', async () => {
    await dialog().getByRole('button', { name: 'Merge', exact: true }).click();
    await mergeQuestion().getByRole('button', { name: 'Merge', exact: true }).click();
    await expect(dialog()).toContainText('3 of 50 Roles');
    await dialog().getByRole('button', { name: 'Close' }).click();
    await expect(dialog()).toHaveCount(0);
    await expect(roleBadges()).toHaveText(['Bar staff', 'Door', 'Kitchen']);
  });

  test('shows Bar staff as Jo’s Role on the Staff tab', async () => {
    await page.getByRole('tab', { name: 'Staff' }).click();
    await expect(staffRow('Jo Bloggs')).toContainText('Bar staff');
  });

  test("shows Bar staff on last Week's Shift and on the merged Shift in two Weeks", async () => {
    await openRota(lastWeek);
    await expect(tuesdayCell('Sam Jones')).toHaveText('17:00–23:00Bar staff');
    await openRota(plannedWeek);
    await expect(tuesdayCell('Sam Jones')).toHaveText('17:00–23:00Bar staff');
  });

  test("refuses to archive Kitchen, Sam's usual Role, with a message saying why", async () => {
    await page.getByRole('tab', { name: 'Settings' }).click();
    await page.getByRole('button', { name: 'Manage Roles' }).click();
    await dialog().getByRole('button', { name: 'Archive Kitchen' }).click();
    await expect(dialog()).toContainText('Archive Kitchen?');
    await dialog().getByRole('button', { name: 'Archive', exact: true }).click();
    await expect(dialog().getByRole('alert')).toHaveText(
      "This Role is someone's usual Role. Give them a different usual Role on the Staff tab, then archive it.",
    );
    await expect(dialog()).toContainText('3 of 50 Roles');
  });

  test('archives Door, and it leaves the Roles and the badges', async () => {
    await dialog().getByRole('button', { name: 'Cancel' }).click();
    await dialog().getByRole('button', { name: 'Archive Door' }).click();
    await expect(dialog()).toContainText('Shifts that already have it keep it.');
    await dialog().getByRole('button', { name: 'Archive', exact: true }).click();
    await expect(dialog()).toContainText('2 of 50 Roles');
    await expect(dialog().getByRole('list', { name: 'Roles' }).getByRole('listitem')).toHaveText([
      /^Bar staff/,
      /^Kitchen/,
    ]);
    await dialog().getByRole('button', { name: 'Close' }).click();
    await expect(roleBadges()).toHaveText(['Bar staff', 'Kitchen']);
  });

  test("keeps Door on Sam's Shift last Week", async () => {
    await openRota(lastWeek);
    await expect(wednesdayCell('Sam Jones')).toHaveText('18:00–23:00Door');
  });

  test("leaves Door out of the Roles for Sam's new Shift, though Sam works it", async () => {
    await openRota(plannedWeek);
    await page
      .getByRole('button', { name: `Add Shift for Sam Jones, ${formatLocalDate(addDays(plannedWeek, 3))}` })
      .click();
    await expect(dialog().getByLabel('Role', { exact: true }).getByRole('option')).toHaveText([
      'Kitchen (usual)',
      'Bar staff',
      'New Role…',
    ]);
    await dialog().getByRole('button', { name: 'Cancel' }).click();
  });

  test("still shows Door as the Role of Sam's planned Door Shift", async () => {
    await page
      .getByRole('button', {
        name: `Edit Sam Jones's Shift on ${formatLocalDate(addDays(plannedWeek, 2))}, 18:00–23:00`,
      })
      .click();
    await expect(dialog().getByLabel('Role', { exact: true }).locator('option:checked')).toHaveText('Door');
    await dialog().getByRole('button', { name: 'Cancel' }).click();
  });

  test('keeps the renamed, merged and archived Roles after a reload', async () => {
    await page.getByRole('tab', { name: 'Settings' }).click();
    await page.reload();
    await expect(roleBadges()).toHaveText(['Bar staff', 'Kitchen']);
  });
});
