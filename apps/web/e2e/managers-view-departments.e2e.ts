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

function departmentTab(onPage: Page, name: string) {
  return onPage.getByRole('tab', { name: new RegExp(`^${name}`) });
}

function weekHeading(onPage: Page) {
  return onPage.getByRole('heading', { level: 2, name: /^Week of / });
}

function pageHeading(onPage: Page) {
  return onPage.getByRole('heading', { level: 1 });
}

function notFoundMessage(onPage: Page) {
  return onPage.getByText("We couldn't find this page");
}

async function submitLogin(onPage: Page, who: Owner) {
  await onPage.goto('/login');
  await onPage.getByLabel('Email').fill(who.email);
  await onPage.getByLabel('Password').fill(who.password);
  await onPage.getByRole('button', { name: 'Log in' }).click();
}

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
    await submitLogin(page, manager);
    await page.waitForURL(/\/rota\//);
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo });
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
    await manager.api.dispose();
  });

  async function archiveAsOwner(departmentId: string) {
    const archived = await owner.api.post(`/api/venues/${venueId}/departments/${departmentId}/archive`);
    expect(archived.status()).toBe(204);
  }

  test('lands on the Rota with a tab for each Department', async () => {
    await expect(departmentTab(page, 'Kitchen')).toBeVisible({ timeout: 15_000 });
    await expect(departmentTab(page, 'Bar')).toBeVisible();
  });

  test.describe('when the Owner takes their access to the Bar away', () => {
    test.beforeAll(async () => {
      await expect(departmentTab(page, 'Bar')).toBeVisible();
      await removeManagerAccessTo(manager, bar.id);
      await fastForwardOnceApiIsIdle(page, 31_000);
    });

    test('loses the Bar tab within 30 seconds', async () => {
      await expect(departmentTab(page, 'Bar')).toHaveCount(0);
    });

    test.describe('when the Owner gives it back', () => {
      test.beforeAll(async () => {
        await expect(departmentTab(page, 'Bar')).toHaveCount(0);
        await giveManagerAccess(manager, bar.id, 'view');
        await fastForwardOnceApiIsIdle(page, 31_000);
      });

      test('gains the Bar tab within 30 seconds', async () => {
        await expect(departmentTab(page, 'Bar')).toBeVisible();
      });
    });
  });

  test.describe('when they leave the Bar for Help, lose access to it, and go back', () => {
    test.beforeAll(async () => {
      await departmentTab(page, 'Bar').click();
      await expect(page).toHaveURL(new RegExp(`department=${bar.id}`));
      await page.getByRole('banner').getByRole('link', { name: 'Help' }).click();
      await expect(page.getByRole('heading', { level: 1, name: 'Getting started' })).toBeVisible();
      await removeManagerAccessTo(manager, bar.id);
      await fastForwardOnceApiIsIdle(page, 3000);
      await page.goBack();
    });

    test.afterAll(async () => {
      await giveManagerAccess(manager, bar.id, 'view');
    });

    test("is taken to the Department they can still view, not to a page that can't be found", async () => {
      await expect(weekHeading(page)).toBeVisible();
      await expect(page).not.toHaveURL(new RegExp(bar.id));
      await expect(notFoundMessage(page)).toHaveCount(0);
    });
  });

  test.describe('when another Manager, on the Bar, is given the Kitchen too', () => {
    let barManager: Owner;
    let barPage: Page;

    test.beforeAll(async ({ browser, baseURL }) => {
      barManager = await signUpManager({ baseURL, venueId });
      barPage = await openJourneyPage(browser);
      await giveManagerAccess(barManager, bar.id, 'view');
      await submitLogin(barPage, barManager);
      await expect(weekHeading(barPage)).toBeVisible({ timeout: 15_000 });
      await giveManagerAccess(barManager, kitchen.id, 'view');
      await fastForwardOnceApiIsIdle(barPage, 31_000);
    });

    test.afterAll(async () => {
      await barPage.close();
      await barManager.api.dispose();
    });

    test('gains the Kitchen tab within 30 seconds', async () => {
      await expect(departmentTab(barPage, 'Kitchen')).toBeVisible();
    });

    test.describe('when they move to another Week', () => {
      test.beforeAll(async () => {
        await expect(departmentTab(barPage, 'Kitchen')).toBeVisible();
        await goToWeek(barPage, { link: 'Next Week', weekStart: nextWeek });
      });

      test('stays on the Bar', async () => {
        await expect(barPage).toHaveURL(new RegExp(`department=${bar.id}`));
      });
    });
  });

  test.describe('when the Owner archives the Bar while they are on its Rota', () => {
    test.beforeAll(async () => {
      await fastForwardOnceApiIsIdle(page, 31_000);
      await departmentTab(page, 'Bar').click();
      await expect(page).toHaveURL(new RegExp(`department=${bar.id}`));
      await archiveAsOwner(bar.id);
      await fastForwardOnceApiIsIdle(page, 31_000);
    });

    test('loses the Bar tab, but stays on its Rota, which still answers', async () => {
      await expect(departmentTab(page, 'Bar')).toHaveCount(0);
      await expect(page).toHaveURL(new RegExp(`department=${bar.id}`));
      await expect(weekHeading(page)).toBeVisible();
      await expect(notFoundMessage(page)).toHaveCount(0);
    });
  });

  test.describe('when all their access goes and the page to send them to cannot be worked out', () => {
    test.beforeAll(async () => {
      await page.route('**/api/venues', (route) => route.fulfill({ status: 400, json: { code: 'invalid_request' } }));
      await removeManagerAccess(manager);
      await fastForwardOnceApiIsIdle(page, 31_000);
    });

    test.afterAll(async () => {
      await page.unroute('**/api/venues');
    });

    test('is told the page did not load, with Try again, never an empty page', async ({ browserName }, testInfo) => {
      await expect(pageHeading(page)).toHaveText("This page didn't load");
      await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
      await screenshotCloseUp(page.locator('body'), { name: 'page-load-error-whole-page', browserName, testInfo });
    });

    test.describe('when it can be worked out again and they press Try again', () => {
      test.beforeAll(async () => {
        await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
        await page.unroute('**/api/venues');
        await page.getByRole('button', { name: 'Try again' }).click();
      });

      test('reaches the waiting page', async () => {
        await expect(pageHeading(page)).toHaveText(`You manage ${venueName}`);
      });
    });
  });

  test.describe('when another Manager changes Week before the 30-second refresh', () => {
    let other: Owner;
    let otherPage: Page;

    async function signUpAndOpen(browser: Browser, baseURL: string | undefined) {
      other = await signUpManager({ baseURL, venueId });
      otherPage = await openJourneyPage(browser);
    }

    async function logInToRota() {
      await submitLogin(otherPage, other);
      await expect(weekHeading(otherPage)).toBeVisible({ timeout: 15_000 });
    }

    async function closeAndDispose() {
      await otherPage.close();
      await other.api.dispose();
    }

    test.describe('when their only Department has been taken away', () => {
      test.beforeAll(async ({ browser, baseURL }) => {
        await signUpAndOpen(browser, baseURL);
        const grill = await addDepartment(owner, venueId, { name: 'Grill' });
        await giveManagerAccess(other, grill.id, 'view');
        await logInToRota();
        await removeManagerAccess(other);
        await clickWeekLinkWithoutWaiting(otherPage, { link: 'Next Week' });
      });

      test.afterAll(closeAndDispose);

      test('reaches the waiting page', async () => {
        await expect(pageHeading(otherPage)).toHaveText(`You manage ${venueName}`);
      });
    });

    test.describe('when the Department they are on has been taken away, and they still have the Kitchen', () => {
      let cafe: { id: string };

      test.beforeAll(async ({ browser, baseURL }) => {
        await signUpAndOpen(browser, baseURL);
        cafe = await addDepartment(owner, venueId, { name: 'Cafe' });
        await giveManagerAccess(other, kitchen.id, 'view');
        await giveManagerAccess(other, cafe.id, 'view');
        await logInToRota();
        await departmentTab(otherPage, 'Cafe').click();
        await expect(otherPage).toHaveURL(new RegExp(`department=${cafe.id}`));
        await removeManagerAccessTo(other, cafe.id);
        await clickWeekLinkWithoutWaiting(otherPage, { link: 'Next Week' });
      });

      test.afterAll(closeAndDispose);

      test("reaches the Rota of the Department they still have, not a page that can't be found", async () => {
        await expect(weekHeading(otherPage)).toBeVisible();
        await expect(otherPage).not.toHaveURL(new RegExp(cafe.id));
        await expect(notFoundMessage(otherPage)).toHaveCount(0);
      });
    });

    test.describe('when the Owner has archived their only Department and the list has refreshed', () => {
      let pass: { id: string };

      test.beforeAll(async ({ browser, baseURL }) => {
        await signUpAndOpen(browser, baseURL);
        pass = await addDepartment(owner, venueId, { name: 'Pass' });
        await giveManagerAccess(other, pass.id, 'view');
        await logInToRota();
        await archiveAsOwner(pass.id);
        await fastForwardOnceApiIsIdle(otherPage, 31_000);
        await goToWeek(otherPage, { link: 'Next Week', weekStart: nextWeek });
      });

      test.afterAll(closeAndDispose);

      test('still sees its Rota on the new Week', async () => {
        await expect(otherPage).toHaveURL(new RegExp(`department=${pass.id}`));
      });
    });
  });
});
