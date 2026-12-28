import { addDays, departmentListSchema, weekStartOf } from '@rota-ready/shared';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { fastForwardOnceApiIsIdle, openJourneyPage, screenshotCloseUp, screenshotStep } from './journey-page';
import {
  addDepartment,
  clickWeekLinkWithoutWaiting,
  createVenue,
  giveManagerAccess,
  goToWeek,
  putVenueOnPlan,
  removeManagerAccess,
  removeManagerAccessTo,
  signUpManager,
  signUpOwner,
  type Owner,
} from './seed';

const venueName = 'The Rose & Crown';
const timeZone = 'Europe/London';

test.describe.serial('A Manager who can view two Departments', () => {
  let page: Page;
  let owner: Owner;
  let manager: Owner;
  let venueId: string;
  let kitchen: { id: string };
  let bar: { id: string };
  let nextWeek: string;

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    venueId = (await createVenue(owner, { name: venueName, timeZone })).id;
    await putVenueOnPlan(venueId, 'pro');
    const today = new Date((await owner.api.get('/api/health')).headers().date ?? '');
    nextWeek = addDays(weekStartOf(today, timeZone), 7);
    bar = await addDepartment(owner, venueId, { name: 'Bar', currentDepartmentName: 'Kitchen' });
    const departments = departmentListSchema.parse(
      await (await owner.api.get(`/api/venues/${venueId}/departments`)).json(),
    );
    const found = departments.find(({ name }) => name === 'Kitchen');
    if (!found) {
      throw new Error('No Kitchen');
    }
    kitchen = found;
    manager = await signUpManager({ baseURL, venueId });
    await giveManagerAccess(manager, kitchen.id, 'view');
    await giveManagerAccess(manager, bar.id, 'view');
    page = await openJourneyPage(browser);
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo });
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
    await manager.api.dispose();
  });

  test('lands on the Rota with a tab for each Department they can view', async () => {
    await page.goto('/login');
    await page.getByLabel('Email').fill(manager.email);
    await page.getByLabel('Password').fill(manager.password);
    await page.getByRole('button', { name: 'Log in' }).click();
    await expect(page.getByRole('tab', { name: /^Kitchen/ })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole('tab', { name: /^Bar/ })).toBeVisible();
  });

  test('loses the tab of a Department it loses access to, and gains one it is given, within 30 seconds', async () => {
    await removeManagerAccessTo(manager, bar.id);
    await fastForwardOnceApiIsIdle(page, 31_000);
    await expect(page.getByRole('tab', { name: /^Bar/ })).toHaveCount(0);
    await giveManagerAccess(manager, bar.id, 'view');
    await fastForwardOnceApiIsIdle(page, 31_000);
    await expect(page.getByRole('tab', { name: /^Bar/ })).toBeVisible();
  });

  test('is taken to the Department they can still view when coming back to one they lost access to while away from the Rota', async () => {
    await page.getByRole('tab', { name: /^Bar/ }).click();
    await expect(page).toHaveURL(new RegExp(`department=${bar.id}`));
    await page.getByRole('banner').getByRole('link', { name: 'Help' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Getting started' })).toBeVisible();
    await removeManagerAccessTo(manager, bar.id);
    await fastForwardOnceApiIsIdle(page, 3000);
    await page.goBack();
    await expect(page.getByRole('heading', { level: 2, name: /^Week of / })).toBeVisible();
    await expect(page).not.toHaveURL(new RegExp(bar.id));
    await expect(page.getByText("We couldn't find this page")).toHaveCount(0);
  });

  test('stays on the Department being shown when moving to another Week, even when another one is given', async ({
    browser,
    baseURL,
  }) => {
    const kitchenOnly = await signUpManager({ baseURL, venueId });
    const barOnlyPage = await openJourneyPage(browser);
    await giveManagerAccess(kitchenOnly, bar.id, 'view');
    await barOnlyPage.goto('/login');
    await barOnlyPage.getByLabel('Email').fill(kitchenOnly.email);
    await barOnlyPage.getByLabel('Password').fill(kitchenOnly.password);
    await barOnlyPage.getByRole('button', { name: 'Log in' }).click();
    await expect(barOnlyPage.getByRole('heading', { level: 2, name: /^Week of / })).toBeVisible({ timeout: 15_000 });
    await giveManagerAccess(kitchenOnly, kitchen.id, 'view');
    await fastForwardOnceApiIsIdle(barOnlyPage, 31_000);
    await expect(barOnlyPage.getByRole('tab', { name: /^Kitchen/ })).toBeVisible();
    await goToWeek(barOnlyPage, { link: 'Next Week', weekStart: nextWeek });
    await expect(barOnlyPage).toHaveURL(new RegExp(`department=${bar.id}`));
    await barOnlyPage.close();
    await kitchenOnly.api.dispose();
  });

  test('stays on the Rota of a Department the Owner archives, since the Rota still answers', async () => {
    await giveManagerAccess(manager, bar.id, 'view');
    await fastForwardOnceApiIsIdle(page, 31_000);
    await page.getByRole('tab', { name: /^Bar/ }).click();
    await expect(page).toHaveURL(new RegExp(`department=${bar.id}`));
    expect((await owner.api.post(`/api/venues/${venueId}/departments/${bar.id}/archive`)).status()).toBe(204);
    await fastForwardOnceApiIsIdle(page, 31_000);
    await expect(page.getByRole('tab', { name: /^Bar/ })).toHaveCount(0);
    await expect(page).toHaveURL(new RegExp(`department=${bar.id}`));
    await expect(page.getByRole('heading', { level: 2, name: /^Week of / })).toBeVisible();
    await expect(page.getByText("We couldn't find this page")).toHaveCount(0);
  });

  test('sees the load error with Try again, never an empty page, when the landing cannot be worked out, then reaches the waiting page', async ({
    browserName,
  }, testInfo) => {
    await page.route('**/api/venues', (route) => route.fulfill({ status: 400, json: { code: 'invalid_request' } }));
    await removeManagerAccess(manager);
    await fastForwardOnceApiIsIdle(page, 31_000);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText("This page didn't load");
    await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
    await screenshotCloseUp(page.locator('body'), { name: 'page-load-error-whole-page', browserName, testInfo });
    await page.unroute('**/api/venues');
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(`You manage ${venueName}`);
  });

  test.describe('and clicks to another Week before the 30-second refresh', () => {
    let browser: Browser;
    let baseURL: string | undefined;
    let other: Owner;
    let otherPage: Page;

    test.beforeEach(async ({ browser: launched, baseURL: base }) => {
      browser = launched;
      baseURL = base;
      other = await signUpManager({ baseURL, venueId });
      otherPage = await openJourneyPage(browser);
    });

    test.afterEach(async () => {
      await otherPage.close();
      await other.api.dispose();
    });

    async function logInAndOpen(tab: RegExp | null) {
      await otherPage.goto('/login');
      await otherPage.getByLabel('Email').fill(other.email);
      await otherPage.getByLabel('Password').fill(other.password);
      await otherPage.getByRole('button', { name: 'Log in' }).click();
      await expect(otherPage.getByRole('heading', { level: 2, name: /^Week of / })).toBeVisible({ timeout: 15_000 });
      if (tab) {
        await otherPage.getByRole('tab', { name: tab }).click();
      }
    }

    test('reaches the waiting page when access to their only Department is gone', async () => {
      const grill = await addDepartment(owner, venueId, { name: 'Grill' });
      await giveManagerAccess(other, grill.id, 'view');
      await logInAndOpen(null);
      await removeManagerAccess(other);
      await clickWeekLinkWithoutWaiting(otherPage, { link: 'Next Week' });
      await expect(otherPage.getByRole('heading', { level: 1 })).toHaveText(`You manage ${venueName}`);
    });

    test('reaches the Rota of the Department they still have when another is gone', async () => {
      const cafe = await addDepartment(owner, venueId, { name: 'Cafe' });
      await giveManagerAccess(other, kitchen.id, 'view');
      await giveManagerAccess(other, cafe.id, 'view');
      await logInAndOpen(/^Cafe/);
      await expect(otherPage).toHaveURL(new RegExp(`department=${cafe.id}`));
      await removeManagerAccessTo(other, cafe.id);
      await clickWeekLinkWithoutWaiting(otherPage, { link: 'Next Week' });
      await expect(otherPage.getByRole('heading', { level: 2, name: /^Week of / })).toBeVisible();
      await expect(otherPage).not.toHaveURL(new RegExp(cafe.id));
      await expect(otherPage.getByText("We couldn't find this page")).toHaveCount(0);
    });

    test('still sees the Rota of their only Department after the Owner archives it and the list refreshes', async () => {
      const pass = await addDepartment(owner, venueId, { name: 'Pass' });
      await giveManagerAccess(other, pass.id, 'view');
      await logInAndOpen(null);
      expect((await owner.api.post(`/api/venues/${venueId}/departments/${pass.id}/archive`)).status()).toBe(204);
      await fastForwardOnceApiIsIdle(otherPage, 31_000);
      await goToWeek(otherPage, { link: 'Next Week', weekStart: nextWeek });
      await expect(otherPage).toHaveURL(new RegExp(`department=${pass.id}`));
    });
  });
});
