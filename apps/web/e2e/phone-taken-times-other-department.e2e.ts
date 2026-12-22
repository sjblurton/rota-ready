import { addDays, formatLocalDate } from '@rota-ready/shared';
import { expect, test, type BrowserContext, type Locator, type Page } from '@playwright/test';
import { expectTime, openPageIn, screenshotCloseUp, screenshotStep } from './journey-page';
import {
  addDepartment,
  addRole,
  addRoleToDepartment,
  addRotaRow,
  addShift,
  addStaffMember,
  createVenue,
  logIn,
  setStaffMemberRoles,
  signUpOwner,
  thisWeekShownTo,
  type Owner,
} from './seed';

const venueName = 'The Mill';
const staffName = 'Pat Split';
const phone390 = { width: 390, height: 844 };

async function optionStates(select: Locator) {
  return select
    .locator('option')
    .evaluateAll((options) =>
      Object.fromEntries(
        options.map((option) => [(option as HTMLOptionElement).value, (option as HTMLOptionElement).disabled]),
      ),
    );
}

test.describe.serial('Hours someone works in another Department on a phone', () => {
  let context: BrowserContext;
  let page: Page;
  let owner: Owner;
  let venueId: string;
  let week: string;
  let day: string;

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone: 'Europe/London' });
    venueId = venue.id;
    const cook = await addRole(owner, { venueId, name: 'Cook' });
    await addDepartment(owner, venueId, { name: 'Bar', currentDepartmentName: 'Kitchen' });
    const barista = await addRoleToDepartment(owner, { venueId, name: 'Barista', departmentName: 'Bar' });
    const pat = await addStaffMember(owner, venueId, { name: staffName, roleId: cook.id });
    await setStaffMemberRoles(owner, {
      venueId,
      staffMemberId: pat.id,
      roles: { roleIds: [cook.id, barista.id], usualRoleId: cook.id },
    });
    context = await browser.newContext({ viewport: phone390, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
    page = await openPageIn(context);
    await logIn(page, owner, venueName);
    week = addDays(await thisWeekShownTo(page, venueId), 7);
    day = addDays(week, 1);
    await addShift(
      owner,
      { id: venueId, timeZone: 'Europe/London' },
      { staffMemberId: pat.id, date: day, startTime: '09:00', endTime: '14:00' },
    );
    await addShift(
      owner,
      { id: venueId, timeZone: 'Europe/London' },
      { staffMemberId: pat.id, date: addDays(day, 1), startTime: '08:00', endTime: '12:00', roleId: barista.id },
    );
    await addRotaRow(owner, venueId, { departmentName: 'Bar', weekStart: week, staffMemberId: pat.id });
  });

  test.afterAll(async () => {
    await context.close();
    await owner.api.dispose();
  });

  test('blocks the hours Pat works in the Kitchen when adding a Shift in the Bar, and says when', async ({
    browserName,
  }, testInfo) => {
    await page.goto(`/venues/${venueId}/rota/${week}`);
    await page.getByRole('combobox', { name: 'Departments' }).selectOption({ label: 'Bar (Draft)' });
    await page
      .getByRole('button', { name: new RegExp(`^Add Shift for ${staffName}, ${formatLocalDate(day)}`) })
      .click();
    const dialog = page.getByRole('dialog', { name: 'Add a Shift' });
    await expect(dialog.getByText('Already working 09:00 to 14:00')).toBeVisible();
    const hours = await optionStates(dialog.getByLabel('Start hour'));
    expect({ before: hours['08'], first: hours['09'], last: hours['13'], after: hours['14'] }).toEqual({
      before: false,
      first: true,
      last: true,
      after: false,
    });
    await screenshotCloseUp(dialog.getByRole('group', { name: 'Start' }), {
      name: 'start-time',
      browserName,
      testInfo,
    });
    await screenshotStep(page, { browserName, testInfo });
  });

  test('stops an End that would run into the Kitchen Shift', async () => {
    await page.goto(`/venues/${venueId}/rota/${week}`);
    await page.getByRole('combobox', { name: 'Departments' }).selectOption({ label: 'Bar (Draft)' });
    await page
      .getByRole('button', { name: new RegExp(`^Add Shift for ${staffName}, ${formatLocalDate(day)}`) })
      .click();
    const dialog = page.getByRole('dialog', { name: 'Add a Shift' });
    await dialog.getByLabel('Start hour').selectOption('07');
    await dialog.getByLabel('Start minutes').selectOption('00');
    await expect(dialog.getByLabel('End hour').locator('option[value="10"]')).toHaveText('10 · overlaps a Shift');
    await expect(dialog.getByLabel('End hour').locator('option[value="10"]')).toBeDisabled();
  });

  test('keeps a valid Start for the second Day when the first Day answers late', async () => {
    const wednesday = addDays(day, 1);
    const { promise: held, resolve: release }: PromiseWithResolvers<void> = Promise.withResolvers();
    await page.route(`**/busy-times/${wednesday}`, async (route) => {
      await held;
      await route.continue();
    });
    await page.goto(`/venues/${venueId}/rota/${week}`);
    await page
      .getByRole('button', { name: new RegExp(`^Edit ${staffName}'s Shift on ${formatLocalDate(day)}, 09:00`) })
      .click();
    const dialog = page.getByRole('dialog', { name: 'Edit Shift' });
    await dialog.getByLabel('Day').selectOption(wednesday);
    await dialog.getByLabel('Day').selectOption(addDays(day, 2));
    await expectTime(dialog, 'Start', '09:00');
    const answered = page.waitForResponse(`**/busy-times/${wednesday}`);
    release();
    await answered;
    await expectTime(dialog, 'Start', '09:00');
    await page.unroute(`**/busy-times/${wednesday}`);
  });
});
