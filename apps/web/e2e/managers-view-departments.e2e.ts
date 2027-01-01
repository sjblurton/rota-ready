import { addDays, departmentListSchema, weekStartOf, departmentAccessLevel, plan } from '@rota-ready/shared';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { fastForwardOnceApiIsIdle, openJourneyPage, screenshotCloseUp, screenshotStep } from './journey-page';
import {
  addDepartment,
  clickWeekLinkWithoutWaiting,
  createVenue,
  giveManagerAccess,
  goToWeek,
  logIn,
  putVenueOnPlan,
  removeManagerAccess,
  removeManagerAccessTo,
  signUpManager,
  signUpOwner,
  type Owner,
} from './seed';

const venueName = 'The Rose & Crown';
const timeZone = 'Europe/London';
const rotaOfNoNamedDepartmentUrl = /\/rota\/\d{4}-\d{2}-\d{2}$/;

let browser: Browser;
let page: Page;
let owner: Owner;
let venueId: string;
let kitchenId: string;
let barId: string;
let nextWeek: string;
const managers: Owner[] = [];

test.beforeAll(async ({ browser: launched, baseURL }) => {
  browser = launched;
  owner = await signUpOwner(baseURL);
  venueId = (await createVenue(owner, { name: venueName, timeZone })).id;
  await putVenueOnPlan(venueId, plan.pro);
  const today = new Date((await owner.api.get('/api/health')).headers().date ?? '');
  nextWeek = addDays(weekStartOf(today, timeZone), 7);
  barId = (await addDepartment(owner, venueId, { name: 'Bar', currentDepartmentName: 'Kitchen' })).id;
  const departments = departmentListSchema.parse(
    await (await owner.api.get(`/api/venues/${venueId}/departments`)).json(),
  );
  const kitchen = departments.find(({ name }) => name === 'Kitchen');
  if (!kitchen) {
    throw new Error('No Kitchen');
  }
  kitchenId = kitchen.id;
  page = await openJourneyPage(browser);
});

test.afterEach(async ({ browserName }, testInfo) => {
  await screenshotStep(page, { browserName, testInfo });
});

test.afterAll(async () => {
  await page.context().close();
  await owner.api.dispose();
  await Promise.all(managers.map((manager) => manager.api.dispose()));
});

test.describe.serial('when the Owner takes the Bar from a Manager of two Departments and gives it back', () => {
  let manager: Owner;

  test.beforeAll(async () => {
    manager = await openPageForNewManagerOf([kitchenId, barId]);
  });

  test('logging in lands on the Rota with a tab for each Department', async () => {
    await page.goto('/login');
    await page.getByLabel('Email').fill(manager.email);
    await page.getByLabel('Password').fill(manager.password);
    await page.getByRole('button', { name: 'Log in' }).click();
    await expect(page.getByRole('tab', { name: /^Kitchen/ })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole('tab', { name: /^Bar/ })).toBeVisible();
  });

  test('taking the Bar away loses its tab within 30 seconds', async () => {
    await removeManagerAccessTo(manager, barId);
    await fastForwardOnceApiIsIdle(page, 31_000);
    await expect(page.getByRole('tab', { name: /^Bar/ })).toHaveCount(0);
  });

  test('giving it back brings the tab back within 30 seconds', async () => {
    await giveManagerAccess(manager, barId, departmentAccessLevel.view);
    await fastForwardOnceApiIsIdle(page, 31_000);
    await expect(page.getByRole('tab', { name: /^Bar/ })).toBeVisible();
  });
});

