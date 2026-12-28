import { expect, test, type Page, type Route } from '@playwright/test';
import { addDays, daysBetween, formatLocalDate, type Shift } from '@rota-ready/shared';
import {
  openJourneyPage,
  screenshotStep,
  pickTime,
  expectTime,
  screenshotCloseUp,
  waitForAnimations,
} from './journey-page';
import {
  addRole,
  archiveRole,
  addRotaRow,
  addShift,
  addStaffMember,
  changeShift,
  createVenue,
  deleteShift,
  logIn,
  setStaffMemberRoles,
  signUpOwner,
  staffMemberNamed,
  type Owner,
  weekHeadingName,
} from './seed';
import { resizeWindow } from './resize-window';

const venueName = 'The Rose & Crown';
const rotaWeekUrl = /\/rota\/\d{4}-\d{2}-\d{2}$/;

function anHourLater(isoTime: string) {
  return new Date(Date.parse(isoTime) + 60 * 60 * 1000).toISOString();
}

type StaffMemberDay = { staffMemberName: string; day: string };

function holdWhenArmed(isHeld: (method: string, pathname: string) => boolean) {
  let release: (() => void) | undefined;
  let isArmed = false;
  const held = new Promise<void>((resolve) => (release = resolve));
  return {
    arm: () => {
      isArmed = true;
    },
    release: () => release?.(),
    route: async (route: Route) => {
      if (isArmed && isHeld(route.request().method(), new URL(route.request().url()).pathname)) {
        await held;
      }
      await route.continue();
    },
  };
}

const isRotaLookup = (method: string, pathname: string) => method === 'GET' && /\/rotas\/[\d-]+$/.test(pathname);

