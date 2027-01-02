import { addDays, departmentAccessLevel, formatLocalDate, plan } from '@rota-ready/shared';
import { expect, test, type Page } from '@playwright/test';
import { fastForwardOnceApiIsIdle, openJourneyPage, screenshotStep } from './journey-page';
import {
  addDepartment,
  addRole,
  addRoleToDepartment,
  addRotaRow,
  addShift,
  addStaffMember,
  createVenue,
  departmentNamed,
  giveManagerAccess,
  logIn,
  publishWeek,
  putVenueOnPlan,
  setOpeningHours,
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
let wednesday: string;
let samId: string;
let boId: string;
let maxId: string;

test.beforeAll(async ({ browser, baseURL }) => {
  owner = await signUpOwner(baseURL);
  venueId = (await createVenue(owner, { name: venueName, timeZone })).id;
  await putVenueOnPlan(venueId, plan.pro);
  await addDepartment(owner, venueId, { name: 'Bar', currentDepartmentName: 'Kitchen' });
  kitchenId = (await departmentNamed(owner, { venueId, departmentName: 'Kitchen' })).id;
  await setOpeningHours(owner, venueId, {
    weekdays: [1, 2, 4, 5, 6, 7],
    periods: [{ opensAt: '09:00', closesAt: '23:00' }],
  });
  manager = await signUpManager({ baseURL, venueId });
  await giveManagerAccess(manager, kitchenId, departmentAccessLevel.edit);
  page = await openJourneyPage(browser);
  await logIn(page, manager, venueName);
  week = addDays(await thisWeekShownTo(page, venueId), 14);
  wednesday = addDays(week, 2);
  const cook = await addRole(owner, { venueId, name: 'Cook' });
  const bartender = await addRoleToDepartment(owner, { venueId, name: 'Bartender', departmentName: 'Bar' });
  samId = (await addStaffMember(owner, venueId, { name: 'Sam Jones', roleId: cook.id })).id;
  await addStaffMember(owner, venueId, { name: 'Jo Brown', roleId: cook.id });
  boId = (await addStaffMember(owner, venueId, { name: 'Bo Reed', roleId: bartender.id })).id;
  maxId = (await addStaffMember(owner, venueId, { name: 'Max Lee', roleId: bartender.id })).id;
  const shift = { date: wednesday, startTime: '10:00', endTime: '14:00' };
  await addShift(owner, { id: venueId, timeZone }, { ...shift, staffMemberId: samId });
});

test.afterEach(async ({ browserName }, testInfo) => {
  await screenshotStep(page, { browserName, testInfo });
});

test.afterAll(async () => {
  await page.close();
  await manager.api.dispose();
  await owner.api.dispose();
});

const kitchenRota = (weekStart: string) => `/venues/${venueId}/rota/${weekStart}?department=${kitchenId}`;
const kitchenWeek = () => kitchenRota(week);

async function publishedKitchenWeek(weekStart: string) {
  const shift = { staffMemberId: samId, date: addDays(weekStart, 3), startTime: '10:00', endTime: '14:00' };
  await addShift(owner, { id: venueId, timeZone }, shift);
  await publishWeek(owner, { venueId, weekStart, departmentName: 'Kitchen' });
}

test.describe.serial('when a Manager of the Kitchen alone opens a Week with a Shift on a day it is closed', () => {
  test.beforeAll(async () => {
    await page.goto(kitchenWeek());
  });

  test('the warning names the Kitchen as closed', async () => {
    await expect(page.getByText('but Kitchen is closed')).toBeVisible();
  });
});

test.describe.serial('when that Manager adds a Shift on the closed day', () => {
  test.beforeAll(async () => {
    await page.goto(kitchenWeek());
  });

  test('the notice names the Kitchen', async () => {
    await page.getByRole('button', { name: `Add Shift for Jo Brown, ${formatLocalDate(wednesday)}` }).click();
    await expect(page.getByRole('dialog', { name: 'Add a Shift' })).toContainText('The Kitchen is closed on');
  });
});

test.describe.serial('when that Manager compares the Week', () => {
  test.beforeAll(async () => {
    await page.goto(kitchenWeek());
  });

  test('Compare names the Kitchen', async () => {
    await page.getByRole('button', { name: 'Compare' }).click();
    await expect(page.getByRole('dialog')).toContainText('Kitchen ·');
  });
});

test.describe.serial('when that Manager Publishes', () => {
  test.beforeAll(async () => {
    await page.goto(kitchenWeek());
    await page.getByRole('button', { name: 'Publish' }).click();
  });

  test('the group message names the Kitchen', async () => {
    await page.getByRole('alertdialog').getByRole('button', { name: 'Publish' }).click();
    const message = page.getByRole('link', { name: 'Message the group' });
    await expect(message).toHaveAttribute('href', /Kitchen/);
  });
});

test.describe.serial('when the Owner puts somebody from the Bar on the published Week the Manager has open', () => {
  test.beforeAll(async () => {
    const published = addDays(week, 7);
    await publishedKitchenWeek(published);
    await page.clock.install();
    await page.goto(kitchenRota(published));
    await expect(page.getByRole('table', { name: 'Rota' }).getByRole('row', { name: 'Sam Jones' })).toBeVisible();
    await addRotaRow(owner, venueId, { weekStart: published, staffMemberId: boId, departmentName: 'Kitchen' });
  });

  test('their row appears within 30 seconds', async () => {
    await fastForwardOnceApiIsIdle(page, 31_000);
    await expect(page.getByRole('table', { name: 'Rota' }).getByRole('row', { name: 'Bo Reed' })).toBeVisible();
  });
});

test.describe.serial('when the Staff list still leaves out somebody new on the published Week', () => {
  let asked = 0;

  test.beforeAll(async () => {
    const published = addDays(week, 14);
    await publishedKitchenWeek(published);
    const before = await (await manager.api.get(`/api/venues/${venueId}/staff-members`)).text();
    await page.goto(kitchenRota(published));
    await expect(page.getByRole('table', { name: 'Rota' }).getByRole('row', { name: 'Sam Jones' })).toBeVisible();
    await page.route('**/staff-members', (route) => {
      asked += 1;
      return route.fulfill({ contentType: 'application/json', body: before });
    });
    await addRotaRow(owner, venueId, { weekStart: published, staffMemberId: maxId, departmentName: 'Kitchen' });
    await fastForwardOnceApiIsIdle(page, 31_000);
  });

  test.afterAll(async () => {
    await page.unroute('**/staff-members');
  });

  test('the list is asked for only once, however often the Rota refreshes', async () => {
    await fastForwardOnceApiIsIdle(page, 31_000);
    expect(asked).toBe(1);
  });
});

test.describe.serial('when the Manager also edits a Department whose Roles nobody works', () => {
  let terraceId: string;

  test.beforeAll(async () => {
    terraceId = (await addDepartment(owner, venueId, { name: 'Terrace' })).id;
    await giveManagerAccess(manager, terraceId, departmentAccessLevel.edit);
  });

  test('its Rota says to ask the Owner for Staff Members', async () => {
    await page.goto(`/venues/${venueId}/rota/${week}?department=${terraceId}`);
    await expect(page.getByText("Nobody works this Department's Roles yet.")).toBeVisible();
  });
});
