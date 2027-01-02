import { addDays, departmentAccessLevel, formatLocalDate, plan } from '@rota-ready/shared';
import { expect, test, type Page } from '@playwright/test';
import { openJourneyPage, pickTime, screenshotStep } from './journey-page';
import {
  addDepartment,
  addRole,
  addRoleToDepartment,
  addShift,
  addStaffMember,
  createVenue,
  departmentNamed,
  giveManagerAccess,
  logIn,
  publishWeek,
  putVenueOnPlan,
  removeRotaRow,
  setStaffMemberRoles,
  signUpManager,
  signUpOwner,
  thisWeekShownTo,
  type Owner,
} from './seed';

const venueName = 'The Rose & Crown';
const timeZone = 'Europe/London';

let page: Page;
let owner: Owner;
let manager: Owner;
let venueId: string;
let kitchenId: string;
let week: string;

test.beforeAll(async ({ browser, baseURL }) => {
  owner = await signUpOwner(baseURL);
  venueId = (await createVenue(owner, { name: venueName, timeZone })).id;
  await putVenueOnPlan(venueId, plan.pro);
  await addDepartment(owner, venueId, { name: 'Bar', currentDepartmentName: 'Kitchen' });
  kitchenId = (await departmentNamed(owner, { venueId, departmentName: 'Kitchen' })).id;
  manager = await signUpManager({ baseURL, venueId });
  await giveManagerAccess(manager, kitchenId, departmentAccessLevel.edit);
  page = await openJourneyPage(browser);
  await logIn(page, manager, venueName);
  week = addDays(await thisWeekShownTo(page, venueId), 14);
  await seedWeek();
  await page.goto(`/venues/${venueId}/rota/${week}?department=${kitchenId}`);
});

test.afterEach(async ({ browserName }, testInfo) => {
  await screenshotStep(page, { browserName, testInfo });
});

test.afterAll(async () => {
  await page.close();
  await manager.api.dispose();
  await owner.api.dispose();
});

test.describe.serial('when a Manager opens a Week with a Staff Member whose only tie is a removed Shift', () => {
  test('their row still names them', async () => {
    await expect(page.getByRole('table', { name: 'Rota' }).getByRole('row', { name: 'Pat Gray' })).toBeVisible();
  });

  test('Add a row offers somebody with a Kitchen Role', async () => {
    const offered = page.getByLabel('Add a row').getByRole('option');
    await expect(offered.filter({ hasText: 'Kim Hart' })).toHaveCount(1);
  });

  test('Add a row offers nobody without one', async () => {
    const offered = page.getByLabel('Add a row').getByRole('option');
    await expect(offered.filter({ hasText: /Pat Gray|Show everyone/ })).toHaveCount(0);
  });

  test('Edit Shift does not offer to move a Shift to them', async () => {
    const sam = page.getByRole('table', { name: 'Rota' }).getByRole('row', { name: 'Sam Jones' });
    await sam.getByRole('button', { name: /09:00/ }).click();
    const offered = page.getByRole('dialog').getByLabel('Staff Member', { exact: true }).getByRole('option');
    await expect(offered.filter({ hasText: 'Sam Jones' })).toHaveCount(1);
    await expect(offered.filter({ hasText: 'Pat Gray' })).toHaveCount(0);
  });
});

test.describe.serial('when a Manager adds a Shift for somebody on the Rota with no Kitchen Role', () => {
  test.beforeAll(async () => {
    await page.goto(`/venues/${venueId}/rota/${week}?department=${kitchenId}`);
    await page.getByRole('button', { name: `Add Shift for Lee Fox, ${formatLocalDate(addDays(week, 1))}` }).click();
    const dialog = page.getByRole('dialog', { name: 'Add a Shift' });
    await pickTime(dialog, 'Start', '09:00');
    await pickTime(dialog, 'End', '17:00');
  });

  test('it asks for a Role before sending anything', async () => {
    const dialog = page.getByRole('dialog', { name: 'Add a Shift' });
    await dialog.getByRole('button', { name: 'Add Shift' }).click();
    await expect(dialog.getByText('This field is required.')).toBeVisible();
  });
});

async function seedWeek() {
  const venue = { id: venueId, timeZone };
  const cook = await addRole(owner, { venueId, name: 'Cook' });
  const bartender = await addRoleToDepartment(owner, { venueId, name: 'Bartender', departmentName: 'Bar' });
  const add = async (name: string) => (await addStaffMember(owner, venueId, { name, roleId: cook.id })).id;
  const samId = await add('Sam Jones');
  const patId = await add('Pat Gray');
  const leeId = await add('Lee Fox');
  const kimId = await add('Kim Hart');
  const monday = { date: week, startTime: '09:00', endTime: '17:00' };
  await addShift(owner, venue, { ...monday, staffMemberId: samId });
  await addShift(owner, venue, { ...monday, staffMemberId: patId });
  await publishWeek(owner, { venueId, weekStart: week, departmentName: 'Kitchen' });
  await removeRotaRow(owner, venueId, { weekStart: week, staffMemberId: patId, departmentName: 'Kitchen' });
  await removeRotaRow(owner, venueId, { weekStart: week, staffMemberId: kimId, departmentName: 'Kitchen' });
  const barOnly = { roleIds: [bartender.id], usualRoleId: bartender.id };
  for (const staffMemberId of [patId, leeId]) {
    await setStaffMemberRoles(owner, { venueId, staffMemberId, roles: barOnly });
  }
}
