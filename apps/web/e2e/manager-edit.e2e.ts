import { addDays, departmentListSchema, departmentAccessLevel, formatLocalDate, plan } from '@rota-ready/shared';
import { expect, test, type Page } from '@playwright/test';
import { fastForwardOnceApiIsIdle, openJourneyPage, pickTime, screenshotCloseUp, screenshotStep } from './journey-page';
import {
  addDepartment,
  addRole,
  addShift,
  addStaffMember,
  createVenue,
  giveManagerAccess,
  logIn,
  putVenueOnPlan,
  removeManagerAccessTo,
  signUpManager,
  signUpOwner,
  thisWeekShownTo,
  type Owner,
} from './seed';
import { resizeWindow } from './resize-window';

const venueName = 'The Rose & Crown';
const timeZone = 'Europe/London';

let page: Page;
let owner: Owner;
let manager: Owner;
let venueId: string;
let barId: string;
let kitchenId: string;
let week: string;
let joId: string;

test.beforeAll(async ({ browser, baseURL }) => {
  owner = await signUpOwner(baseURL);
  venueId = (await createVenue(owner, { name: venueName, timeZone })).id;
  await putVenueOnPlan(venueId, plan.pro);
  barId = (await addDepartment(owner, venueId, { name: 'Bar', currentDepartmentName: 'Kitchen' })).id;
  const departments = departmentListSchema.parse(
    await (await owner.api.get(`/api/venues/${venueId}/departments`)).json(),
  );
  kitchenId = departments.find(({ name }) => name === 'Kitchen')?.id ?? '';
  const cook = await addRole(owner, { venueId, name: 'Cook' });
  await addStaffMember(owner, venueId, { name: 'Sam Jones', roleId: cook.id, email: 'sam@example.com' });
  joId = (await addStaffMember(owner, venueId, { name: 'Jo Brown', roleId: cook.id })).id;
  manager = await signUpManager({ baseURL, venueId });
  await giveManagerAccess(manager, kitchenId, departmentAccessLevel.edit);
  await giveManagerAccess(manager, barId, departmentAccessLevel.view);
  page = await openJourneyPage(browser);
  await logIn(page, manager, venueName);
  week = addDays(await thisWeekShownTo(page, venueId), 14);
});

test.afterEach(async ({ browserName }, testInfo) => {
  await screenshotStep(page, { browserName, testInfo });
});

test.afterAll(async () => {
  await page.close();
  await manager.api.dispose();
  await owner.api.dispose();
});

