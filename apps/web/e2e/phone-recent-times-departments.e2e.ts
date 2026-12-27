import { addDays, formatLocalDate } from '@rota-ready/shared';
import { expect, test, type Page } from '@playwright/test';
import { openJourneyPage, phoneOptions, screenshotStep } from './journey-page';
import {
  addDepartment,
  addRole,
  addRoleToDepartment,
  addRotaRow,
  addShift,
  addStaffMember,
  createVenue,
  logIn,
  setDepartmentHours,
  signUpOwner,
  thisWeekShownTo,
  type Owner,
} from './seed';

const venueName = 'The Swan';
const staffName = 'Jo Bloggs';
const everyDay = [1, 2, 3, 4, 5, 6, 7];

test.describe.serial('Recent times across Departments on a phone', () => {
  let page: Page;
  let owner: Owner;
  let venueId: string;
  let week: string;

  function addShiftDialog() {
    return page.getByRole('dialog', { name: 'Add a Shift' });
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone: 'Europe/London' });
    venueId = venue.id;
    await addDepartment(owner, venueId, { name: 'Bar', currentDepartmentName: 'Kitchen' });
    const chef = await addRole(owner, { venueId, name: 'Chef' });
    const bartender = await addRoleToDepartment(owner, { venueId, name: 'Bartender', departmentName: 'Bar' });
    const pat = await addStaffMember(owner, venueId, { name: 'Pat Lee', roleId: chef.id });
    const jo = await addStaffMember(owner, venueId, { name: staffName, roleId: bartender.id });
    await setDepartmentHours(owner, {
      venueId,
      departmentName: 'Kitchen',
      hours: { weekdays: everyDay, periods: [{ opensAt: '09:00', closesAt: '22:00' }], closeDownMinutes: 30 },
    });
    await setDepartmentHours(owner, {
      venueId,
      departmentName: 'Bar',
      hours: { weekdays: everyDay, periods: [{ opensAt: '12:00', closesAt: '23:00' }], closeDownMinutes: 30 },
    });
    page = await openJourneyPage(browser, phoneOptions(browser));
    await logIn(page, owner, venueName);
    week = addDays(await thisWeekShownTo(page, venueId), 7);
    await addShift(owner, venue, { staffMemberId: pat.id, date: week, startTime: '10:00', endTime: '18:00' });
    await addShift(owner, venue, {
      staffMemberId: jo.id,
      roleId: bartender.id,
      date: week,
      startTime: '18:00',
      endTime: '22:00',
    });
    await addRotaRow(owner, venueId, { departmentName: 'Kitchen', weekStart: week, staffMemberId: jo.id });
    await page.goto(`/venues/${venueId}/rota/${week}`);
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo, viewportOnly: true });
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test("offers a Bar-only Staff Member the Bar's times and close", async () => {
    const day = formatLocalDate(addDays(week, 1));
    await page.getByRole('button', { name: new RegExp(`^Add Shift for ${staffName}, ${day}`) }).click();
    const recent = addShiftDialog().getByRole('group', { name: "Jo's recent times" });
    await expect(recent.getByRole('button')).toHaveText(['18:00 to 22:00', '18:00 to close (23:30)']);
  });

  test('offers the Kitchen times and close once given a Kitchen Role', async () => {
    await addShiftDialog().getByLabel('Role', { exact: true }).selectOption({ label: 'Chef' });
    const usual = addShiftDialog().getByRole('group', { name: 'Usual times in Kitchen' });
    await expect(usual.getByRole('button')).toHaveText(['10:00 to 18:00', '10:00 to close (22:30)']);
  });

  test('renames a Role after Add a Shift has been closed, with no error', async () => {
    await addShiftDialog().getByRole('button', { name: 'Back' }).click();
    await page.getByRole('button', { name: 'Discard changes' }).click();
    await expect(addShiftDialog()).toHaveCount(0);
    await page.getByRole('tab', { name: 'Settings' }).click();
    await page
      .getByRole('list', { name: 'Settings' })
      .getByRole('button', { name: /^Roles/ })
      .click();
    await page.getByRole('dialog', { name: 'Roles', exact: true }).getByRole('button', { name: 'Chef' }).click();
    const role = page.getByRole('dialog', { name: 'Chef', exact: true });
    await role.getByLabel('Name', { exact: true }).fill('Cook');
    await role.getByRole('button', { name: 'Save', exact: true }).click();
    const roles = page.getByRole('dialog', { name: 'Roles', exact: true });
    await expect(roles.getByRole('list', { name: 'Roles in Kitchen' })).toContainText('Cook');
    await expect(page.getByText('Something went wrong')).toHaveCount(0);
  });

  test("can't tap a time that overlaps a Shift in another Department", async () => {
    await page.goto(`/venues/${venueId}/rota/${week}`);
    const day = formatLocalDate(week);
    await page.getByRole('button', { name: new RegExp(`^Add Shift for ${staffName}, ${day}`) }).click();
    const usual = addShiftDialog().getByRole('group', { name: 'Usual times in Kitchen' });
    await expect(usual.getByRole('button', { name: '10:00 to close (22:30) Already working' })).toBeDisabled();
    await expect(usual.getByRole('button', { name: '10:00 to 18:00' })).toBeEnabled();
  });

  test("can't tap a time that overlaps a Shift in the same Department", async () => {
    await page.goto(`/venues/${venueId}/rota/${week}`);
    await page.getByRole('button', { name: /^Edit Pat Lee's Shift on/ }).click();
    await page.getByRole('button', { name: 'Add another Shift' }).click();
    const recent = addShiftDialog().getByRole('group', { name: "Pat's recent times" });
    for (const times of ['10:00 to 18:00', '10:00 to close (22:30)']) {
      await expect(recent.getByRole('button', { name: `${times} Already working` })).toBeDisabled();
    }
  });
});
