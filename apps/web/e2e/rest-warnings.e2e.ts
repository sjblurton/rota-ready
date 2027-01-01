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
let warningsStatus: Locator;

test.beforeAll(async ({ browser, baseURL }) => {
  owner = await signUpOwner(baseURL);
  venueId = (await createVenue(owner, { name: venueName, timeZone })).id;
  chefId = (await addRole(owner, { venueId, name: 'Chef' })).id;
  await addDepartment(owner, venueId, { name: 'Bar', currentDepartmentName: 'Kitchen' });
  bartenderId = (await addRoleToDepartment(owner, { venueId, name: 'Bartender', departmentName: 'Bar' })).id;
  samId = (await addStaffMember(owner, venueId, { name: 'Sam Jones', roleId: chefId })).id;
  await setStaffMemberRoles(owner, {
    venueId,
    staffMemberId: samId,
    roles: { roleIds: [chefId, bartenderId], usualRoleId: chefId },
  });
  page = await openJourneyPage(browser);
  await logIn(page, owner, venueName);
  plannedWeek = addDays(await thisWeekShownTo(page, venueId), 14);
  samsRow = page.getByRole('table').getByRole('row').filter({ hasText: 'Sam Jones' });
  warningsStatus = page.getByRole('status').filter({ hasText: /\d+ warnings?\./ });
});

test.afterEach(async ({ browserName }, testInfo) => {
  await screenshotStep(page, { browserName, testInfo });
});

test.afterAll(async () => {
  await page.close();
  await owner.api.dispose();
});

test.describe.serial("when the Owner adds a Shift for Sam 10 hours after Monday's", () => {
  let monday: string;
  let tuesday: string;
  let tuesdayShift: Locator;
  let line: Locator;

  test.beforeAll(async () => {
    monday = plannedWeek;
    tuesday = addDays(monday, 1);
    await addWeekOfShifts(monday);
    tuesdayShift = samsRow.getByRole('button', {
      name: `Edit Sam Jones's Shift on ${formatLocalDate(tuesday)}, 09:00–17:00`,
    });
    line = page.getByRole('list', { name: 'Rest warnings' }).getByRole('button', {
      name: `Sam Jones: only 10h between ${formatLocalDate(monday)}, 15:00–23:00 and ${formatLocalDate(tuesday)}, 09:00–17:00`,
      exact: true,
    });
    await page.goto(`/venues/${venueId}/rota/${monday}`);
    await expect(samsRow).toContainText('15:00–23:00');
    await page.locator('[role="status"]').evaluateAll((statuses) => {
      for (const status of statuses) {
        status.dataset.mountedBeforeWarning = 'true';
      }
    });
  });

  test('no Rest badge shows while Sam has enough rest', async () => {
    await expect(samsRow.getByText('Rest', { exact: true })).toHaveCount(0);
  });

  test('no warnings are counted while Sam has enough rest', async () => {
    await expect(warningsStatus).toHaveCount(0);
  });

  test('adding a Tuesday Shift closes the form', async () => {
    await page.getByRole('button', { name: `Add Shift for Sam Jones, ${formatLocalDate(tuesday)}` }).click();
    const dialog = page.getByRole('dialog', { name: 'Add a Shift' });
    await pickTime(dialog, 'Start', '09:00');
    await pickTime(dialog, 'End', '17:00');
    await dialog.getByRole('button', { name: 'Add Shift' }).click();
    await expect(dialog).toHaveCount(0);
  });

  test('the added Shift is described by the short rest', async () => {
    await expect(tuesdayShift).toHaveAccessibleDescription(
      `Only 10h rest since ${formatLocalDate(monday)}, 15:00–23:00`,
    );
  });

  test('one Rest badge shows on the row', async ({ browserName }, testInfo) => {
    await expect(samsRow.getByText('Rest', { exact: true })).toHaveCount(1);
    await screenshotCloseUp(samsRow, { name: 'tuesday-warning', browserName, testInfo });
  });

  test('one warning is counted', async () => {
    await expect(warningsStatus).toHaveText('1 warning. You can still save and Publish.');
  });

  test('the count is said in a status that was already on the page', async () => {
    await expect(warningsStatus).toHaveAttribute('data-mounted-before-warning', 'true');
  });

  test("the Rest badge sits under the Shift, so the day doesn't widen", async () => {
    const badge = samsRow.getByRole('cell').nth(2).getByText('Rest', { exact: true });
    const [shiftBox, badgeBox] = await Promise.all([tuesdayShift.boundingBox(), badge.boundingBox()]);
    expect(badgeBox?.y ?? 0).toBeGreaterThanOrEqual((shiftBox?.y ?? 0) + (shiftBox?.height ?? 0));
  });

  test('the only warning is shown on the line', async () => {
    await expect(line).toBeVisible();
  });

  test('the warning on the line is not cut off', async () => {
    expect(await line.evaluate((button) => button.scrollWidth - button.clientWidth)).toBe(0);
  });

  test('pressing the line moves focus to the Shift', async () => {
    await line.click();
    await expect(tuesdayShift).toBeFocused();
  });
});

