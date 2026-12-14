import { expect, test, type Page } from '@playwright/test';
import { openJourneyPage, screenshotCloseUp, screenshotStep } from './journey-page';
import { createVenue, OWNER_PASSWORD, signInOwner, signUpOwner, type Owner } from './seed';

function operatorEmail() {
  const email = process.env.E2E_OPERATOR_EMAIL;
  if (!email) throw new Error('E2E_OPERATOR_EMAIL is not set by playwright.config.ts');
  return email;
}

async function theOperator(baseURL: string | undefined, isRetry: boolean) {
  const email = operatorEmail();
  if (isRetry) return signInOwner(baseURL, { email, password: OWNER_PASSWORD });
  return signUpOwner(baseURL, email);
}

async function logInAs(page: Page, owner: Owner) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(owner.email);
  await page.getByLabel('Password').fill(owner.password);
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page.getByRole('button', { name: 'Log out' })).toBeVisible({ timeout: 15_000 });
}

test.describe.serial('The Operator page', () => {
  let page: Page;

  test.beforeAll(async ({ browser }) => {
    page = await openJourneyPage(browser);
  });

  test.afterAll(async () => {
    await page.close();
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, browserName, testInfo);
  });

  test('shows an Owner the not-found screen at /operator', async ({ baseURL }) => {
    const owner = await signUpOwner(baseURL);
    await createVenue(owner, { name: 'The Rose & Crown', timeZone: 'Europe/London' });
    await logInAs(page, owner);
    await page.goto('/operator');
    await expect(page.getByText("We couldn't find what you were looking for.")).toBeVisible();
    await expect(page.getByRole('heading', { level: 1, name: 'Operator' })).toHaveCount(0);
  });

  test('shows the Operator the page with its three sections and the 90 days footer', async ({
    baseURL,
    browserName,
  }, testInfo) => {
    const operator = await theOperator(baseURL, testInfo.retry > 0);
    await page.getByRole('button', { name: 'Log out' }).click();
    await expect(page.getByRole('heading', { name: 'Log in' })).toBeVisible();
    await logInAs(page, operator);
    await page.goto('/operator');
    await expect(page.getByRole('heading', { level: 1, name: 'Operator' })).toBeVisible();
    for (const section of ['Errors', 'Usage', 'Venues']) {
      await expect(page.getByRole('heading', { level: 2, name: section })).toBeVisible();
    }
    await expect(page.getByText('Data is kept for 90 days.')).toBeVisible();
    await screenshotCloseUp(page.getByRole('main'), 'page', browserName, testInfo);
  });
});
