import { addDays, formatLocalDate } from '@rota-ready/shared';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { openJourneyPage, screenshotCloseUp, screenshotStep, pickTime } from './journey-page';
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

type ShiftTimes = { startTime: string; endTime: string; warning?: string };

type SamsShiftArguments = {
  offset: number;
  startTime: string;
  endTime: string;
  roleId?: string;
};

function announcedIn(dialog: Locator, warning: string) {
  return dialog.locator('ul[aria-live="polite"]').getByRole('listitem').filter({ hasText: warning });
}

test.describe.serial('Rest warnings on the Rota', () => {
  let page: Page;
  let owner: Owner;
  let venueId: string;
  let plannedWeek: string;

  function rotaGrid() {
    return page.getByRole('table');
  }

  function samsRow() {
    return rotaGrid().getByRole('row').filter({ hasText: 'Sam Jones' });
  }

  function samsShift(offset: number, times: string) {
    return samsRow().getByRole('button', {
      name: `Edit Sam Jones's Shift on ${formatLocalDate(day(offset))}, ${times}`,
    });
  }

  function restBadges() {
    return samsRow().getByText('Rest', { exact: true });
  }

  function weeklyRestBadge() {
    return samsRow().getByRole('cell').first().getByText('Rest', { exact: true });
  }

  function warningsStatus() {
    return page.getByRole('status').filter({ hasText: /\d+ warnings?\./ });
  }

  function restSummary() {
    return page.getByText(/^\d+ rest warnings?\. Staff need/);
  }

  function restWarningsList() {
    return page.getByRole('list', { name: 'Rest warnings' });
  }

  function restWarningLine(text: string) {
    return restWarningsList().getByRole('button', { name: text, exact: true });
  }

  function departmentTab(name: string) {
    return page.getByRole('tablist', { name: 'Departments' }).getByRole('tab', { name: new RegExp(`^${name}`) });
  }

  function day(offset: number) {
    return addDays(plannedWeek, offset);
  }

  async function addSamsShift(offset: number, { startTime, endTime, warning }: ShiftTimes) {
    await page.getByRole('button', { name: `Add Shift for Sam Jones, ${formatLocalDate(day(offset))}` }).click();
    const dialog = page.getByRole('dialog', { name: 'Add a Shift' });
    await pickTime(dialog, 'Start', startTime);
    await pickTime(dialog, 'End', endTime);
    if (warning) {
      await expect(announcedIn(dialog, warning)).toBeVisible();
    }
    await dialog.getByRole('button', { name: 'Add Shift' }).click();
    await expect(dialog).toHaveCount(0);
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone });
    venueId = venue.id;
    const chef = await addRole(owner, { venueId, name: 'Chef' });
    await addDepartment(owner, venueId, { name: 'Bar', currentDepartmentName: 'Kitchen' });
    const bartender = await addRoleToDepartment(owner, { venueId, name: 'Bartender', departmentName: 'Bar' });
    const sam = await addStaffMember(owner, venueId, { name: 'Sam Jones', roleId: chef.id, email: 'sam@example.com' });
    await addStaffMember(owner, venueId, { name: 'Jo Bloggs', roleId: chef.id, email: 'jo@example.com' });
    await setStaffMemberRoles(owner, {
      venueId,
      staffMemberId: sam.id,
      roles: { roleIds: [chef.id, bartender.id], usualRoleId: chef.id },
    });
    page = await openJourneyPage(browser);
    await logIn(page, owner, venueName);
    plannedWeek = addDays(await thisWeekShownTo(page, venueId), 14);
    const samsShift = ({ offset, startTime, endTime, roleId = chef.id }: SamsShiftArguments) =>
      addShift(owner, venue, { staffMemberId: sam.id, date: day(offset), startTime, endTime, roleId });
    await samsShift({ offset: 0, startTime: '15:00', endTime: '23:00' });
    await samsShift({ offset: 2, startTime: '18:00', endTime: '02:00', roleId: bartender.id });
    await samsShift({ offset: 4, startTime: '09:00', endTime: '17:00' });
    await samsShift({ offset: 5, startTime: '09:00', endTime: '17:00' });
    await samsShift({ offset: 6, startTime: '09:00', endTime: '17:00' });
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo });
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test('shows no rest warnings while Sam has enough rest', async () => {
    await page.goto(`/venues/${venueId}/rota/${plannedWeek}`);
    await expect(samsRow()).toContainText('15:00–23:00');
    await expect(restBadges()).toHaveCount(0);
    await expect(warningsStatus()).toHaveCount(0);
    await page.locator('[role="status"]').evaluateAll((statuses) => {
      for (const status of statuses) {
        status.dataset.mountedBeforeWarning = 'true';
      }
    });
  });

  test("marks Sam's Tuesday Shift, added 10 hours after Monday's, with a Rest badge described by the warning", async ({
    browserName,
  }, testInfo) => {
    await addSamsShift(1, { startTime: '09:00', endTime: '17:00' });
    await expect(samsShift(1, '09:00–17:00')).toHaveAccessibleDescription(
      `Only 10h rest since ${formatLocalDate(day(0))}, 15:00–23:00`,
    );
    await expect(restBadges()).toHaveCount(1);
    await expect(restSummary()).toHaveText(/^1 rest warning\. Staff need 11 hours off between working days/);
    await expect(warningsStatus()).toHaveText('1 warning. You can still save and Publish.');
    await expect(warningsStatus()).toHaveAttribute('data-mounted-before-warning', 'true');
    await screenshotCloseUp(samsRow(), { name: 'tuesday-warning', browserName, testInfo });
  });

  test("puts the Rest badge under Sam's Tuesday Shift, so the day doesn't widen", async () => {
    const shiftCell = samsShift(1, '09:00–17:00');
    const badge = samsRow().getByRole('cell').nth(2).getByText('Rest', { exact: true });
    const [shiftBox, badgeBox] = await Promise.all([shiftCell.boundingBox(), badge.boundingBox()]);
    expect(badgeBox?.y ?? 0).toBeGreaterThanOrEqual((shiftBox?.y ?? 0) + (shiftBox?.height ?? 0));
  });

  test('lists the warning under the summary, naming Sam and both Shifts, without announcing the list', async () => {
    const secondDayDate = day(1);
    const firstDayDate = day(0);
    await expect(
      restWarningLine(
        `Sam Jones: only 10h between ${formatLocalDate(firstDayDate)}, 15:00–23:00 and ${formatLocalDate(secondDayDate)}, 09:00–17:00`,
      ),
    ).toBeVisible();
    await expect(restSummary()).not.toContainText('Sam Jones');
  });

  test("moves focus to Sam's Tuesday Shift from its line in the summary", async () => {
    await restWarningLine(
      `Sam Jones: only 10h between ${formatLocalDate(day(0))}, 15:00–23:00 and ${formatLocalDate(day(1))}, 09:00–17:00`,
    ).click();
    await expect(samsShift(1, '09:00–17:00')).toBeFocused();
  });

  test("shows the full warning in the Edit Shift dialog for Sam's Tuesday Shift", async ({ browserName }, testInfo) => {
    await samsShift(1, '09:00–17:00').click();
    const dialog = page.getByRole('dialog', { name: 'Edit Shift' });
    await expect(dialog).toContainText(`Only 10h rest since ${formatLocalDate(day(0))}, 15:00–23:00`);
    await screenshotCloseUp(dialog, { name: 'edit-dialog-warning', browserName, testInfo });
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toHaveCount(0);
  });

  test('follows the day and times in Edit Shift before saving, and keeps the warning if asking fails', async ({
    browserName,
  }, testInfo) => {
    await samsShift(1, '09:00–17:00').click();
    const dialog = page.getByRole('dialog', { name: 'Edit Shift' });
    await pickTime(dialog, 'Start', '08:00');
    await expect(dialog).toContainText(`Only 9h rest since ${formatLocalDate(day(0))}, 15:00–23:00`);
    await dialog.getByLabel('Day').selectOption(day(3));
    const afterBar = `Only 6h rest since ${formatLocalDate(day(2))}, 18:00–02:00 (+1) in Bar`;
    await expect(announcedIn(dialog, afterBar)).toBeVisible();
    await screenshotCloseUp(dialog, { name: 'edit-dialog-before-saving', browserName, testInfo });

    await page.route('**/rest-warnings', (route) => route.abort());
    const failed = page.waitForEvent('requestfailed');
    await pickTime(dialog, 'Start', '07:00');
    await failed;
    await expect(dialog).toContainText(afterBar);
    await page.unroute('**/rest-warnings');

    await dialog.getByLabel('Day').selectOption(day(1));
    await pickTime(dialog, 'Start', '10:00');
    await expect(dialog).not.toContainText('rest since');
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Discard changes' }).click();
    await expect(dialog).toHaveCount(0);
  });

  test("drops the warning when another Staff Member is chosen or the form can't be saved", async () => {
    await samsShift(1, '09:00–17:00').click();
    const dialog = page.getByRole('dialog', { name: 'Edit Shift' });
    await expect(dialog).toContainText('Only 10h rest since');
    await page.route('**/rest-warnings', (route) => route.abort());
    await dialog.getByLabel('Staff Member').selectOption({ label: 'Jo Bloggs' });
    await expect(dialog).not.toContainText('rest since');
    await dialog.getByLabel('Staff Member').selectOption({ label: 'Sam Jones' });
    await expect(dialog).toContainText('Only 10h rest since');
    await page.unroute('**/rest-warnings');
    await pickTime(dialog, 'Start', '10:00');
    await expect(dialog).not.toContainText('rest since');
    await pickTime(dialog, 'End', '08:00');
    await expect(dialog).not.toContainText('rest since');
    await pickTime(dialog, 'Start', '09:00');
    await pickTime(dialog, 'End', '17:00');
    await expect(dialog).toContainText('Only 10h rest since');
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toHaveCount(0);
  });

  test("says in Sam's Monday Shift that the rest before Tuesday's is short, though the Rota marks Tuesday's", async () => {
    await samsShift(0, '15:00–23:00').click();
    const dialog = page.getByRole('dialog', { name: 'Edit Shift' });
    await expect(dialog.getByRole('listitem')).toContainText(
      `Only 10h rest before ${formatLocalDate(day(1))}, 09:00–17:00`,
    );
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toHaveCount(0);
  });

  test("names Bar when Sam's Thursday Shift starts 7 hours after the Bar Shift ends", async () => {
    const warning = `Only 7h rest since ${formatLocalDate(day(2))}, 18:00–02:00 (+1) in Bar`;
    await addSamsShift(3, { startTime: '09:00', endTime: '17:00', warning });
    await expect(samsShift(3, '09:00–17:00')).toHaveAccessibleDescription(warning);
  });

  test("describes Bar's Wednesday Shift too, naming Kitchen's Thursday Shift after it", async () => {
    await departmentTab('Bar').click();
    await expect(samsShift(2, '18:00–02:00 (+1)')).toHaveAccessibleDescription(
      `Only 7h rest before ${formatLocalDate(day(3))}, 09:00–17:00 in Kitchen`,
    );
  });

  test("puts a Rest badge by Sam's name once a Wednesday lunch in Bar leaves no 24-hour break", async ({
    browserName,
  }, testInfo) => {
    await addSamsShift(2, { startTime: '13:00', endTime: '16:00' });
    await expect(weeklyRestBadge()).toHaveAccessibleDescription('No 24-hour break this Week. Longest: 20h');
    await screenshotCloseUp(samsRow(), { name: 'weekly-warning', browserName, testInfo });
  });

  test("lists the weekly warning under the summary, and its line moves focus to Sam's name", async () => {
    await restWarningLine('Sam Jones: longest break this Week is 20h (24h needed)').click();
    await expect(samsRow().getByRole('cell').first().getByText('Sam Jones', { exact: true })).toBeFocused();
  });

  test("names Bar's Shift in the line for Kitchen's Thursday Shift", async ({ browserName }, testInfo) => {
    await departmentTab('Kitchen').click();
    const fourthDayDate = day(3);
    const thirdDayDate = day(2);
    await expect(
      restWarningLine(
        `Sam Jones: only 7h between ${formatLocalDate(thirdDayDate)}, 18:00–02:00 (+1) in Bar and ${formatLocalDate(fourthDayDate)}, 09:00–17:00`,
      ),
    ).toBeVisible();
    await screenshotCloseUp(restWarningsList().locator('..'), { name: 'summary-list', browserName, testInfo });
  });

  test("shows the Week's badge on Kitchen's tab too, with all three warnings counted", async () => {
    await departmentTab('Kitchen').click();
    await expect(weeklyRestBadge()).toHaveAccessibleDescription('No 24-hour break this Week. Longest: 20h');
    await expect(restSummary()).toHaveText(/^3 rest warnings\./);
    await expect(warningsStatus()).toHaveText(/^3 warnings\./);
  });

  test('shows the rest warnings as pseudo-text with ?lng=pseudo', async ({ browserName }, testInfo) => {
    await page.goto(`/venues/${venueId}/rota/${plannedWeek}?lng=pseudo`);
    await expect(samsRow().getByRole('cell').nth(2).getByRole('button').first()).toHaveAccessibleDescription(
      /^\[Öñļý \[\d+ĥ ~\] ŕéšţ/,
    );
    await expect(
      samsRow()
        .getByRole('cell')
        .first()
        .getByText(/^\[Ŕéšţ/),
    ).toHaveAccessibleDescription(/^\[Ñö 24-ĥöúŕ ƀŕéáķ/);
    await screenshotCloseUp(samsRow(), { name: 'pseudo-locale', browserName, testInfo });
  });
});