test.describe.serial('when a Manager loses the Bar while away from its Rota', () => {
  let manager: Owner;

  test.beforeAll(async () => {
    manager = await openPageForNewManagerOf([kitchenId, barId]);
    await logIn(page, manager, venueName);
  });

  test("the Bar tab shows the Bar's Rota", async () => {
    await page.getByRole('tab', { name: /^Bar/ }).click();
    await expect(page).toHaveURL(new RegExp(`department=${barId}`));
  });

  test('Help takes them away from the Rota', async () => {
    await page.getByRole('banner').getByRole('link', { name: 'Help' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Getting started' })).toBeVisible();
  });

  test('going back after losing the Bar leaves its Rota', async () => {
    await removeManagerAccessTo(manager, barId);
    await fastForwardOnceApiIsIdle(page, 3000);
    await page.goBack();
    await expect(page).toHaveURL(rotaOfNoNamedDepartmentUrl);
  });

  test('it shows a Rota', async () => {
    await expect(page.getByRole('heading', { level: 2, name: /^Week of / })).toBeVisible();
    await expect(page.getByText("We couldn't find this page")).toHaveCount(0);
  });
});

test.describe.serial('when a Manager on the Bar is given the Kitchen too', () => {
  let manager: Owner;

  test.beforeAll(async () => {
    manager = await openPageForNewManagerOf([barId]);
    await logIn(page, manager, venueName);
    await expect(page.getByRole('heading', { level: 2, name: /^Week of / })).toBeVisible();
  });

  test('a Kitchen tab appears within 30 seconds', async () => {
    await giveManagerAccess(manager, kitchenId, departmentAccessLevel.view);
    await fastForwardOnceApiIsIdle(page, 31_000);
    await expect(page.getByRole('tab', { name: /^Kitchen/ })).toBeVisible();
  });

  test('Next Week stays on the Bar', async () => {
    await goToWeek(page, { link: 'Next Week', weekStart: nextWeek });
    await expect(page).toHaveURL(new RegExp(`department=${barId}`));
  });
});

test.describe.serial('when the Owner archives a Department while a Manager is on its Rota', () => {
  let terraceId: string;

  let manager: Owner;

  test.beforeAll(async () => {
    terraceId = (await addDepartment(owner, venueId, { name: 'Terrace' })).id;
    manager = await openPageForNewManagerOf([kitchenId, terraceId]);
    await logIn(page, manager, venueName);
  });

  test('its tab shows its Rota', async () => {
    await page.getByRole('tab', { name: /^Terrace/ }).click();
    await expect(page).toHaveURL(new RegExp(`department=${terraceId}`));
  });

  test('archiving it leaves it named within 30 seconds', async () => {
    expect((await owner.api.post(`/api/venues/${venueId}/departments/${terraceId}/archive`)).status()).toBe(204);
    await giveManagerAccess(manager, barId, departmentAccessLevel.view);
    await fastForwardOnceApiIsIdle(page, 31_000);
    await expect(page.getByRole('tab', { name: /^Bar/ })).toBeVisible();
    await expect(page.getByRole('tab', { name: /^Terrace/, selected: true })).toBeVisible();
  });

  test('its Rota still answers', async () => {
    await expect(page).toHaveURL(new RegExp(`department=${terraceId}`));
    await expect(page.getByRole('heading', { level: 2, name: /^Week of / })).toBeVisible();
    await expect(page.getByText("We couldn't find this page")).toHaveCount(0);
  });

  test('leaving it for the Kitchen loses its tab', async () => {
    await page.getByRole('tab', { name: /^Kitchen/ }).click();
    await expect(page.getByRole('tab', { name: /^Terrace/ })).toHaveCount(0);
  });
});

test.describe.serial('when all access goes and the page to send them to cannot be worked out', () => {
  let manager: Owner;

  test.beforeAll(async () => {
    manager = await openPageForNewManagerOf([kitchenId, barId]);
    await logIn(page, manager, venueName);
    await expect(page.getByRole('tab', { name: /^Kitchen/ })).toBeVisible();
  });

  test('losing all access says the page did not load', async ({ browserName }, testInfo) => {
    await page.route('**/api/venues', (route) => route.fulfill({ status: 400, json: { code: 'invalid_request' } }));
    await removeManagerAccess(manager);
    await fastForwardOnceApiIsIdle(page, 31_000);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText("This page didn't load");
    await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
    await screenshotCloseUp(page.locator('body'), { name: 'page-load-error-whole-page', browserName, testInfo });
  });

  test('Try again reaches the waiting page once it can be worked out', async () => {
    await page.unroute('**/api/venues');
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(`You manage ${venueName}`);
  });
});

test.describe.serial("when a Manager's only Department is taken away just before they change Week", () => {
  let manager: Owner;

  test.beforeAll(async () => {
    const grill = await addDepartment(owner, venueId, { name: 'Grill' });
    manager = await openPageForNewManagerOf([grill.id]);
    await logIn(page, manager, venueName);
    await expect(page.getByRole('heading', { level: 2, name: /^Week of / })).toBeVisible();
  });

  test('Next Week reaches the waiting page', async () => {
    await removeManagerAccess(manager);
    await clickWeekLinkWithoutWaiting(page, { link: 'Next Week' });
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(`You manage ${venueName}`);
  });
});

test.describe.serial('when the Department being shown is taken away just before a Week change', () => {
  let manager: Owner;
  let cafeId: string;

  test.beforeAll(async () => {
    cafeId = (await addDepartment(owner, venueId, { name: 'Cafe' })).id;
    manager = await openPageForNewManagerOf([kitchenId, cafeId]);
    await logIn(page, manager, venueName);
    await expect(page.getByRole('heading', { level: 2, name: /^Week of / })).toBeVisible();
  });

  test('its tab shows its Rota', async () => {
    await page.getByRole('tab', { name: /^Cafe/ }).click();
    await expect(page).toHaveURL(new RegExp(`department=${cafeId}`));
  });

  test('Next Week leaves the Rota of the Cafe', async () => {
    await removeManagerAccessTo(manager, cafeId);
    await clickWeekLinkWithoutWaiting(page, { link: 'Next Week' });
    await expect(page).toHaveURL(rotaOfNoNamedDepartmentUrl);
  });

  test('it shows a Rota', async () => {
    await expect(page.getByRole('heading', { level: 2, name: /^Week of / })).toBeVisible();
    await expect(page.getByText("We couldn't find this page")).toHaveCount(0);
  });
});

test.describe.serial("when the Owner archives a Manager's only Department and the list has refreshed", () => {
  let passId: string;

  test.beforeAll(async () => {
    passId = (await addDepartment(owner, venueId, { name: 'Pass' })).id;
    const manager = await openPageForNewManagerOf([passId]);
    await logIn(page, manager, venueName);
    await expect(page.getByRole('heading', { level: 2, name: /^Week of / })).toBeVisible();
    expect((await owner.api.post(`/api/venues/${venueId}/departments/${passId}/archive`)).status()).toBe(204);
    await fastForwardOnceApiIsIdle(page, 31_000);
  });

  test('Next Week still shows its Rota', async () => {
    await goToWeek(page, { link: 'Next Week', weekStart: nextWeek });
    await expect(page).toHaveURL(new RegExp(`department=${passId}`));
  });
});

async function openPageForNewManagerOf(departmentIds: string[]) {
  const manager = await signUpManager({ baseURL: owner.baseURL, venueId });
  managers.push(manager);
  for (const departmentId of departmentIds) {
    await giveManagerAccess(manager, departmentId, departmentAccessLevel.view);
  }
  await page.context().close();
  page = await openJourneyPage(browser);
  return manager;
}
