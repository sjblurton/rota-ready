import { expect, test, type Page } from '@playwright/test';
import { openJourneyPage, screenshotStep } from './journey-page';
import {
  addDepartment,
  addRole,
  addRoleToDepartment,
  addStaffMember,
  createVenue,
  logIn,
  setStaffMemberRoles,
  signUpOwner,
  type Owner,
} from './seed';
import { openSettings } from './open-settings';

const venueName = 'The Red Lion';
const timeZone = 'Europe/London';

test.describe.serial('Departments on the Staff tab', () => {
  let page: Page;
  let owner: Owner;
  let venueId: string;
  let samId: string;
  let chefId: string;

  function departmentFilter() {
    return page.getByLabel('Department', { exact: true });
  }

  function staffNames() {
    return page.getByRole('table', { name: 'Staff' }).getByRole('button', { name: /, edit .*'s details$/ });
  }

  function samsRoles() {
    return page.getByRole('button', { name: "edit Sam Jones's Roles" });
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone });
    venueId = venue.id;
    chefId = (await addRole(owner, { venueId, name: 'Chef' })).id;
    samId = (await addStaffMember(owner, venueId, { name: 'Sam Jones', roleId: chefId, email: 'sam@example.com' })).id;
    await addStaffMember(owner, venueId, { name: 'Alex Smith', roleId: chefId, email: 'alex@example.com' });
    page = await openJourneyPage(browser);
    await logIn(page, owner, venueName);
    await openSettings(page);
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo });
  });

  test('shows no Department filter or Department names while the Venue has one Department', async () => {
    await page.getByRole('tab', { name: 'Staff' }).click();
    await expect(staffNames()).toHaveText([/^Alex Smith/, /^Sam Jones/]);
    await expect(departmentFilter()).toHaveCount(0);
    await expect(samsRoles()).toHaveAccessibleName("Chef, edit Sam Jones's Roles");
  });

  test("groups each Staff Member's Roles by Department once the Venue has Kitchen and Bar", async () => {
    await addDepartment(owner, venueId, { name: 'Bar', currentDepartmentName: 'Kitchen' });
    const pastry = await addRoleToDepartment(owner, { venueId, name: 'Pastry', departmentName: 'Kitchen' });
    const bartender = await addRoleToDepartment(owner, { venueId, name: 'Bartender', departmentName: 'Bar' });
    await setStaffMemberRoles(owner, {
      venueId,
      staffMemberId: samId,
      roles: {
        roleIds: [chefId, pastry.id, bartender.id],
        usualRoleId: chefId,
      },
    });
    await addStaffMember(owner, venueId, { name: 'Jo Bloggs', roleId: bartender.id, email: 'jo@example.com' });
    await page.reload();
    await expect(samsRoles()).toHaveAccessibleName("Kitchen: Chef, Pastry, Bar: Bartender, edit Sam Jones's Roles");
  });

  test('shows everyone under All Departments', async () => {
    await expect(departmentFilter()).toHaveValue('');
    await expect(staffNames()).toHaveText([/^Alex Smith/, /^Jo Bloggs/, /^Sam Jones/]);
  });

  test('shows only the people working a Bar Role when filtered to Bar', async () => {
    await departmentFilter().selectOption({ label: 'Bar' });
    await expect(staffNames()).toHaveText([/^Jo Bloggs/, /^Sam Jones/]);
  });

  test('shows Sam under Kitchen too, as he works in both', async () => {
    await departmentFilter().selectOption({ label: 'Kitchen' });
    await expect(staffNames()).toHaveText([/^Alex Smith/, /^Sam Jones/]);
  });

  test('says so when nobody works in a Department yet', async () => {
    await addDepartment(owner, venueId, { name: 'Floor' });
    await page.reload();
    await departmentFilter().selectOption({ label: 'Floor' });
    await expect(page.getByText('No Staff Members work in Floor yet.')).toBeVisible();
  });
});