test.describe.serial("when Sam's rest is short before and after the Bar Shift", () => {
  let wednesday: string;
  let thursday: string;
  let weeklyBadge: Locator;
  let weeklyLine: Locator;

  test.beforeAll(async () => {
    const monday = addDays(plannedWeek, 14);
    wednesday = addDays(monday, 2);
    thursday = addDays(monday, 3);
    await addWeekOfShifts(monday);
    await addSamsShift({ date: addDays(monday, 1), startTime: '09:00', endTime: '17:00' });
    await addSamsShift({ date: thursday, startTime: '09:00', endTime: '17:00' });
    weeklyBadge = samsRow.getByRole('cell').first().getByText('Rest', { exact: true });
    weeklyLine = page
      .getByRole('list', { name: 'Rest warnings' })
      .getByRole('button', { name: 'Sam Jones: longest break this Week is 20h (24h needed)', exact: true });
    await page.goto(`/venues/${venueId}/rota/${monday}`);
  });

  test("Bar's Wednesday Shift names Kitchen's Thursday Shift after it", async () => {
    await page.getByRole('tablist', { name: 'Departments' }).getByRole('tab', { name: /^Bar/ }).click();
    const wednesdayShift = samsRow.getByRole('button', {
      name: `Edit Sam Jones's Shift on ${formatLocalDate(wednesday)}, 18:00–02:00 (+1)`,
    });
    await expect(wednesdayShift).toHaveAccessibleDescription(
      `Only 7h rest before ${formatLocalDate(thursday)}, 09:00–17:00 in Kitchen`,
    );
  });

  test('adding a Wednesday lunch in Bar closes the form', async () => {
    await page.getByRole('button', { name: `Add Shift for Sam Jones, ${formatLocalDate(wednesday)}` }).click();
    const dialog = page.getByRole('dialog', { name: 'Add a Shift' });
    await pickTime(dialog, 'Start', '13:00');
    await pickTime(dialog, 'End', '16:00');
    await dialog.getByRole('button', { name: 'Add Shift' }).click();
    await expect(dialog).toHaveCount(0);
  });

  test("with no 24-hour break left, a Rest badge shows by Sam's name", async ({ browserName }, testInfo) => {
    await expect(weeklyBadge).toHaveAccessibleDescription('No 24-hour break this Week. Longest: 20h');
    await screenshotCloseUp(samsRow, { name: 'weekly-warning', browserName, testInfo });
  });

  test('opening the line lists the weekly warning', async () => {
    await page.getByRole('button', { name: /^\d+ warnings$/, expanded: false }).click();
    await expect(weeklyLine).toBeVisible();
  });

  test("pressing the weekly warning moves focus to Sam's name", async () => {
    await weeklyLine.click();
    await expect(samsRow.getByRole('cell').first().getByText('Sam Jones', { exact: true })).toBeFocused();
  });

  test("Kitchen's tab has the Week's Rest badge too", async () => {
    await page
      .getByRole('tablist', { name: 'Departments' })
      .getByRole('tab', { name: /^Kitchen/ })
      .click();
    await expect(weeklyBadge).toHaveAccessibleDescription('No 24-hour break this Week. Longest: 20h');
  });

  test("the line for Kitchen's Thursday Shift names Bar's Shift", async ({ browserName }, testInfo) => {
    await page.getByRole('button', { name: /^\d+ warnings$/, expanded: false }).click();
    const list = page.getByRole('list', { name: 'Rest warnings' });
    await expect(
      list.getByRole('button', {
        name: `Sam Jones: only 7h between ${formatLocalDate(wednesday)}, 18:00–02:00 (+1) in Bar and ${formatLocalDate(thursday)}, 09:00–17:00`,
        exact: true,
      }),
    ).toBeVisible();
    await screenshotCloseUp(list.locator('..'), { name: 'summary-list', browserName, testInfo });
  });

  test('the summary counts all three rest warnings', async () => {
    await expect(page.getByText(/^\d+ rest warnings?\. Staff need/)).toHaveText(/^3 rest warnings\./);
  });

  test('the count includes all three warnings', async () => {
    await expect(warningsStatus).toHaveText(/^3 warnings\./);
  });
});

test.describe.serial('when the Rota is shown with ?lng=pseudo', () => {
  test.beforeAll(async () => {
    const monday = addDays(plannedWeek, 28);
    await addWeekOfShifts(monday);
    await addSamsShift({ date: addDays(monday, 1), startTime: '09:00', endTime: '17:00' });
    await addSamsShift({ date: addDays(monday, 2), startTime: '13:00', endTime: '16:00', roleId: bartenderId });
    await addSamsShift({ date: addDays(monday, 3), startTime: '09:00', endTime: '17:00' });
    await page.goto(`/venues/${venueId}/rota/${monday}?lng=pseudo`);
  });

  test("the Shift's rest warning is pseudo-text", async ({ browserName }, testInfo) => {
    await expect(samsRow.getByRole('cell').nth(2).getByRole('button').first()).toHaveAccessibleDescription(
      /^\[Öñļý \[\d+ĥ ~\] ŕéšţ/,
    );
    await screenshotCloseUp(samsRow, { name: 'pseudo-locale', browserName, testInfo });
  });

  test("the weekly badge's warning is pseudo-text", async () => {
    await expect(
      samsRow
        .getByRole('cell')
        .first()
        .getByText(/^\[Ŕéšţ/),
    ).toHaveAccessibleDescription(/^\[Ñö 24-ĥöúŕ ƀŕéáķ/);
  });
});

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
