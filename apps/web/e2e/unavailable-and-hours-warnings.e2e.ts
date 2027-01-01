import { addDays, formatLocalDate } from '@rota-ready/shared';
import { expect, test, type Page } from '@playwright/test';
import { openJourneyPage, openSection, pickDate, pickTime, screenshotCloseUp, screenshotStep } from './journey-page';
import {
  addDepartment,
  addRole,
  addRoleToDepartment,
  addShift,
  addStaffMember,
  addUnavailableDate,
  addUnavailableEveryWeek,
  createVenue,
  logIn,
  setStaffMemberHours,
  setStaffMemberRoles,
  signUpOwner,
  thisWeekShownTo,
  type Owner,
} from './seed';

const venueName = 'The Lamb';
const timeZone = 'Europe/London';
const MONDAY = 0;
const TUESDAY = 1;
const WEDNESDAY = 2;
const THURSDAY = 3;
const FRIDAY = 4;

test.describe.serial('Unavailable days and Maximum Hours warnings on the Rota', () => {
  let page: Page;
  let owner: Owner;
  let venueId: string;
  let plannedWeek: string;
  let susanId: string;

  function day(offset: number) {
    return addDays(plannedWeek, offset);
  }

  function susansRow() {
    return page.getByRole('table').getByRole('row').filter({ hasText: 'Susan Clarke' });
  }

  function susansCell(offset: number) {
    return susansRow()
      .getByRole('cell')
      .nth(offset + 1);
  }

  function susansShift(offset: number, times: string) {
    return susansRow().getByRole('button', {
      name: `Edit Susan Clarke's Shift on ${formatLocalDate(day(offset))}, ${times}`,
    });
  }

  function badges(name: string) {
    return susansRow().getByText(name, { exact: true });
  }

  function tooltipBox() {
    return page.locator('[data-slot="tooltip-content"]');
  }

  function twoFrames() {
    return page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone });
    venueId = venue.id;
    const bar = await addRole(owner, { venueId, name: 'Bar' });
    await addDepartment(owner, venueId, { name: 'Kitchen', currentDepartmentName: 'Front of House' });
    const porter = await addRoleToDepartment(owner, { venueId, name: 'Kitchen Porter', departmentName: 'Kitchen' });
    const susan = await addStaffMember(owner, venueId, {
      name: 'Susan Clarke',
      roleId: bar.id,
      email: 'susan@example.com',
    });
    susanId = susan.id;
    await setStaffMemberRoles(owner, {
      venueId,
      staffMemberId: susan.id,
      roles: { roleIds: [bar.id, porter.id], usualRoleId: bar.id },
    });
    await setStaffMemberHours(owner, {
      venueId,
      staffMemberId: susan.id,
      hours: { targetHours: null, maximumHours: 20 },
    });
    page = await openJourneyPage(browser);
    await logIn(page, owner, venueName);
    plannedWeek = addDays(await thisWeekShownTo(page, venueId), 14);
    await addUnavailableDate(owner, {
      venueId,
      staffMemberId: susan.id,
      dates: { firstDate: day(WEDNESDAY), note: 'Holiday' },
    });
    await addUnavailableEveryWeek(owner, {
      venueId,
      staffMemberId: susan.id,
      entry: { days: 'monday', time: 'before', endsAt: '12:00' },
    });
    const susansShiftOn = (offset: number, roleId: string) =>
      addShift(owner, venue, {
        staffMemberId: susan.id,
        date: day(offset),
        startTime: '09:00',
        endTime: '17:00',
        roleId,
      });
    await susansShiftOn(MONDAY, bar.id);
    await susansShiftOn(THURSDAY, bar.id);
    await susansShiftOn(FRIDAY, porter.id);
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo });
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test("marks Susan's Holiday all day and her Monday mornings part day, both in the key", async ({
    browserName,
  }, testInfo) => {
    await page.goto(`/venues/${venueId}/rota/${plannedWeek}`);
    await expect(susansCell(WEDNESDAY).getByRole('button', { name: 'Unavailable', exact: true })).toBeVisible();
    await expect(susansCell(MONDAY).getByRole('button', { name: 'Unavailable before 12:00' })).toBeVisible();
    await expect(susansCell(THURSDAY).getByRole('button', { name: /^Unavailable/ })).toHaveCount(0);
    await openSection(page.getByRole('button', { name: 'Key' }), page.locator('body'));
    const key = page.getByRole('list', { name: 'Key' });
    await expect(key).toContainText('Unavailable all day');
    await expect(key).toContainText('Unavailable part of the day');
    await screenshotCloseUp(susansRow(), { name: 'unavailable-days', browserName, testInfo });
    await screenshotCloseUp(key, { name: 'key', browserName, testInfo });
  });

  test("shows the Holiday's date and note when Tab reaches its mark below the window", async ({
    browserName,
  }, testInfo) => {
    const mark = susansCell(WEDNESDAY).getByRole('button', { name: 'Unavailable', exact: true });
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(mark).not.toBeInViewport();
    await page
      .getByRole('button', { name: `Add Shift for Susan Clarke, ${formatLocalDate(day(TUESDAY))}` })
      .evaluate((button) => button.focus({ preventScroll: true }));
    await page.keyboard.press('Tab');
    await expect(mark).toBeInViewport();
    await twoFrames();
    await expect(mark).toHaveAttribute('data-state', 'instant-open');
    await expect(tooltipBox()).toHaveCSS('opacity', '1');
    await expect(page.getByRole('tooltip')).toHaveText(`${formatLocalDate(day(WEDNESDAY))} (Holiday)`);
    await screenshotCloseUp(tooltipBox(), { name: 'holiday-tooltip', browserName, testInfo });
  });

  test("closes the Holiday's tooltip on Escape", async () => {
    await page.keyboard.press('Escape');
    await expect(tooltipBox()).toHaveCount(0);
  });

  test("warns on Susan's Monday Shift that she is Unavailable before 12:00, under the Shift's times", async () => {
    const mondayDate = day(MONDAY);
    await expect(susansShift(MONDAY, '09:00–17:00')).toHaveAccessibleDescription(
      new RegExp(`Susan Clarke is Unavailable before 12:00 on ${formatLocalDate(mondayDate)}`),
    );
    await expect(susansCell(MONDAY).getByText('Unavailable', { exact: true })).toBeVisible();
    await expect(susansCell(THURSDAY).getByText('Unavailable', { exact: true })).toHaveCount(0);
  });

  test("warns on both of Susan's Shifts here that she is over her Maximum Hours, naming the Kitchen's", async ({
    browserName,
  }, testInfo) => {
    await expect(susansShift(THURSDAY, '09:00–17:00')).toHaveAccessibleDescription(
      'Over Maximum Hours: 24h this Week, including 8h in Kitchen, Maximum 20h',
    );
    await expect(badges('Max hours')).toHaveCount(2);
    await screenshotCloseUp(susansRow(), { name: 'warning-badges', browserName, testInfo });
  });

  test("shows Susan's 24 hours across both Departments with her Maximum, and 4 hours over", async ({
    browserName,
  }, testInfo) => {
    const hours = susansRow().getByRole('rowheader').or(susansRow().getByRole('cell').first());
    await expect(hours).toContainText('24h');
    await expect(hours).toContainText('Max 20h');
    await expect(hours).toContainText('4h over');
    await screenshotCloseUp(hours, { name: 'staff-hours', browserName, testInfo });
  });

  test('lists the Maximum Hours and Unavailable warnings in the banner', async () => {
    await page.getByRole('button', { name: /^\d+ warnings$/ }).click();
    const warnings = page.getByRole('list', { name: 'Other warnings' });
    await expect(warnings).toContainText('Susan Clarke: 24h this Week, over the Maximum of 20h');
    await expect(warnings).toContainText('Susan Clarke is Unavailable before 12:00');
  });

  test('lists the open warnings in the Publish dialog, and Publish is still there', async ({
    browserName,
  }, testInfo) => {
    await page.getByRole('button', { name: 'Publish', exact: true }).click();
    const dialog = page.getByRole('alertdialog');
    const warnings = dialog.getByRole('list', { name: 'Open warnings' });
    await expect(warnings.getByRole('heading', { name: 'Susan Clarke' })).toBeVisible();
    await expect(warnings).toContainText('24h this Week, over the Maximum of 20h');
    await expect(dialog.getByRole('button', { name: 'Publish', exact: true })).toBeEnabled();
    await screenshotCloseUp(dialog, { name: 'publish-warnings', browserName, testInfo });
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toHaveCount(0);
  });

  test('lists the warnings of the Rota fetched when Publish opens, not the older ones, and Publish waits for it', async () => {
    const maximumWarning = '24h this Week, over the Maximum of 20h';
    const publish = page.getByRole('button', { name: 'Publish', exact: true });
    const dialog = page.getByRole('alertdialog');
    const confirm = dialog.getByRole('button', { name: 'Publish', exact: true });
    await setStaffMemberHours(owner, {
      venueId,
      staffMemberId: susanId,
      hours: { targetHours: null, maximumHours: 30 },
    });
    await publish.click();
    await expect(confirm).toBeEnabled();
    await expect(dialog.getByRole('list', { name: 'Open warnings' })).not.toContainText(maximumWarning);
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await setStaffMemberHours(owner, {
      venueId,
      staffMemberId: susanId,
      hours: { targetHours: null, maximumHours: 20 },
    });
    await publish.click();
    await expect(confirm).toBeEnabled();
    await expect(dialog.getByRole('list', { name: 'Open warnings' })).toContainText(maximumWarning);
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toHaveCount(0);
  });

  test('shows the Maximum Hours warning in the Edit Shift dialog', async ({ browserName }, testInfo) => {
    await susansShift(THURSDAY, '09:00–17:00').click();
    const dialog = page.getByRole('dialog', { name: 'Edit Shift' });
    await expect(dialog).toContainText('Over Maximum Hours: 24h this Week, including 8h in Kitchen, Maximum 20h');
    await screenshotCloseUp(dialog, { name: 'edit-shift', browserName, testInfo });
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toHaveCount(0);
  });

  test("names Susan's Monday morning in the Edit Shift dialog's Unavailable warning", async () => {
    await susansShift(MONDAY, '09:00–17:00').click();
    await page
      .getByRole('dialog', { name: 'Edit Shift' })
      .locator('[data-shift-warnings]')
      .getByRole('button', { expanded: false })
      .click();
    await expect(page.getByRole('dialog', { name: 'Edit Shift' })).toContainText(
      `Susan Clarke is Unavailable before 12:00 on ${formatLocalDate(day(MONDAY))}. You can still save this Shift.`,
    );
  });

  test("clears the Unavailable warning when Susan's Monday Shift starts at 12:00, when her mornings end", async () => {
    const dialog = page.getByRole('dialog', { name: 'Edit Shift' });
    await pickTime(dialog, 'Start', '12:00');
    await dialog.getByRole('button', { name: 'Save changes' }).click();
    await expect(dialog).toHaveCount(0);
    await expect(susansShift(MONDAY, '12:00–17:00')).toBeVisible();
    await expect(susansCell(MONDAY).getByText('Unavailable', { exact: true })).toHaveCount(0);
    await expect(susansCell(MONDAY).getByRole('button', { name: 'Unavailable before 12:00' })).toBeVisible();
    await expect(badges('Max hours')).toHaveCount(2);
    await expect(susansRow().getByText('21h', { exact: true })).toBeVisible();
    await expect(susansRow().getByText('1h over')).toBeVisible();
  });

  test("clears the Maximum Hours warning when the Owner raises Susan's Maximum", async () => {
    await page.getByRole('tab', { name: 'Staff' }).click();
    await page.getByRole('button', { name: "edit Susan Clarke's hours" }).click();
    await page.getByLabel('Maximum Hours (optional)').fill('30');
    await page.getByRole('button', { name: 'Save hours' }).click();
    await expect(page.getByRole('region', { name: 'Susan Clarke' }).getByRole('button', { name: /^Hours/ })).toHaveText(
      'Hours30 max',
    );
    await page.getByRole('tab', { name: 'Rota' }).click();
    await expect(susansShift(THURSDAY, '09:00–17:00')).toBeVisible();
    await expect(badges('Max hours')).toHaveCount(0);
  });

  test("warns on Susan's Thursday Shift once the Owner marks her Unavailable that day on the Staff page", async () => {
    await page.getByRole('tab', { name: 'Staff' }).click();
    const susansSection = page.getByRole('region', { name: 'Susan Clarke' });
    await page.getByRole('button', { name: "edit Susan Clarke's Unavailable dates" }).click();
    await pickDate(susansSection.getByLabel('First date'), day(THURSDAY));
    await susansSection.getByRole('button', { name: 'Add dates' }).click();
    await expect(susansSection.getByRole('status').filter({ hasText: 'while Unavailable' })).toBeVisible();
    await page.getByRole('tab', { name: 'Rota' }).click();
    const thursdayDate = day(THURSDAY);
    await expect(susansShift(THURSDAY, '09:00–17:00')).toHaveAccessibleDescription(
      new RegExp(`Susan Clarke is Unavailable on ${formatLocalDate(thursdayDate)}`),
    );
    await expect(susansCell(THURSDAY).getByRole('button', { name: 'Unavailable', exact: true })).toBeVisible();
  });

  test('warns in the Add a Shift dialog too, before the Shift is saved', async ({ browserName }, testInfo) => {
    await page.getByRole('button', { name: `Add Shift for Susan Clarke, ${formatLocalDate(day(THURSDAY))}` }).click();
    const dialog = page.getByRole('dialog', { name: 'Add a Shift' });
    const thursdayDate = day(THURSDAY);
    await dialog.locator('[data-shift-warnings]').getByRole('button', { expanded: false }).click();
    await expect(dialog.locator('[data-shift-warnings]')).toContainText(
      `Susan Clarke is Unavailable on ${formatLocalDate(thursdayDate)}`,
    );
    await screenshotCloseUp(dialog, { name: 'add-shift-unavailable', browserName, testInfo });
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toHaveCount(0);
  });

  test("takes a deleted Shift's hours off Susan's figure before the Rota is fetched again", async () => {
    const rotaGet = `**/rotas/${plannedWeek}`;
    const hours = susansRow().getByRole('rowheader').or(susansRow().getByRole('cell').first());
    await expect(hours).toContainText('21h');
    const { promise: gate, resolve: release }: PromiseWithResolvers<void> = Promise.withResolvers();
    await page.route(rotaGet, async (route) => {
      if (route.request().method() === 'GET') {
        await gate;
      }
      await route.continue();
    });
    await susansShift(THURSDAY, '09:00–17:00').click();
    await page.getByRole('dialog').getByRole('button', { name: 'Delete Shift' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click();
    await expect(susansShift(THURSDAY, '09:00–17:00')).toHaveCount(0);
    await expect(hours).toContainText('13h');
    release();
    await expect(hours).toContainText('13h');
    await page.unroute(rotaGet);
  });
});
