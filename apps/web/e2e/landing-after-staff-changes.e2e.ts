import { expect, test, type Page } from '@playwright/test';
import { openJourneyPage } from './journey-page';
import { addRole, createVenue, logIn, signUpOwner, type Owner } from './seed';

const venueName = 'The Rose & Crown';
const settingsUrl = /\/venues\/[^/]+$/;
const rotaWeekUrl = /\/venues\/[^/]+\/rota\/\d{4}-\d{2}-\d{2}$/;

test.describe.serial('Where the app name lands as Staff Members come and go', () => {
  let page: Page;
  let owner: Owner;

  function addForm() {
    return page.locator('form').filter({ has: page.getByRole('button', { name: 'Add staff member' }) });
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone: 'Europe/London' });
    await addRole(owner, { venueId: venue.id, name: 'Floor' });
    page = await openJourneyPage(browser);
    await logIn(page, owner, venueName);
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test('stays on Settings from the app name while the Venue has no Staff Member', async () => {
    await expect(page).toHaveURL(settingsUrl);
    await page.getByRole('tab', { name: 'Staff' }).click();
    await page.getByRole('link', { name: 'Rota Ready home' }).click();
    await expect(page).toHaveURL(settingsUrl);
  });

  test('lands on the Rota from the app name right after the first Staff Member is added', async () => {
    await page.getByRole('tab', { name: 'Staff' }).click();
    await addForm().getByLabel('Name').fill('Kit Quiet');
    await addForm().getByRole('combobox', { name: 'Role', exact: true }).click();
    await page.getByRole('option', { name: 'Floor', exact: true }).click();
    await addForm().getByRole('button', { name: 'Add staff member' }).click();
    await expect(page.getByRole('table', { name: 'Staff' }).getByRole('row', { name: /Kit Quiet/ })).toBeVisible();
    await page.getByRole('link', { name: 'Rota Ready home' }).click();
    await expect(page).toHaveURL(rotaWeekUrl);
  });

  test('lands on Settings from the app name right after the last Staff Member is archived', async () => {
    await page.getByRole('tab', { name: 'Staff' }).click();
    await page.getByRole('button', { name: 'Archive Kit Quiet' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Archive' }).click();
    await expect(page.getByRole('alertdialog')).toBeHidden();
    await expect(page.getByRole('table', { name: 'Staff' }).getByRole('row', { name: /Kit Quiet/ })).toHaveCount(0);
    await page.getByRole('link', { name: 'Rota Ready home' }).click();
    await expect(page).toHaveURL(settingsUrl);
  });
});
