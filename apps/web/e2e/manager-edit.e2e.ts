import { addDays, departmentListSchema, departmentAccessLevel, formatLocalDate, plan } from '@rota-ready/shared';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { fastForwardOnceApiIsIdle, openJourneyPage, pickTime, screenshotCloseUp, screenshotStep } from './journey-page';
import {
  addDepartment,
  addRole,
  addRoleToDepartment,
  addShift,
  addStaffMember,
  publishWeek,
  createVenue,
  giveManagerAccess,
  logIn,
  putVenueOnPlan,
  removeManagerAccessTo,
  removeManagerFromVenue,
  signUpManager,
  signUpOwner,
  thisWeekShownTo,
  clickWeekLinkWithoutWaiting,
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
let samId: string;
let joId: string;
let maxId: string;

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
  samId = (await addStaffMember(owner, venueId, { name: 'Sam Jones', roleId: cook.id, email: 'sam@example.com' })).id;
  joId = (await addStaffMember(owner, venueId, { name: 'Jo Brown', roleId: cook.id })).id;
  manager = await signUpManager({ baseURL, venueId });
  await giveManagerAccess(manager, kitchenId, departmentAccessLevel.edit);
  await giveManagerAccess(manager, barId, departmentAccessLevel.view);
  const bartender = await addRoleToDepartment(owner, { venueId, name: 'Bartender', departmentName: 'Bar' });
  maxId = (await addStaffMember(owner, venueId, { name: 'Max Lee', roleId: bartender.id })).id;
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

test.describe.serial('when a Manager with Can edit adds a Shift', () => {
  test.beforeAll(async () => {
    await page.goto(`/venues/${venueId}/rota/${week}?department=${kitchenId}`);
  });

  test('there is no button for a new Staff Member, which only the Owner can add', async () => {
    await expect(page.getByRole('table', { name: 'Rota' }).getByRole('row', { name: 'Sam Jones' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Add a new Staff Member' })).toHaveCount(0);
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
});

test.describe.serial('when the Manager opens the Key', () => {
  test.beforeAll(async () => {
    await page.goto(`/venues/${venueId}/rota/${week}?department=${kitchenId}`);
    await page.getByRole('button', { name: 'Key' }).click();
  });

  test('it does not tell them to add a Special Day, which only the Owner can', async () => {
    const key = page.getByRole('list', { name: 'Key' });
    await expect(key.getByText('unless the Owner adds a Special Day')).toBeVisible();
  });

  test('pressing Key again closes it', async () => {
    await page.getByRole('button', { name: 'Key' }).click();
    await expect(page.getByRole('list', { name: 'Key' })).toBeHidden();
  });
});

test.describe.serial('when the Manager Publishes', () => {
  let publishWeek: string;

  test.beforeAll(async () => {
    publishWeek = addDays(week, 14);
    for (const staffMemberId of [samId, joId]) {
      await addShift(
        owner,
        { id: venueId, timeZone },
        { staffMemberId, date: addDays(publishWeek, 2), startTime: '10:00', endTime: '14:00' },
      );
    }
    await page.goto(`/venues/${venueId}/rota/${publishWeek}?department=${kitchenId}`);
  });

  test('Publish asks first', async () => {
    await page.getByRole('button', { name: 'Publish' }).click();
    await expect(page.getByRole('alertdialog').getByRole('button', { name: 'Publish' })).toBeVisible();
  });

  test('confirming lists Sam as Emailed', async ({ browserName }, testInfo) => {
    await page.getByRole('alertdialog').getByRole('button', { name: 'Publish' }).click();
    const results = page.getByRole('alertdialog').or(page.getByRole('dialog'));
    await expect(results.getByRole('list', { name: 'Emailed' }).getByText('Sam Jones')).toBeVisible();
    await screenshotCloseUp(results, { name: 'manager-publish-results', browserName, testInfo });
  });

  test('the result says the Owner sends the other Staff Links', async () => {
    await expect(page.getByText('ask the Owner to send it.')).toBeVisible();
  });

  test('Jo, who has no email, is for the Owner to send', async () => {
    const forTheOwner = page.getByRole('list', { name: 'Ask the Owner to send these' });
    await expect(forTheOwner.getByText('Jo Brown')).toBeVisible();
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

test.describe.serial('when the Bar is Published and the Manager, who can only view it, opens the Kitchen', () => {
  const asked: string[] = [];
  let barWeek: string;

  test.beforeAll(async () => {
    barWeek = addDays(week, 21);
    await addShift(
      owner,
      { id: venueId, timeZone },
      { staffMemberId: maxId, date: addDays(barWeek, 2), startTime: '10:00', endTime: '14:00', departmentName: 'Bar' },
    );
    await publishWeek(owner, { venueId, weekStart: barWeek, departmentName: 'Bar' });
    page.on('request', (request) => {
      asked.push(new URL(request.url()).pathname);
    });
    await page.clock.install();
    await page.goto(`/venues/${venueId}/rota/${barWeek}?department=${kitchenId}`);
    await expect(page.getByRole('table', { name: 'Rota' }).getByRole('row', { name: 'Sam Jones' })).toBeVisible();
    await fastForwardOnceApiIsIdle(page, 0);
  });

  test('the Bar’s Rota for editing is never asked for', () => {
    expect(asked.filter((path) => path.endsWith(`/departments/${barId}/rotas/${barWeek}`))).toEqual([]);
  });
});

test.describe.serial('when the Owner takes one of a Manager’s two Departments away', () => {
  let another: Owner;

  test.beforeAll(async ({ browser, baseURL }) => {
    another = await logInAnotherManager({
      browser,
      baseURL,
      access: [
        [kitchenId, departmentAccessLevel.edit],
        [barId, departmentAccessLevel.view],
      ],
    });
    await removeManagerAccessTo(another, barId);
    await page.goto(`/venues/${venueId}/rota/${week}?department=${barId}`);
  });

  test.afterAll(async () => {
    await another.api.dispose();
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

test.describe.serial('when the Owner changes a Manager to Can view while they are on the Rota', () => {
  let another: Owner;

  test.beforeAll(async ({ browser, baseURL }) => {
    another = await logInAnotherManager({ browser, baseURL, access: [[kitchenId, departmentAccessLevel.edit]] });
    await page.clock.install();
    await page.goto(`/venues/${venueId}/rota/${addDays(week, 7)}?department=${kitchenId}`);
    await expect(page.getByRole('button', { name: 'Publish' })).toBeVisible();
  });

  test.afterAll(async () => {
    await another.api.dispose();
  });

  test('within 30 seconds there is nothing to change it with', async () => {
    await removeManagerAccessTo(another, kitchenId);
    await giveManagerAccess(another, kitchenId, departmentAccessLevel.view);
    await fastForwardOnceApiIsIdle(page, 31_000);
    await expect(page.getByText('Not published yet', { exact: true }).first()).toBeVisible();
    await expect(changesButtons()).toHaveCount(0);
  });
});

test.describe.serial('when the Owner gives a Manager Can edit on the Bar while they are on the Kitchen', () => {
  let another: Owner;

  test.beforeAll(async ({ browser, baseURL }) => {
    another = await logInAnotherManager({
      browser,
      baseURL,
      access: [
        [kitchenId, departmentAccessLevel.edit],
        [barId, departmentAccessLevel.view],
      ],
    });
    await page.clock.install();
    await page.goto(`/venues/${venueId}/rota/${addDays(week, 7)}?department=${kitchenId}`);
    await expect(page.getByRole('button', { name: 'Publish' })).toBeVisible();
    await removeManagerAccessTo(another, barId);
    await giveManagerAccess(another, barId, departmentAccessLevel.edit);
    await fastForwardOnceApiIsIdle(page, 31_000);
    await page.getByRole('tab', { name: /Bar/ }).click();
  });

  test.afterAll(async () => {
    await another.api.dispose();
  });

  test('the Bar has its Staff Members', async () => {
    await expect(page.getByRole('table', { name: 'Rota' }).getByRole('row', { name: 'Max Lee' })).toBeVisible();
  });

  test('a Shift there can be given a Bar Role', async () => {
    await page.getByRole('button', { name: `Add Shift for Max Lee, ${formatLocalDate(addDays(week, 8))}` }).click();
    const role = page.getByRole('dialog', { name: 'Add a Shift' }).getByLabel('Role', { exact: true });
    await expect(role.getByRole('option', { name: 'Bartender' })).toHaveCount(1);
  });
});

test.describe.serial('when the Owner removes a Manager who is on the Rota', () => {
  let another: Owner;

  test.beforeAll(async ({ browser, baseURL }) => {
    another = await logInAnotherManager({ browser, baseURL, access: [[kitchenId, departmentAccessLevel.edit]] });
    await page.clock.install();
    await page.goto(`/venues/${venueId}/rota/${week}?department=${kitchenId}`);
    await expect(page.getByRole('button', { name: 'Publish' })).toBeVisible();
    await removeManagerFromVenue(another, venueId);
    await fastForwardOnceApiIsIdle(page, 3000);
  });

  test.afterAll(async () => {
    await another.api.dispose();
  });

  test('Next Week leaves the Rota, for the page that sets up a Venue of their own', async () => {
    await clickWeekLinkWithoutWaiting(page, { link: 'Next Week' });
    await expect(page.getByRole('heading', { name: 'Set up your Venue' })).toBeVisible();
  });
});

test.describe.serial('when the Department a Manager is reading is archived and one other is left', () => {
  let another: Owner;
  let cellarId: string;

  test.beforeAll(async ({ browser, baseURL }) => {
    cellarId = (await addDepartment(owner, venueId, { name: 'Cellar' })).id;
    another = await logInAnotherManager({
      browser,
      baseURL,
      access: [
        [kitchenId, departmentAccessLevel.view],
        [cellarId, departmentAccessLevel.view],
      ],
    });
    await page.clock.install();
    await page.goto(`/venues/${venueId}/rota/${week}?department=${cellarId}`);
    await expect(page.getByRole('tab', { name: /Cellar/ })).toBeVisible();
    await owner.api.post(`/api/venues/${venueId}/departments/${cellarId}/archive`);
    await owner.api.patch(`/api/venues/${venueId}/departments/${kitchenId}`, { data: { name: 'Main Kitchen' } });
    await fastForwardOnceApiIsIdle(page, 31_000);
    await expect(page.getByRole('tab', { name: /^Main Kitchen/ })).toBeVisible();
  });

  test.afterAll(async () => {
    await another.api.dispose();
  });

  test('the Department they are reading is still named', async () => {
    await expect(page.getByRole('tab', { name: /Cellar/, selected: true })).toBeVisible();
  });
});

type Level = (typeof departmentAccessLevel)[keyof typeof departmentAccessLevel];

type LogInAnotherManagerArguments = {
  browser: Browser;
  baseURL: string | undefined;
  access: [departmentId: string, level: Level][];
};

async function logInAnotherManager({ browser, baseURL, access }: LogInAnotherManagerArguments) {
  const another = await signUpManager({ baseURL, venueId });
  for (const [departmentId, level] of access) {
    await giveManagerAccess(another, departmentId, level);
  }
  await page.close();
  page = await openJourneyPage(browser);
  await logIn(page, another, venueName);
  return another;
}

function changesButtons() {
  return page.getByRole('button', { name: /Publish|Copy Last Week|Draft with AI|Add/ });
}
