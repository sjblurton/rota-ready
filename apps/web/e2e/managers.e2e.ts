import { expect, test, type Page } from '@playwright/test';
import { openJourneyPage, screenshotStep } from './journey-page';
import { createVenue, putVenueOnPlan, signUpManager, signUpOwner, type Owner } from './seed';

const venueName = 'The Rose & Crown';

test.describe.serial('A Manager who has not been given any access', () => {
  let page: Page;
  let owner: Owner;
  let manager: Owner;
  let venueId: string;

  async function logInAsManager() {
    await page.goto('/login');
    await page.getByLabel('Email').fill(manager.email);
    await page.getByLabel('Password').fill(manager.password);
    await page.getByRole('button', { name: 'Log in' }).click();
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone: 'Europe/London' });
    venueId = venue.id;
    await putVenueOnPlan(venueId, 'pro');
    manager = await signUpManager(baseURL, venueId);
    page = await openJourneyPage(browser);
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
    await manager.api.dispose();
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, browserName, testInfo);
  });

  test('is told to ask the Owner after logging in, not asked to name a Venue', async () => {
    await logInAsManager();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(`You manage ${venueName}`, { timeout: 15_000 });
    await expect(page.getByText("The Owner hasn't given you access to any Department yet.")).toBeVisible();
    await expect(page.getByText('Ask the Owner to give you access to a Department, then log in again.')).toBeVisible();
    await expect(page.getByText(/move .* to Pro/)).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Create venue' })).toHaveCount(0);
  });

  test("can't open the Venue by its address: it shows the same not-found message an outsider gets, and Go to home returns to the message", async () => {
    await page.goto(`/venues/${venueId}`);
    await expect(page.getByText("We couldn't find what you were looking for.")).toBeVisible();
    await expect(page.getByRole('tab', { name: 'Rota' })).toHaveCount(0);
    await page.getByRole('link', { name: 'Go to home' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(`You manage ${venueName}`);
  });

  test('is told the Venue is not on Pro while it is on Free', async () => {
    await putVenueOnPlan(venueId, 'free');
    await page.goto('/ask-the-owner');
    await expect(page.getByText(`${venueName} isn't on Pro, and Managers are part of Pro.`)).toBeVisible();
    await expect(
      page.getByText(
        `Ask the Owner to move ${venueName} to Pro, then log in again. Any access they have given you will be there.`,
      ),
    ).toBeVisible();
    await expect(page.getByText('give you access to a Department')).toHaveCount(0);
  });

  test('is told to ask the Owner for access, not that the Venue is not on Pro, while it is on Preview', async () => {
    await putVenueOnPlan(venueId, 'preview');
    await page.goto('/ask-the-owner');
    await expect(page.getByText("The Owner hasn't given you access to any Department yet.")).toBeVisible();
    await expect(page.getByText(/isn't on Pro/)).toHaveCount(0);
  });

  test('is not offered Upgrade to Pro in the header or on the Help page', async () => {
    await expect(page.getByRole('button', { name: 'Log out' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Upgrade to Pro' })).toHaveCount(0);
    await page.getByRole('banner').getByRole('link', { name: 'Help' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Getting started' })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Free and Pro' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Upgrade to Pro' })).toHaveCount(0);
  });

  test('still offers the Owner Upgrade to Pro in the header and on the Help page', async ({ browser }) => {
    const ownerPage = await openJourneyPage(browser);
    await ownerPage.goto('/login');
    await ownerPage.getByLabel('Email').fill(owner.email);
    await ownerPage.getByLabel('Password').fill(owner.password);
    await ownerPage.getByRole('button', { name: 'Log in' }).click();
    await expect(ownerPage.getByRole('heading', { level: 1 })).toHaveText(venueName, { timeout: 15_000 });
    await expect(ownerPage.getByRole('button', { name: 'Upgrade to Pro' })).toBeVisible();
    await ownerPage.getByRole('banner').getByRole('link', { name: 'Help' }).click();
    await expect(
      ownerPage.getByRole('region', { name: 'Free and Pro' }).getByRole('button', { name: 'Upgrade to Pro' }),
    ).toBeVisible();
    await ownerPage.close();
  });
});
