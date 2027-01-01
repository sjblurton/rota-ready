import { addDays, formatLocalDate } from '@rota-ready/shared';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { openJourneyPage, openSection, pickTime, screenshotCloseUp, screenshotStep } from './journey-page';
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

type ShiftTimes = { startTime: string; endTime: string };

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

  function restSinceBar(hours: number) {
    return `Only ${hours}h rest since ${formatLocalDate(day(2))}, 18:00–02:00 (+1) in Bar`;
  }

  async function addSamsShift(offset: number, { startTime, endTime }: ShiftTimes) {
    await page.getByRole('button', { name: `Add Shift for Sam Jones, ${formatLocalDate(day(offset))}` }).click();
    const dialog = page.getByRole('dialog', { name: 'Add a Shift' });
    await pickTime(dialog, 'Start', startTime);
    await pickTime(dialog, 'End', endTime);
    await dialog.getByRole('button', { name: 'Add Shift' }).click();
    await expect(dialog).toHaveCount(0);
  }

  function editShiftDialog() {
    return page.getByRole('dialog', { name: 'Edit Shift' });
  }

  function addShiftDialog() {
    return page.getByRole('dialog', { name: 'Add a Shift' });
  }

  async function closeEditShiftDialog() {
    await editShiftDialog().getByRole('button', { name: 'Cancel' }).click();
    await expect(editShiftDialog()).toHaveCount(0);
  }

  async function discardEditShiftChanges() {
    await editShiftDialog().getByRole('button', { name: 'Cancel' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Discard changes' }).click();
    await expect(editShiftDialog()).toHaveCount(0);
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

  test('shows the only warning in full on the line', async () => {
    const firstDayDate = day(0);
    const secondDayDate = day(1);
    const line = restWarningLine(
      `Sam Jones: only 10h between ${formatLocalDate(firstDayDate)}, 15:00–23:00 and ${formatLocalDate(secondDayDate)}, 09:00–17:00`,
    );
    await expect(line).toBeVisible();
    expect(await line.evaluate((button) => button.scrollWidth - button.clientWidth)).toBe(0);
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

  test.describe("when the Owner changes Sam's Tuesday Shift without saving", () => {
    test.beforeAll(async () => {
      await samsShift(1, '09:00–17:00').click();
    });

    test.afterAll(discardEditShiftChanges);

    test.describe('when Start moves to 08:00', () => {
      test.beforeAll(async () => {
        await answeredAfter(() => pickTime(editShiftDialog(), 'Start', '08:00'));
      });

      test("warns of 9 hours' rest since Monday's Shift", async () => {
        await expect(editShiftDialog()).toContainText(`Only 9h rest since ${formatLocalDate(day(0))}, 15:00–23:00`);
      });

      test.describe('when the day then moves to Thursday, after the Bar Shift', () => {
        test.beforeAll(async () => {
          await answeredAfter(() => editShiftDialog().getByLabel('Day').selectOption(day(3)));
        });

        test("announces 6 hours' rest since the Shift in Bar", async ({ browserName }, testInfo) => {
          await expect(announcedIn(editShiftDialog(), restSinceBar(6))).toBeVisible();
          await screenshotCloseUp(editShiftDialog(), { name: 'edit-dialog-before-saving', browserName, testInfo });
        });

        test.describe('when Start moves to 07:00 and asking for the warning fails', () => {
          test.beforeAll(async () => {
            await failedAfter(() => pickTime(editShiftDialog(), 'Start', '07:00'));
          });

          test.afterAll(async () => {
            await page.unroute('**/rest-warnings');
          });

          test('keeps the warning that was showing', async () => {
            await expect(editShiftDialog()).toContainText(restSinceBar(6));
          });
        });

        test.describe('when the Shift goes back to Tuesday and Start to 10:00', () => {
          test.beforeAll(async () => {
            await answeredAfter(() => editShiftDialog().getByLabel('Day').selectOption(day(1)));
            await answeredAfter(() => pickTime(editShiftDialog(), 'Start', '10:00'));
          });

          test('shows no rest warning', async () => {
            await expect(editShiftDialog()).not.toContainText('rest since');
          });
        });
      });
    });
  });

  test.describe("when the Owner opens Sam's Tuesday Shift again", () => {
    test.beforeAll(async () => {
      await samsShift(1, '09:00–17:00').click();
    });

    test.afterAll(closeEditShiftDialog);

    test('shows the saved rest warning', async () => {
      await expect(editShiftDialog()).toContainText('Only 10h rest since');
    });

    test.describe('when Jo Bloggs is chosen and asking for the warning fails', () => {
      test.beforeAll(async () => {
        await failedAfter(() => editShiftDialog().getByLabel('Staff Member').selectOption({ label: 'Jo Bloggs' }));
      });

      test.afterAll(async () => {
        await page.unroute('**/rest-warnings');
      });

      test("shows none of Sam's rest warning", async () => {
        await expect(editShiftDialog()).not.toContainText('rest since');
      });

      test.describe('when Sam Jones is chosen again', () => {
        test.beforeAll(async () => {
          await editShiftDialog().getByLabel('Staff Member').selectOption({ label: 'Sam Jones' });
        });

        test("shows Sam's saved rest warning again", async () => {
          await expect(editShiftDialog()).toContainText('Only 10h rest since');
        });
      });
    });

    test.describe('when Start moves to 11:00, leaving enough rest', () => {
      test.beforeAll(async () => {
        await answeredAfter(() => pickTime(editShiftDialog(), 'Start', '11:00'));
      });

      test('shows no rest warning', async () => {
        await expect(editShiftDialog()).not.toContainText('rest since');
      });

      test.describe("when End moves to 08:00, so the Shift can't be saved", () => {
        test.beforeAll(async () => {
          await pickTime(editShiftDialog(), 'End', '08:00');
        });

        test('does not bring back the saved rest warning', async () => {
          await expect(editShiftDialog()).not.toContainText('rest since');
        });

        test.describe('when the saved times are put back', () => {
          test.beforeAll(async () => {
            await pickTime(editShiftDialog(), 'Start', '09:00');
            await pickTime(editShiftDialog(), 'End', '17:00');
          });

          test('shows the saved rest warning again', async () => {
            await expect(editShiftDialog()).toContainText('Only 10h rest since');
          });
        });
      });
    });
  });

  test.describe("when the Owner opens Sam's Monday Shift, the one before Tuesday's", () => {
    test.beforeAll(async () => {
      await answeredAfter(() => samsShift(0, '15:00–23:00').click());
    });

    test.afterAll(closeEditShiftDialog);

    test("warns that the rest before Tuesday's Shift is short", async () => {
      await expect(editShiftDialog().getByRole('listitem')).toContainText(
        `Only 10h rest before ${formatLocalDate(day(1))}, 09:00–17:00`,
      );
    });
  });

  test.describe('when the Owner fills in a Thursday Shift for Sam, 7 hours after the Bar Shift', () => {
    test.beforeAll(async () => {
      await page.getByRole('button', { name: `Add Shift for Sam Jones, ${formatLocalDate(day(3))}` }).click();
      await pickTime(addShiftDialog(), 'Start', '09:00');
      await answeredAfter(() => pickTime(addShiftDialog(), 'End', '17:00'));
    });

    test('announces the short rest before the Shift is added', async () => {
      await expect(announcedIn(addShiftDialog(), restSinceBar(7))).toBeVisible();
    });

    test.describe('when the Shift is added', () => {
      test.beforeAll(async () => {
        await addShiftDialog().getByRole('button', { name: 'Add Shift' }).click();
        await expect(addShiftDialog()).toHaveCount(0);
      });

      test('describes it on the Rota with the same warning', async () => {
        await expect(samsShift(3, '09:00–17:00')).toHaveAccessibleDescription(restSinceBar(7));
      });
    });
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

  test('opens the line to list the weekly warning', async () => {
    await page.getByRole('button', { name: /^\d+ warnings$/, expanded: false }).click();
    await expect(restWarningLine('Sam Jones: longest break this Week is 20h (24h needed)')).toBeVisible();
  });

  test("moves focus to Sam's name from the weekly warning", async () => {
    await restWarningLine('Sam Jones: longest break this Week is 20h (24h needed)').click();
    await expect(samsRow().getByRole('cell').first().getByText('Sam Jones', { exact: true })).toBeFocused();
  });

  test("names Bar's Shift in the line for Kitchen's Thursday Shift", async ({ browserName }, testInfo) => {
    await departmentTab('Kitchen').click();
    const fourthDayDate = day(3);
    const thirdDayDate = day(2);
    await openSection(page.getByRole('button', { name: /^\d+ warnings$/ }), page.locator('body'));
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

  test.describe("when the Owner ends Monday's Shift early, after looking at Tuesday's, and asking again fails", () => {
    test.beforeAll(async () => {
      await page.goto(`/venues/${venueId}/rota/${plannedWeek}`);
      await answeredAfter(() => samsShift(1, '09:00–17:00').click());
      await closeEditShiftDialog();
      await samsShift(0, '15:00–23:00').click();
      await pickTime(editShiftDialog(), 'End', '21:00');
      await editShiftDialog().getByRole('button', { name: 'Save' }).click();
      await expect(editShiftDialog()).toHaveCount(0);
      await expect(samsShift(1, '09:00–17:00')).not.toHaveAccessibleDescription(/rest since/);
      await failedAfter(() => samsShift(1, '09:00–17:00').click());
    });

    test.afterAll(async () => {
      await page.unroute('**/rest-warnings');
      await closeEditShiftDialog();
    });

    test('does not bring back the warning from before', async () => {
      await expect(editShiftDialog()).not.toContainText('rest since');
    });
  });
});
