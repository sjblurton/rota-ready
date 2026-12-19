import { expect, test, type Page } from '@playwright/test';
import { openJourneyPage, screenshotCloseUp, screenshotStep } from './journey-page';
import { addDepartment, createVenue, logIn, putVenueOnPlan, signUpManager, signUpOwner, type Owner } from './seed';

const venueName = 'The Rose & Crown';

test.describe.serial("The Owner changes and removes a Manager's access on the Settings tab", () => {
  let page: Page;
  let owner: Owner;
  let manager: Owner;
  let venueId: string;

  function managersCard() {
    return page.getByRole('heading', { name: 'Managers', level: 2 }).locator('xpath=ancestor::*[@data-slot="card"][1]');
  }

  function managerRow() {
    return page.getByRole('group', { name: manager.email });
  }

  async function openManagersCard() {
    await page.goto(`/venues/${venueId}`);
    await expect(page.getByRole('heading', { name: 'Managers', level: 2 })).toBeVisible();
  }

  async function accessInManagersApi() {
    const managers = (await (await owner.api.get(`/api/venues/${venueId}/managers`)).json()) as {
      email: string;
      access: { level: string }[];
    }[];
    return managers.map(({ email, access }) => [email, access.map(({ level }) => level)]);
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    venueId = (await createVenue(owner, { name: venueName, timeZone: 'Europe/London' })).id;
    page = await openJourneyPage(browser);
    await logIn(page, owner, venueName);
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
    await manager?.api.dispose();
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, browserName, testInfo);
  });

  test('is told Managers are part of Pro while the Venue is on Free', async () => {
    await openManagersCard();
    await expect(page.getByText('Managers are part of Pro. Upgrade to Pro to give people')).toBeVisible();
    await expect(managersCard().getByRole('list')).toHaveCount(0);
  });

  test('sees that there are no Managers yet on Pro, with no button that does nothing', async () => {
    await putVenueOnPlan(venueId, 'pro');
    await openManagersCard();
    await expect(page.getByText("You haven't got any Managers yet.")).toBeVisible();
    await expect(managersCard().getByRole('button')).toHaveCount(0);
  });

  test('sees a Manager with a single choice, without Department names, and sets it', async ({ baseURL }) => {
    manager = await signUpManager(baseURL, venueId);
    await openManagersCard();
    await expect(managerRow().getByText('Access', { exact: true })).toBeVisible();
    const access = managerRow().getByLabel('Access');
    await expect(access).toHaveValue('none');
    await access.selectOption('edit');
    await expect(access).toBeEnabled();
    expect(await accessInManagersApi()).toEqual([[manager.email, ['edit']]]);
    await page.reload();
    await expect(managerRow().getByLabel('Access')).toHaveValue('edit');
  });

  test('sets access for each Department once there are two', async () => {
    await addDepartment(owner, venueId, { name: 'Bar', currentDepartmentName: 'Kitchen' });
    await openManagersCard();
    await expect(managerRow().getByText('Access', { exact: true })).toHaveCount(0);
    await expect(managerRow().getByLabel('Kitchen')).toHaveValue('edit');
    await expect(managerRow().getByLabel('Bar')).toHaveValue('none');
    await managerRow().getByLabel('Bar').selectOption('view');
    await managerRow().getByLabel('Kitchen').selectOption('none');
    await expect(managerRow().getByLabel('Kitchen')).toBeEnabled();
    expect(await accessInManagersApi()).toEqual([[manager.email, ['view']]]);
  });

  test('fits a phone screen without scrolling sideways', async ({ browserName }, testInfo) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openManagersCard();
    await expect(managerRow().getByLabel('Bar')).toBeVisible();
    const scrollsSideways = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(scrollsSideways).toBe(false);
    await screenshotCloseUp(managersCard(), 'managers-card-phone', browserName, testInfo);
    await page.setViewportSize({ width: 1280, height: 720 });
  });

  test('a Manager gets a 404 from the Manager routes', async () => {
    const response = await manager.api.get(`/api/venues/${venueId}/managers`);
    expect(response.status()).toBe(404);
  });

  test('removes the Manager after confirming, and they can no longer open the Venue', async ({
    browserName,
  }, testInfo) => {
    await openManagersCard();
    await managerRow()
      .getByRole('button', { name: `Remove ${manager.email}` })
      .click();
    await expect(page.getByText(`Remove ${manager.email}?`)).toBeVisible();
    await screenshotCloseUp(managersCard(), 'remove-manager', browserName, testInfo);
    await managersCard().getByRole('button', { name: 'Remove', exact: true }).click();
    await expect(page.getByText("You haven't got any Managers yet.")).toBeVisible();
    expect(await accessInManagersApi()).toEqual([]);
    expect((await manager.api.get(`/api/venues/${venueId}`)).status()).toBe(404);
    expect(await (await manager.api.get('/api/venues')).json()).toEqual([]);
  });

  test('sends a removed Manager to set up a Venue of their own at their next login', async ({ browser }) => {
    const managerPage = await openJourneyPage(browser);
    await managerPage.goto('/login');
    await managerPage.getByLabel('Email').fill(manager.email);
    await managerPage.getByLabel('Password').fill(manager.password);
    await managerPage.getByRole('button', { name: 'Log in' }).click();
    await expect(managerPage.getByRole('heading', { level: 1, name: 'Set up your venue' })).toBeVisible({
      timeout: 15_000,
    });
    await managerPage.close();
  });

  test('keeps the Owner in the Venue, with the Staff and Rota tabs', async () => {
    await page.goto(`/venues/${venueId}`);
    await expect(page.getByRole('tab', { name: 'Rota' })).toBeVisible();
  });
});
