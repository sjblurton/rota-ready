import { expect, test, type Page } from '@playwright/test';
import { fastForwardOnceApiIsIdle, openJourneyPage, screenshotStep } from './journey-page';
import { createVenue, logIn, signUpOwner, type Owner } from './seed';

const venueName = 'The Wheatsheaf';

test.describe.serial('when the Owner double-clicks to add a Role in the Role picker', () => {
  let owner: Owner;
  let page: Page;

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    await createVenue(owner, { name: venueName, timeZone: 'Europe/London' });
    page = await openJourneyPage(browser);
    await logIn(page, owner, venueName);
    await page.getByRole('tab', { name: 'Staff' }).click();
    await page.getByRole('combobox', { name: 'Role', exact: true }).click();
    await page.getByPlaceholder('Find or add a Role').fill('Pastry');
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo });
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test('the Role is chosen', async () => {
    await page.getByRole('option', { name: 'Add "Pastry"' }).dblclick();
    await expect(page.getByRole('combobox', { name: 'Role', exact: true })).toHaveText('Pastry');
  });

  test('nothing says the name is taken', async () => {
    await fastForwardOnceApiIsIdle(page, 0);
    await expect(page.getByText('This Venue already has a Role with that name.')).toHaveCount(0, { timeout: 1 });
  });
});