test.describe.serial('when a Manager with Can edit adds a Shift and Publishes', () => {
  test.beforeAll(async () => {
    await addShift(
      owner,
      { id: venueId, timeZone },
      { staffMemberId: joId, date: addDays(week, 2), startTime: '10:00', endTime: '14:00' },
    );
    await page.goto(`/venues/${venueId}/rota/${week}?department=${kitchenId}`);
  });

  test('the + in Sam’s Tuesday opens Add a Shift', async ({ browserName }, testInfo) => {
    await page.getByRole('button', { name: `Add Shift for Sam Jones, ${formatLocalDate(addDays(week, 1))}` }).click();
    const dialog = page.getByRole('dialog', { name: 'Add a Shift' });
    await expect(dialog).toContainText('Sam Jones');
    await screenshotCloseUp(dialog, { name: 'manager-add-shift', browserName, testInfo });
  });

  test('a New Role is not offered', async () => {
    const role = page.getByRole('dialog', { name: 'Add a Shift' }).getByLabel('Role', { exact: true });
    await expect(role.getByRole('option', { name: /New Role/ })).toHaveCount(0);
  });

  test('Add Shift puts it on the Rota', async () => {
    const dialog = page.getByRole('dialog', { name: 'Add a Shift' });
    await pickTime(dialog, 'Start', '09:00');
    await pickTime(dialog, 'End', '17:00');
    await dialog.getByRole('button', { name: 'Add Shift' }).click();
    const sam = page.getByRole('table', { name: 'Rota' }).getByRole('row', { name: 'Sam Jones' });
    await expect(sam.getByRole('cell').nth(2)).toHaveText('09:00–17:00');
  });

  test('Publish emails Sam', async ({ browserName }, testInfo) => {
    await page.getByRole('button', { name: 'Publish' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Publish' }).click();
    const results = page.getByRole('alertdialog').or(page.getByRole('dialog'));
    await expect(results.getByText('Sam Jones')).toBeVisible();
    await screenshotCloseUp(results, { name: 'manager-publish-results', browserName, testInfo });
  });

  test('the result says the Owner sends the other Staff Links', async () => {
    await expect(page.getByText('ask the Owner to send it.')).toBeVisible();
  });

  test('Jo, who has no email, is for the Owner to send', async () => {
    await expect(page.getByText('Ask the Owner to send these')).toBeVisible();
  });

  test('the result has no Staff Link to copy', async () => {
    await expect(page.getByRole('button', { name: /Staff Link/ })).toHaveCount(0);
  });

  test('the Rota says Published', async () => {
    await page.keyboard.press('Escape');
    await expect(page.getByText('Published', { exact: true }).first()).toBeVisible();
  });
});

test.describe.serial('when the Manager opens the Kitchen on a 360 px phone', () => {
  test.beforeAll(async () => {
    await resizeWindow(page, { width: 360, height: 740 });
    await page.goto(`/venues/${venueId}/rota/${addDays(week, 7)}?department=${kitchenId}`);
  });

  test.afterAll(async () => {
    await resizeWindow(page, { width: 1280, height: 720 });
  });

  test('More offers Copy Last Week', async ({ browserName }, testInfo) => {
    await page.getByRole('button', { name: 'More' }).click();
    const more = page.getByRole('dialog', { name: 'More' });
    await expect(more.getByRole('button', { name: 'Copy Last Week' })).toBeVisible();
    await screenshotCloseUp(more, { name: 'manager-phone-more', browserName, testInfo });
  });

  test('it offers no new Staff Member, which only the Owner can add', async () => {
    const more = page.getByRole('dialog', { name: 'More' });
    await expect(more.getByRole('button', { name: /Add someone/ })).toHaveCount(0);
  });
});

test.describe.serial('when the Manager opens the Bar, which they can only view', () => {
  test('there is nothing to change its Rota with', async () => {
    await page.goto(`/venues/${venueId}/rota/${week}?department=${barId}`);
    await expect(page.getByText('Not published yet', { exact: true }).first()).toBeVisible();
    await expect(page.getByRole('button', { name: /Publish|Copy Last Week|Draft with AI|Add/ })).toHaveCount(0);
  });
});

test.describe.serial('when the Owner takes one of the Manager’s two Departments away', () => {
  test.beforeAll(async () => {
    await removeManagerAccessTo(manager, barId);
    await page.goto(`/venues/${venueId}/rota/${week}?department=${barId}`);
  });

  test('its address offers the Department they still have', async ({ browserName }, testInfo) => {
    await expect(page.getByRole('link', { name: 'Kitchen' })).toBeVisible();
    await screenshotCloseUp(page.getByRole('main'), { name: 'manager-lost-department', browserName, testInfo });
  });

  test('pressing it opens that Rota', async () => {
    await page.getByRole('link', { name: 'Kitchen' }).click();
    await expect(page.getByRole('table', { name: 'Rota' }).getByText('Sam Jones')).toBeVisible();
  });
});

test.describe.serial('when the Owner changes the Manager to Can view while they are on the Rota', () => {
  test.beforeAll(async () => {
    await page.clock.install();
    await page.goto(`/venues/${venueId}/rota/${addDays(week, 7)}?department=${kitchenId}`);
    await expect(page.getByRole('button', { name: 'Publish' })).toBeVisible();
  });

  test('within 30 seconds there is nothing to change it with', async () => {
    await removeManagerAccessTo(manager, kitchenId);
    await giveManagerAccess(manager, kitchenId, departmentAccessLevel.view);
    await fastForwardOnceApiIsIdle(page, 31_000);
    await expect(page.getByText('Not published yet', { exact: true }).first()).toBeVisible();
    await expect(page.getByRole('button', { name: /Publish|Copy Last Week|Draft with AI|Add/ })).toHaveCount(0);
  });
});