test.describe.serial('Building the Rota', () => {
  let page: Page;
  let owner: Owner;
  let thisWeek: string;
  let plannedWeek: string;
  let nextWeek: string;
  let venueId: string;
  let kitchenRoleId: string;
  let fridayShift: Shift;
  let saturdayShift: Shift;
  let floorRoleId: string;
  let barRoleId: string;

  function weekHeading(weekStart: string) {
    return page.getByRole('heading', {
      name: weekHeadingName(weekStart),
    });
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

  async function blurWhatHasFocus() {
    await page.evaluate(() => (document.activeElement as HTMLElement).blur());
  }

  function rotaGrid() {
    return page.getByRole('table', { name: 'Rota' });
  }

  function rotaCell({ staffMemberName, day }: StaffMemberDay, weekStart = plannedWeek) {
    return rotaGrid()
      .getByRole('row', { name: staffMemberName })
      .getByRole('cell')
      .nth(1 + daysBetween({ from: weekStart, to: day }));
  }

  function editShiftButton({ staffMemberName, day }: StaffMemberDay, times = '09:00–17:00') {
    return page.getByRole('button', {
      name: `Edit ${staffMemberName}'s Shift on ${formatLocalDate(day)}, ${times}`,
    });
  }

  function addShiftButton({ staffMemberName, day }: StaffMemberDay) {
    return page.getByRole('button', { name: `Add Shift for ${staffMemberName}, ${formatLocalDate(day)}` });
  }

  function addShiftDialog() {
    return page.getByRole('dialog', { name: 'Add a Shift' });
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone: 'Europe/London' });
    venueId = venue.id;
    kitchenRoleId = (await addRole(owner, { venueId: venue.id, name: 'Kitchen' })).id;
    const floor = await addRole(owner, { venueId: venue.id, name: 'Floor' });
    const bar = await addRole(owner, { venueId: venue.id, name: 'Bar' });
    floorRoleId = floor.id;
    barRoleId = bar.id;
    const sam = await addStaffMember(owner, venue.id, {
      name: 'Sam Jones',
      roleId: floor.id,
      email: 'sam@example.com',
    });
    await setStaffMemberRoles(owner, {
      venueId: venue.id,
      staffMemberId: sam.id,
      roles: {
        roleIds: [floor.id, bar.id, kitchenRoleId],
        usualRoleId: floor.id,
      },
    });
    await addStaffMember(owner, venue.id, { name: 'Alex Smith', roleId: bar.id, email: 'alex@example.com' });
    page = await openJourneyPage(browser);
    await logIn(page, owner, venueName);
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo });
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test("opens this Week's Draft Rota listing everyone who works one of its Roles", async () => {
    await page.getByRole('tab', { name: 'Rota' }).click();
    await page.waitForURL(rotaWeekUrl);
    thisWeek = page.url().slice(-10);
    plannedWeek = addDays(thisWeek, 14);
    nextWeek = addDays(plannedWeek, 7);
    await expect(weekHeading(thisWeek)).toBeVisible();
    await expect(page.getByRole('tabpanel').getByText('Draft', { exact: true })).toBeVisible();
    await expect(
      rotaGrid()
        .getByRole('row')
        .filter({ has: page.getByRole('cell') }),
    ).toHaveText([/Alex Smith/, /Sam Jones/]);
    await expect(page.getByLabel('Add a row')).toHaveCount(0);
  });

  test('lists Jo, who joined after this Week was saved, with Add row', async () => {
    await addRotaRow(owner, venueId, {
      departmentName: 'Main',
      weekStart: thisWeek,
      staffMemberId: (await staffMemberNamed(owner, { venueId, name: 'Sam Jones' })).id,
    });
    await addStaffMember(owner, venueId, { name: 'Jo Bloggs', roleId: kitchenRoleId, email: 'jo@example.com' });
    await page.reload();
    await expect(rotaGrid().getByRole('row', { name: 'Jo Bloggs' })).toHaveCount(0);
    await page.getByLabel('Add a row').selectOption({ label: 'Jo Bloggs' });
    await page.getByRole('button', { name: 'Add row' }).click();
    await expect(
      rotaGrid()
        .getByRole('row')
        .filter({ has: page.getByRole('cell') }),
    ).toHaveText([/Alex Smith/, /Jo Bloggs/, /Sam Jones/]);
    await expect(page.getByLabel('Add a row')).toHaveCount(0);
  });

  test('starts next Week with the same rows', async () => {
    await page.getByRole('link', { name: 'Next Week' }).click();
    await expect(weekHeading(addDays(thisWeek, 7))).toBeVisible();
    await expect(
      rotaGrid()
        .getByRole('row')
        .filter({ has: page.getByRole('cell') }),
    ).toHaveText([/Alex Smith/, /Jo Bloggs/, /Sam Jones/]);
    await page.getByRole('link', { name: 'Previous Week' }).click();
    await expect(weekHeading(thisWeek)).toBeVisible();
  });

  test('shows Monday to Sunday as the Rota columns', async () => {
    await expect(rotaGrid().getByRole('columnheader')).toHaveText([
      'Staff Member',
      ...[0, 1, 2, 3, 4, 5, 6].map((day) => new RegExp(`^${formatLocalDate(addDays(thisWeek, day))}`)),
    ]);
  });

  test('moves to the next Week', async () => {
    await page.getByRole('link', { name: 'Next Week' }).click();
    await expect(weekHeading(addDays(thisWeek, 7))).toBeVisible();
  });

  test('moves back to the previous Week', async () => {
    await page.getByRole('link', { name: 'Previous Week' }).click();
    await expect(weekHeading(thisWeek)).toBeVisible();
  });

  test('shows no Today link on this Week', async () => {
    await expect(page.getByRole('link', { name: 'Today' })).toHaveCount(0);
  });

  test('fits the Week links on a phone, from a Week ahead', async () => {
    await page.getByRole('link', { name: 'Next Week' }).click();
    await expect(weekHeading(addDays(thisWeek, 7))).toBeVisible();
    await page.getByRole('link', { name: 'Next Week' }).click();
    await expect(weekHeading(addDays(thisWeek, 14))).toBeVisible();
    await resizeWindow(page, { width: 390, height: 844 });
    const pageWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(pageWidth).toBeLessThanOrEqual(390);
  });

  test('returns to this Week from a Week ahead with Today', async () => {
    await resizeWindow(page, { width: 1280, height: 720 });
    await page.getByRole('link', { name: 'Today' }).click();
    await expect(weekHeading(thisWeek)).toBeVisible();
  });

  test('offers a way back to this Week from a Week address that is not a Monday', async () => {
    await page.goto(page.url().replace(thisWeek, () => addDays(thisWeek, 1)));
    await expect(page.getByRole('alert').getByRole('heading', { level: 2 })).toHaveText("We couldn't find this page");
    await page.getByRole('link', { name: 'Go to this Week' }).click();
    await expect(weekHeading(thisWeek)).toBeVisible();
  });

  test('returns to the Week you were on after a visit to Settings', async () => {
    await page.getByRole('link', { name: 'Next Week' }).click();
    await expect(weekHeading(addDays(thisWeek, 7))).toBeVisible();
    await page.getByRole('tab', { name: 'Settings' }).click();
    await expect(page.getByRole('tab', { name: 'Settings' })).toHaveAttribute('aria-selected', 'true');
    await page.getByRole('tab', { name: 'Rota' }).click();
    await expect(weekHeading(addDays(thisWeek, 7))).toBeVisible();
  });

  test('opens this Week at a Venue not viewed yet in this session', async ({ baseURL }) => {
    const otherOwner = await signUpOwner(baseURL);
    await createVenue(otherOwner, { name: 'The Swan', timeZone: 'Europe/London' });
    await page.getByRole('button', { name: 'Log out' }).click();
    await expect(page.getByRole('heading', { name: 'Log in' })).toBeVisible();
    await logIn(page, otherOwner, 'The Swan');
    await otherOwner.api.dispose();
    await page.getByRole('tab', { name: 'Rota' }).click();
    await expect(weekHeading(thisWeek)).toBeVisible();
  });

  test('opens this Week after logging in, not the Week last viewed', async () => {
    await page.getByRole('link', { name: 'Next Week' }).click();
    await expect(weekHeading(addDays(thisWeek, 7))).toBeVisible();
    await page.getByRole('button', { name: 'Log out' }).click();
    await expect(page.getByRole('heading', { name: 'Log in' })).toBeVisible();
    await logIn(page, owner, venueName);
    await expect(weekHeading(thisWeek)).toBeVisible();
  });

  test('keeps the later Week you were on when you leave through Help and Back to your Venue, and from the Rota tab', async () => {
    const laterWeek = addDays(thisWeek, 14);
    await page.goto(`/venues/${venueId}/rota/${laterWeek}`);
    await expect(weekHeading(laterWeek)).toBeVisible();
    await page.getByRole('banner').getByRole('link', { name: 'Help' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Getting started');
    await page.getByRole('link', { name: 'Back to your Venue' }).click();
    await expect(weekHeading(laterWeek)).toBeVisible();
    await page.getByRole('tab', { name: 'Settings' }).click();
    await page.getByRole('tab', { name: 'Rota' }).click();
    await expect(weekHeading(laterWeek)).toBeVisible();
  });

  test("opens a dialog fixed to Sam and Sunday from the + in Sam's Sunday, with Sam's usual Role", async () => {
    await openRota(plannedWeek);
    await addShiftButton({ staffMemberName: 'Sam Jones', day: addDays(plannedWeek, 6) }).click();
    await expect(addShiftDialog()).toContainText('Sam Jones');
    const sunday = formatLocalDate(addDays(plannedWeek, 6));
    await expect(addShiftDialog().getByRole('button', { name: sunday })).toHaveAttribute('aria-pressed', 'true');
    await expect(addShiftDialog().getByLabel('Staff Member')).toHaveCount(0);
    await expect(addShiftDialog().getByLabel('Day', { exact: true })).toHaveCount(0);
    await expect(addShiftDialog().getByLabel('Role', { exact: true }).locator('option:checked')).toHaveText(
      'Floor (usual)',
    );
  });

  test('shows the length of the Shift under End, and next day beside it once End is before Start', async () => {
    await pickTime(addShiftDialog(), 'Start', '20:00');
    await pickTime(addShiftDialog(), 'End', '23:45');
    await expect(addShiftDialog().getByText('Shift length: 3h 45m')).toBeVisible();
    await expect(addShiftDialog().getByText('next day', { exact: true })).toHaveCount(0);
    await pickTime(addShiftDialog(), 'End', '00:00');
    await expect(addShiftDialog().getByText('Shift length: 4h')).toBeVisible();
    await expect(addShiftDialog().getByText('next day', { exact: true })).toBeVisible();
    await pickTime(addShiftDialog(), 'End', '21:00');
    await expect(addShiftDialog().getByText('next day', { exact: true })).toHaveCount(0);
  });

  test('adds an Overnight Shift two Weeks ahead and shows it on the day it starts, marked (+1)', async () => {
    const sunday = addDays(plannedWeek, 6);
    await pickTime(addShiftDialog(), 'End', '02:00');
    await addShiftDialog().getByRole('button', { name: 'Add Shift' }).click();
    await expect(addShiftDialog()).toBeHidden();
    await expect(rotaCell({ staffMemberName: 'Sam Jones', day: sunday })).toHaveText('20:00–02:00 (+1)');
  });

  test("returns focus to the + in Sam's Sunday", async () => {
    await expect(addShiftButton({ staffMemberName: 'Sam Jones', day: addDays(plannedWeek, 6) })).toBeFocused();
  });

  test('keeps the Shift after a reload', async () => {
    await page.reload();
    await expect(rotaCell({ staffMemberName: 'Sam Jones', day: addDays(plannedWeek, 6) })).toHaveText(
      '20:00–02:00 (+1)',
    );
  });

  test("adds a split shift through the + under Sam's Sunday Shift", async () => {
    const sunday = addDays(plannedWeek, 6);
    await addShiftButton({ staffMemberName: 'Sam Jones', day: sunday }).click();
    await pickTime(addShiftDialog(), 'Start', '11:00');
    await pickTime(addShiftDialog(), 'End', '15:00');
    await addShiftDialog().getByRole('button', { name: 'Add Shift' }).click();
    await expect(addShiftDialog()).toBeHidden();
    await expect(rotaCell({ staffMemberName: 'Sam Jones', day: sunday })).toHaveText(
      `11:00–15:0020:00–02:00 (+1)Only 5h rest since ${formatLocalDate(sunday)}, 11:00–15:00Rest`,
    );
  });

  test('rejects a 17-hour Shift with the error under the end time', async () => {
    await addShiftButton({ staffMemberName: 'Alex Smith', day: plannedWeek }).click();
    await pickTime(addShiftDialog(), 'Start', '06:00');
    await pickTime(addShiftDialog(), 'End', '23:00');
    await addShiftDialog().getByRole('button', { name: 'Add Shift' }).click();
    await expect(addShiftDialog().getByLabel('End hour')).toHaveAccessibleDescription(
      'Shifts can be at most 16 hours.',
    );
    await addShiftDialog().getByRole('button', { name: 'Cancel' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Discard changes' }).click();
    await expect(rotaCell({ staffMemberName: 'Alex Smith', day: plannedWeek })).toHaveText('');
  });

  test("adds Sam's Monday Shift next Week with the keyboard alone, from Tab to the + to Add Shift", async () => {
    await page.getByRole('link', { name: 'Next Week' }).click();
    await expect(weekHeading(nextWeek)).toBeVisible();
    await page.getByRole('button', { name: 'Remove Sam Jones from the Rota' }).focus();
    await page.keyboard.press('Tab');
    await expect(addShiftButton({ staffMemberName: 'Sam Jones', day: nextWeek })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(addShiftDialog()).toBeVisible();
    await pickTime(addShiftDialog(), 'Start', '09:00');
    await pickTime(addShiftDialog(), 'End', '17:00');
    await addShiftDialog().getByRole('button', { name: 'Add Shift' }).press('Enter');
    await expect(addShiftDialog()).toBeHidden();
    await expect(rotaCell({ staffMemberName: 'Sam Jones', day: nextWeek }, nextWeek)).toHaveText(
      `09:00–17:00Only 7h rest since ${formatLocalDate(addDays(plannedWeek, 6))}, 20:00–02:00 (+1)Rest`,
    );
    await expect(addShiftButton({ staffMemberName: 'Sam Jones', day: nextWeek })).toBeFocused();
  });

  test('blocks a time inside a Shift the Staff Member already has, and says so', async () => {
    await addShiftButton({ staffMemberName: 'Sam Jones', day: nextWeek }).click();
    const hours = addShiftDialog().getByLabel('Start hour');
    await expect(hours.locator('option[value="09"]')).toBeDisabled();
    await expect(hours.locator('option[value="09"]')).toHaveText('09 · working');
    await expect(hours.locator('option[value="17"]')).toBeEnabled();
    await expect(addShiftDialog().getByText('Already working 09:00 to 17:00')).toBeVisible();
  });

  test("blocks the early hours of Monday that last Week's Overnight Shift runs into", async () => {
    const hours = addShiftDialog().getByLabel('Start hour');
    await expect(hours.locator('option[value="01"]')).toBeDisabled();
    await expect(hours.locator('option[value="02"]')).toBeEnabled();
    await addShiftDialog().getByRole('button', { name: 'Cancel' }).click();
  });

  test('adds the same times for Alex on Monday', async () => {
    await addShiftButton({ staffMemberName: 'Alex Smith', day: nextWeek }).click();
    await pickTime(addShiftDialog(), 'Start', '09:00');
    await pickTime(addShiftDialog(), 'End', '17:00');
    await addShiftDialog().getByRole('button', { name: 'Add Shift' }).click();
    await expect(rotaCell({ staffMemberName: 'Alex Smith', day: nextWeek }, nextWeek)).toHaveText('09:00–17:00');
  });

  test("opens a Shift's details from the grid", async () => {
    await editShiftButton({ staffMemberName: 'Sam Jones', day: nextWeek }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByLabel('Staff Member').locator('option:checked')).toHaveText('Sam Jones');
    await expect(dialog.getByLabel('Day')).toHaveValue(nextWeek);
    await expectTime(dialog, 'Start', '09:00');
    await expectTime(dialog, 'End', '17:00');
  });

  test('keeps the times and marks the time when the new Staff Member is already working that time', async () => {
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Staff Member').selectOption({ label: 'Alex Smith' });
    await expectTime(dialog, 'Start', '09:00');
    await expectTime(dialog, 'End', '17:00');
    await expect(dialog.getByText('Already working 09:00 to 17:00')).toBeVisible();
  });

  test('keeps the times when the Day changes, and refuses to save over a Shift on that day', async () => {
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Day').selectOption({ label: formatLocalDate(addDays(nextWeek, 1)) });
    await expect(dialog.getByText('Already working 09:00 to 17:00')).toHaveCount(0);
    await dialog.getByLabel('Day').selectOption({ label: formatLocalDate(nextWeek) });
    await expectTime(dialog, 'Start', '09:00');
    await expectTime(dialog, 'End', '17:00');
    await expect(dialog.getByText('Already working 09:00 to 17:00')).toBeVisible();
    await dialog.getByRole('button', { name: 'Save changes' }).click();
    await expect(dialog.getByText('This Staff Member already has a Shift at that time.')).toBeVisible();
  });

  test('moves the Shift to another Staff Member and another day', async () => {
    const tuesday = addDays(nextWeek, 1);
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Day').selectOption({ label: formatLocalDate(tuesday) });
    await dialog.getByRole('button', { name: 'Save changes' }).click();
    await expect(dialog).toBeHidden();
    await expect(rotaCell({ staffMemberName: 'Alex Smith', day: tuesday }, nextWeek)).toHaveText('09:00–17:00');
    await expect(rotaCell({ staffMemberName: 'Sam Jones', day: nextWeek }, nextWeek)).toHaveText('');
  });

  test('keeps the moved Shift after a reload', async () => {
    const tuesday = addDays(nextWeek, 1);
    await page.reload();
    await expect(rotaCell({ staffMemberName: 'Alex Smith', day: tuesday }, nextWeek)).toHaveText('09:00–17:00');
    await expect(rotaCell({ staffMemberName: 'Sam Jones', day: nextWeek }, nextWeek)).toHaveText('');
  });

  test('asks for confirmation before deleting a Shift', async () => {
    const tuesday = addDays(plannedWeek, 8);
    await editShiftButton({ staffMemberName: 'Alex Smith', day: tuesday }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Delete Shift' }).click();
    await expect(page.getByRole('alertdialog')).toContainText(
      `Alex Smith, ${formatLocalDate(tuesday)}, 09:00–17:00. This can't be undone.`,
    );
  });

  test('keeps the question open with the failure inside it when deleting is refused', async () => {
    await page.route('**/shifts/*', (route) =>
      route.request().method() === 'DELETE'
        ? route.fulfill({ status: 404, json: { code: 'not_found' } })
        : route.continue(),
    );
    const question = page.getByRole('alertdialog');
    await question.getByRole('button', { name: 'Delete' }).click();
    await expect(question.getByRole('alert')).toBeVisible();
    await expect(question.getByRole('button', { name: 'Delete' })).toBeEnabled();
    await page.unroute('**/shifts/*');
  });

  test('deletes the Shift and takes it off the grid', async () => {
    await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click();
    await expect(page.getByRole('alertdialog')).toBeHidden();
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(rotaCell({ staffMemberName: 'Alex Smith', day: addDays(nextWeek, 1) }, nextWeek)).toHaveText('');
  });

  test('keeps the Shift deleted after a reload', async () => {
    await page.reload();
    await expect(rotaCell({ staffMemberName: 'Alex Smith', day: nextWeek }, nextWeek)).toHaveText('09:00–17:00');
    await expect(rotaCell({ staffMemberName: 'Alex Smith', day: addDays(nextWeek, 1) }, nextWeek)).toHaveText('');
  });

  test('adds a Shift with a Role and notes and shows them on the grid', async () => {
    const thursday = addDays(nextWeek, 3);
    await openRota(nextWeek);
    await addShiftButton({ staffMemberName: 'Sam Jones', day: thursday }).click();
    const role = addShiftDialog().getByLabel('Role', { exact: true });
    await expect(role.getByRole('option')).toHaveText(['Floor (usual)', 'Bar', 'Kitchen', 'New Role…']);
    await pickTime(addShiftDialog(), 'Start', '18:00');
    await pickTime(addShiftDialog(), 'End', '23:00');
    await role.selectOption({ label: 'Bar' });
    await addShiftDialog().getByLabel('Notes (optional)').fill('Cash up at close');
    await addShiftDialog().getByRole('button', { name: 'Add Shift' }).click();
    await expect(rotaCell({ staffMemberName: 'Sam Jones', day: thursday }, nextWeek)).toHaveText(
      '18:00–23:00BarCash up at close',
    );
    await expect(rotaGrid().getByRole('row', { name: 'Sam Jones' }).getByRole('cell').first()).toHaveText(
      'Sam JonesFloor5hRemove',
    );
  });

  test('edits the Role and notes and shows the change on the grid', async ({ browserName }, testInfo) => {
    const thursday = addDays(nextWeek, 3);
    await editShiftButton({ staffMemberName: 'Sam Jones', day: thursday }, '18:00–23:00').click();
    const dialog = page.getByRole('dialog', { name: 'Edit Shift' });
    await expect(dialog.getByLabel('Role', { exact: true }).locator('option:checked')).toHaveText('Bar');
    await screenshotCloseUp(dialog, { name: 'edit-shift', browserName, testInfo });
    await dialog.getByLabel('Role', { exact: true }).selectOption({ label: 'Kitchen' });
    await dialog.getByLabel('Notes (optional)').fill('Open up at 17:45');
    await dialog.getByRole('button', { name: 'Save changes' }).click();
    await expect(dialog).toBeHidden();
    await expect(rotaCell({ staffMemberName: 'Sam Jones', day: thursday }, nextWeek)).toHaveText(
      '18:00–23:00KitchenOpen up at 17:45',
    );
  });

  test("tells the Owner what changed when someone else saved the Shift first, and that their change wasn't saved", async () => {
    const friday = addDays(nextWeek, 4);
    const sam = await staffMemberNamed(owner, { venueId, name: 'Sam Jones' });
    fridayShift = await addShift(
      owner,
      { id: venueId, timeZone: 'Europe/London' },
      { staffMemberId: sam.id, date: friday, startTime: '12:00', endTime: '16:00' },
    );
    await page.reload();
    await editShiftButton({ staffMemberName: 'Sam Jones', day: friday }, '12:00–16:00').click();
    const dialog = page.getByRole('dialog', { name: 'Edit Shift' });
    await dialog.getByLabel('Notes (optional)').fill('Mine');
    fridayShift = await changeShift(owner, {
      venueId,
      shift: fridayShift,
      changes: { endsAt: anHourLater(fridayShift.endsAt), notes: 'Theirs' },
    });
    await dialog.getByRole('button', { name: 'Save changes' }).click();
    const changed = page.getByRole('alertdialog', { name: 'Someone else changed this Shift' });
    await expect(changed).toContainText(
      `When: ${formatLocalDate(friday)}, 12:00–17:00 (was ${formatLocalDate(friday)}, 12:00–16:00)`,
    );
    await expect(changed).toContainText('Notes: Theirs (was no notes)');
    await expect(changed).toContainText("Your change wasn't saved.");
    await expect(changed.getByRole('button')).toHaveText(['OK']);
  });

  test("closes both dialogs and shows the other person's version when the Owner chooses OK", async () => {
    const friday = addDays(nextWeek, 4);
    await page.getByRole('alertdialog').getByRole('button', { name: 'OK' }).click();
    await expect(page.getByRole('alertdialog')).toBeHidden();
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(rotaCell({ staffMemberName: 'Sam Jones', day: friday }, nextWeek)).toHaveText('12:00–17:00Theirs');
  });

  test('saves the change when the Owner opens the Shift again and redoes it', async () => {
    const friday = addDays(nextWeek, 4);
    await editShiftButton({ staffMemberName: 'Sam Jones', day: friday }, '12:00–17:00').click();
    const dialog = page.getByRole('dialog', { name: 'Edit Shift' });
    await dialog.getByLabel('Notes (optional)').fill('Mine again');
    await dialog.getByRole('button', { name: 'Save changes' }).click();
    await expect(dialog).toBeHidden();
    await expect(rotaCell({ staffMemberName: 'Sam Jones', day: friday }, nextWeek)).toHaveText('12:00–17:00Mine again');
  });

  test("tells the Owner the Shift wasn't deleted when someone else changed it, and closes both dialogs on OK", async () => {
    const friday = addDays(nextWeek, 4);
    await editShiftButton({ staffMemberName: 'Sam Jones', day: friday }, '12:00–17:00').click();
    await page.getByRole('dialog', { name: 'Edit Shift' }).getByRole('button', { name: 'Delete Shift' }).click();
    fridayShift = await changeShift(owner, { venueId, shift: fridayShift, changes: { notes: 'Changed again' } });
    await page.getByRole('alertdialog').getByRole('button', { name: 'Delete', exact: true }).click();
    const changed = page.getByRole('alertdialog', { name: 'Someone else changed this Shift' });
    await expect(changed).toContainText('Notes: Changed again (was Mine again)');
    await expect(changed).toContainText("The Shift wasn't deleted.");
    await expect(changed.getByRole('button')).toHaveText(['OK']);
    await changed.getByRole('button', { name: 'OK' }).click();
    await expect(page.getByRole('alertdialog')).toBeHidden();
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(rotaCell({ staffMemberName: 'Sam Jones', day: friday }, nextWeek)).toHaveText(
      '12:00–17:00Changed again',
    );
    await expect(editShiftButton({ staffMemberName: 'Sam Jones', day: friday }, '12:00–17:00')).toBeFocused();
  });

  test('deletes the Shift when the Owner opens it again and deletes it', async () => {
    const friday = addDays(nextWeek, 4);
    await editShiftButton({ staffMemberName: 'Sam Jones', day: friday }, '12:00–17:00').click();
    await page.getByRole('dialog', { name: 'Edit Shift' }).getByRole('button', { name: 'Delete Shift' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Delete', exact: true }).click();
    await expect(page.getByRole('alertdialog')).toBeHidden();
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(rotaCell({ staffMemberName: 'Sam Jones', day: friday }, nextWeek)).toHaveText('');
  });

  test('says so when the Shift was already deleted, closes the dialog and clears the grid', async () => {
    const saturday = addDays(nextWeek, 5);
    const sam = await staffMemberNamed(owner, { venueId, name: 'Sam Jones' });
    const shift = await addShift(
      owner,
      { id: venueId, timeZone: 'Europe/London' },
      { staffMemberId: sam.id, date: saturday, startTime: '12:00', endTime: '16:00' },
    );
    await page.reload();
    await editShiftButton({ staffMemberName: 'Sam Jones', day: saturday }, '12:00–16:00').click();
    await deleteShift(owner, { venueId, shift });
    await page.getByRole('dialog', { name: 'Edit Shift' }).getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByText('This Shift has already been deleted. It is gone from the Rota.')).toBeVisible();
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(rotaCell({ staffMemberName: 'Sam Jones', day: saturday }, nextWeek)).toHaveText('');
  });

  test('treats Escape on the changed dialog like OK', async () => {
    const saturday = addDays(nextWeek, 5);
    const sam = await staffMemberNamed(owner, { venueId, name: 'Sam Jones' });
    saturdayShift = await addShift(
      owner,
      { id: venueId, timeZone: 'Europe/London' },
      { staffMemberId: sam.id, date: saturday, startTime: '12:00', endTime: '16:00' },
    );
    await page.reload();
    await editShiftButton({ staffMemberName: 'Sam Jones', day: saturday }, '12:00–16:00').click();
    const dialog = page.getByRole('dialog', { name: 'Edit Shift' });
    await dialog.getByLabel('Notes (optional)').fill('Mine');
    await changeShift(owner, { venueId, shift: saturdayShift, changes: { notes: 'Theirs' } });
    await dialog.getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByRole('alertdialog', { name: 'Someone else changed this Shift' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('alertdialog')).toBeHidden();
    await expect(dialog).toBeHidden();
    await expect(rotaCell({ staffMemberName: 'Sam Jones', day: saturday }, nextWeek)).toHaveText('12:00–16:00Theirs');
  });

  async function openSundayShift() {
    const sunday = addDays(nextWeek, 6);
    const sam = await staffMemberNamed(owner, { venueId, name: 'Sam Jones' });
    const shift = await addShift(
      owner,
      { id: venueId, timeZone: 'Europe/London' },
      { staffMemberId: sam.id, date: sunday, startTime: '12:00', endTime: '16:00' },
    );
    await page.reload();
    await editShiftButton({ staffMemberName: 'Sam Jones', day: sunday }, '12:00–16:00').click();
    return { sunday, shift, dialog: page.getByRole('dialog', { name: 'Edit Shift' }) };
  }

  test('keeps Edit Shift open until the refusal comes back, then says someone else changed the Shift', async () => {
    const { sunday, shift, dialog } = await openSundayShift();
    await dialog.getByLabel('Notes (optional)').fill('Mine');
    await changeShift(owner, { venueId, shift, changes: { notes: 'Theirs' } });
    const slowSave = holdWhenArmed((method, pathname) => method === 'PATCH' && pathname.includes('/shifts/'));
    await page.route(() => true, slowSave.route);
    slowSave.arm();
    await dialog.getByRole('button', { name: 'Save changes' }).click();
    await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeDisabled();
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveAttribute('data-state', 'open');
    slowSave.release();
    const changed = page.getByRole('alertdialog');
    await expect(changed).toContainText(
      "They saved it while you had it open. This is what is different now. Your change wasn't saved.",
    );
    await changed.getByRole('button', { name: 'OK' }).click();
    await expect(dialog).toBeHidden();
    await expect(rotaCell({ staffMemberName: 'Sam Jones', day: sunday }, nextWeek)).toHaveText('12:00–16:00Theirs');
    await page.unrouteAll({ behavior: 'ignoreErrors' });
    await deleteShift(owner, { venueId, shift });
  });

  test('keeps Save changes off while the Owner waits to hear what the other person changed', async () => {
    const { shift, dialog } = await openSundayShift();
    await dialog.getByLabel('Notes (optional)').fill('Mine');
    await changeShift(owner, { venueId, shift, changes: { notes: 'Theirs' } });
    const slowLookup = holdWhenArmed(isRotaLookup);
    await page.route(() => true, slowLookup.route);
    slowLookup.arm();
    const refused = page.waitForResponse(
      (response) => response.request().method() === 'PATCH' && response.status() === 409,
    );
    await dialog.getByRole('button', { name: 'Save changes' }).click();
    await refused;
    await expect(dialog.getByRole('button', { name: 'Save changes' })).toBeDisabled();
    slowLookup.release();
    await expect(page.getByRole('alertdialog', { name: 'Someone else changed this Shift' })).toBeVisible();
    await page.unrouteAll({ behavior: 'ignoreErrors' });
    await page.getByRole('alertdialog').getByRole('button', { name: 'OK' }).click();
    await deleteShift(owner, { venueId, shift });
  });

  test('keeps Delete off and the confirmation open while the Owner waits to hear what the other person changed', async () => {
    const { shift, dialog } = await openSundayShift();
    await dialog.getByRole('button', { name: 'Delete Shift' }).click();
    await changeShift(owner, { venueId, shift, changes: { notes: 'Theirs' } });
    const slowLookup = holdWhenArmed(isRotaLookup);
    await page.route(() => true, slowLookup.route);
    slowLookup.arm();
    const refused = page.waitForResponse(
      (response) => response.request().method() === 'DELETE' && response.status() === 409,
    );
    const confirm = page.getByRole('alertdialog').getByRole('button', { name: 'Delete', exact: true });
    await confirm.click();
    await refused;
    await expect(confirm).toBeDisabled();
    slowLookup.release();
    await expect(page.getByRole('alertdialog', { name: 'Someone else changed this Shift' })).toBeVisible();
    await page.unrouteAll({ behavior: 'ignoreErrors' });
    await page.getByRole('alertdialog').getByRole('button', { name: 'OK' }).click();
    await deleteShift(owner, { venueId, shift });
  });

  test('still says someone else changed the Shift, and refreshes the Rota, when looking up the new version fails', async () => {
    const { sunday, shift, dialog } = await openSundayShift();
    await dialog.getByLabel('Notes (optional)').fill('Mine');
    await changeShift(owner, { venueId, shift, changes: { notes: 'Theirs' } });
    let isLookupLost = true;
    await page.route(
      (url) => /\/rotas\/[\d-]+$/.test(url.pathname),
      (route) => {
        if (isLookupLost && route.request().method() === 'GET') {
          isLookupLost = false;
          return route.abort();
        }
        return route.continue();
      },
    );
    await dialog.getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByText('Someone else changed this Shift while you had it open.')).toBeVisible();
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Discard changes' }).click();
    await expect(rotaCell({ staffMemberName: 'Sam Jones', day: sunday }, nextWeek)).toHaveText('12:00–16:00Theirs');
    await page.unrouteAll({ behavior: 'ignoreErrors' });
    await deleteShift(owner, { venueId, shift });
  });

  test('closes Edit Shift as saved when a retry finds the first save already went through', async () => {
    const { sunday, shift, dialog } = await openSundayShift();
    await dialog.getByLabel('Notes (optional)').fill('Mine');
    let isResponseLost = true;
    await page.route(
      (url) => url.pathname.includes('/shifts/'),
      async (route) => {
        if (isResponseLost && route.request().method() === 'PATCH') {
          isResponseLost = false;
          await route.fetch();
          await route.abort();
          return;
        }
        await route.continue();
      },
    );
    const save = dialog.getByRole('button', { name: 'Save changes' });
    await save.click();
    await expect.poll(() => isResponseLost).toBe(false);
    await expect(save).toBeEnabled();
    await save.click();
    await expect(dialog).toBeHidden();
    await expect(page.getByRole('alertdialog')).toBeHidden();
    await expect(rotaCell({ staffMemberName: 'Sam Jones', day: sunday }, nextWeek)).toHaveText('12:00–16:00Mine');
    await page.unrouteAll({ behavior: 'ignoreErrors' });
    await deleteShift(owner, { venueId, shift });
  });

  test('does not say the Shift was deleted when the save was refused because the chosen Role was archived', async () => {
    const saturday = addDays(nextWeek, 5);
    const sam = await staffMemberNamed(owner, { venueId, name: 'Sam Jones' });
    const temporary = await addRole(owner, { venueId, name: 'Temporary' });
    const roleIds = [floorRoleId, barRoleId, kitchenRoleId];
    await setStaffMemberRoles(owner, {
      venueId,
      staffMemberId: sam.id,
      roles: { roleIds: [...roleIds, temporary.id], usualRoleId: floorRoleId },
    });
    await page.reload();
    await editShiftButton({ staffMemberName: 'Sam Jones', day: saturday }, '12:00–16:00').click();
    const dialog = page.getByRole('dialog', { name: 'Edit Shift' });
    await dialog.getByLabel('Role', { exact: true }).selectOption({ label: 'Temporary' });
    await archiveRole(owner, { venueId, roleId: temporary.id });
    await dialog.getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByText("We couldn't find what you were looking for.")).toBeVisible();
    await expect(page.getByText('This Shift has already been deleted')).toHaveCount(0);
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Discard changes' }).click();
    await setStaffMemberRoles(owner, {
      venueId,
      staffMemberId: sam.id,
      roles: { roleIds, usualRoleId: floorRoleId },
    });
    await deleteShift(owner, { venueId, shift: saturdayShift });
  });

  test('leaves focus alone when a refused Copy Last Week never had it, or its Week was left', async () => {
    const weekAfter = addDays(nextWeek, 7);
    await openRota(weekAfter);
    const copy = page.getByRole('button', { name: 'Copy Last Week' });
    const refusals = page.locator('[data-sonner-toast]').filter({ hasText: 'This Week already has Shifts' });
    let release: (() => void) | undefined;
    await page.route(/\/copy-last-week$/, async (route) => {
      await new Promise<void>((resolve) => (release = resolve));
      await route.fulfill({ status: 409, json: { code: 'rota_has_shifts' } });
    });

    await blurWhatHasFocus();
    await copy.dispatchEvent('click');
    await expect(copy).toBeDisabled();
    release?.();
    await expect(refusals).toHaveCount(1);
    await expect(page.locator('body')).toBeFocused();

    await copy.press('Enter');
    await expect(copy).toBeDisabled();
    await openRota(nextWeek);
    await blurWhatHasFocus();
    release?.();
    await expect(refusals).toHaveCount(2);
    await expect(page.locator('body')).toBeFocused();
    await page.unroute(/\/copy-last-week$/);
  });

  test('fills the empty Week after next with Copy Last Week, keeping times, Role and notes', async () => {
    const weekAfter = addDays(nextWeek, 7);
    await openRota(weekAfter);
    await expect(page.getByRole('button', { name: 'Publish' })).toBeDisabled();
    await expect(page.getByRole('button', { name: 'Publish' })).toHaveAccessibleDescription(
      'Add a Shift before you Publish.',
    );
    await page.getByRole('button', { name: 'Copy Last Week' }).click();
    await expect(page.getByRole('button', { name: 'Publish' })).toBeEnabled();
    await expect(rotaCell({ staffMemberName: 'Alex Smith', day: weekAfter }, weekAfter)).toHaveText('09:00–17:00');
    await expect(rotaCell({ staffMemberName: 'Sam Jones', day: addDays(weekAfter, 3) }, weekAfter)).toHaveText(
      '18:00–23:00KitchenOpen up at 17:45',
    );
    await expect(page.getByRole('tabpanel').getByText('Draft', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Copy Last Week' })).toHaveCount(0);
    await expect(page.getByRole('heading', { level: 2, name: /^Week of/ })).toBeFocused();
  });

  test('keeps the copied Shifts after a reload', async () => {
    const weekAfter = addDays(nextWeek, 7);
    await page.reload();
    await expect(rotaCell({ staffMemberName: 'Alex Smith', day: weekAfter }, weekAfter)).toHaveText('09:00–17:00');
    await expect(rotaCell({ staffMemberName: 'Sam Jones', day: addDays(weekAfter, 3) }, weekAfter)).toHaveText(
      '18:00–23:00KitchenOpen up at 17:45',
    );
  });

  test('adds another Shift from Edit Shift on the Rota grid, with its buttons on one row', async ({
    browserName,
  }, testInfo) => {
    const weekAfter = addDays(nextWeek, 7);
    const cell = rotaCell({ staffMemberName: 'Alex Smith', day: weekAfter }, weekAfter);
    const shiftButton = editShiftButton({ staffMemberName: 'Alex Smith', day: weekAfter });
    const edit = page.getByRole('dialog', { name: 'Edit Shift' });
    const splitShiftButton = edit.getByRole('button', { name: 'Add another Shift' });

    await shiftButton.click();
    await waitForAnimations(edit);
    const buttonMiddles = await Promise.all(
      ['Add another Shift', 'Delete Shift', 'Cancel', 'Save changes'].map(async (name) => {
        const box = await edit.getByRole('button', { name }).boundingBox();
        return box && box.y + box.height / 2;
      }),
    );
    expect(new Set(buttonMiddles).size).toBe(1);
    await screenshotCloseUp(edit, { name: 'edit-shift', browserName, testInfo });
    await splitShiftButton.click();
    await expect(addShiftDialog()).toContainText('Alex Smith');
    const day = formatLocalDate(weekAfter);
    await expect(addShiftDialog().getByRole('button', { name: day })).toHaveAttribute('aria-pressed', 'true');
    await page.keyboard.press('Escape');
    await expect(addShiftDialog()).toBeHidden();
    await expect(shiftButton).toBeFocused();

    await shiftButton.click();
    await pickTime(edit, 'End', '13:00');
    await splitShiftButton.click();
    await pickTime(addShiftDialog(), 'Start', '18:00');
    await pickTime(addShiftDialog(), 'End', '22:00');
    await addShiftDialog().getByRole('button', { name: 'Add Shift' }).click();
    await expect(addShiftDialog()).toBeHidden();
    await expect(cell).toContainText('09:00–13:00');
    await expect(cell).toContainText('18:00–22:00');
    await expect(editShiftButton({ staffMemberName: 'Alex Smith', day: weekAfter }, '09:00–13:00')).toBeFocused();
  });

  test('shows a Not seen Shift that has already started as No reply', async () => {
    const lastWeek = addDays(thisWeek, -7);
    await openRota(lastWeek);
    await addShiftButton({ staffMemberName: 'Sam Jones', day: lastWeek }).click();
    await pickTime(addShiftDialog(), 'Start', '09:00');
    await pickTime(addShiftDialog(), 'End', '17:00');
    await addShiftDialog().getByRole('button', { name: 'Add Shift' }).click();
    await expect(rotaCell({ staffMemberName: 'Sam Jones', day: lastWeek }, lastWeek)).toHaveText('09:00–17:00');
    await page.getByRole('button', { name: 'Publish' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Publish' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Done' }).click();
    await expect(rotaCell({ staffMemberName: 'Sam Jones', day: lastWeek }, lastWeek)).toHaveText('09:00–17:00No reply');
  });

  test("shows a row added to this Week on a later Week that was already open and isn't saved", async () => {
    await addStaffMember(owner, venueId, { name: 'Kim Lee', roleId: kitchenRoleId, email: 'kim@example.com' });
    await page.reload();
    await openRota(thisWeek);
    await openRota(addDays(thisWeek, 7));
    await expect(rotaGrid().getByRole('row', { name: 'Kim Lee' })).toHaveCount(0);
    await openRota(thisWeek);
    await page.getByLabel('Add a row').selectOption({ label: 'Kim Lee' });
    await page.getByRole('button', { name: 'Add row' }).click();
    await expect(rotaGrid().getByRole('row', { name: 'Kim Lee' })).toBeVisible();
    await openRota(addDays(thisWeek, 7));
    await expect(rotaGrid().getByRole('row', { name: 'Kim Lee' })).toBeVisible();
  });

  test('lists someone removed from a Week again after Copy Last Week, under Not working', async ({
    browserName,
  }, testInfo) => {
    const removedFrom = addDays(thisWeek, 35);
    const copiedInto = addDays(removedFrom, 7);
    const alex = await staffMemberNamed(owner, { venueId, name: 'Alex Smith' });
    await addShift(
      owner,
      { id: venueId, timeZone: 'Europe/London' },
      { staffMemberId: alex.id, date: removedFrom, startTime: '09:00', endTime: '17:00' },
    );
    await page.goto(`/venues/${venueId}/rota/${removedFrom}`);
    await page.getByRole('button', { name: 'Remove Jo Bloggs from the Rota' }).click();
    await expect(rotaGrid().getByRole('row', { name: 'Jo Bloggs' })).toHaveCount(0);
    await openRota(copiedInto);
    await expect(rotaGrid().getByRole('row', { name: 'Jo Bloggs' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Copy Last Week' }).click();
    await expect(rotaGrid().getByRole('row', { name: 'Jo Bloggs' })).toBeVisible();
    await page
      .getByRole('columnheader')
      .filter({ hasText: formatLocalDate(copiedInto) })
      .getByRole('button')
      .click();
    const notWorking = page.getByRole('list', { name: 'Not working', exact: true });
    await expect(notWorking).toContainText('Jo Bloggs');
    await screenshotCloseUp(page.getByRole('dialog'), { name: 'not-working', browserName, testInfo });
  });
});
