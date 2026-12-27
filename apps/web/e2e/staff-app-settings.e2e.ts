import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { openPageIn, phoneOptions, screenshotCloseUp, screenshotStep } from './journey-page';
import { resizeWindow } from './resize-window';
import { addRole, addStaffMember, createVenue, logIn, signUpOwner, staffLinkOf, type Owner } from './seed';

const IPHONE_USER_AGENT =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';

test.describe.serial('The Owner changes the staff app', () => {
  let context: BrowserContext;
  let page: Page;
  let owner: Owner;
  let staffLink: string;

  function settingsLine() {
    return page.getByRole('list', { name: 'Settings' }).getByRole('button', { name: /^Staff app/ });
  }

  function dialog() {
    return page.getByRole('dialog', { name: 'Staff app', exact: true });
  }

  function iconWith(letters: string) {
    return page.getByRole('img', { name: `App icon with the letters ${letters}` });
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: 'The Red Lion', timeZone: 'Europe/London' });
    const role = await addRole(owner, { venueId: venue.id, name: 'Floor' });
    const sam = await addStaffMember(owner, venue.id, { name: 'Sam Jones', roleId: role.id });
    staffLink = await staffLinkOf(owner, { venueId: venue.id, staffMemberId: sam.id });
    context = await browser.newContext({ ...phoneOptions(browser), userAgent: IPHONE_USER_AGENT });
    page = await openPageIn(context);
    await logIn(page, owner, 'The Red Lion');
    await page.goto(`/venues/${venue.id}`);
    await page.getByRole('tab', { name: 'Settings' }).click();
  });

  test.afterAll(async () => {
    await context.close();
    await owner.api.dispose();
  });

  test('starts from the Venue name, beside a picture of the icon', async ({ browserName }, testInfo) => {
    await expect(settingsLine()).toContainText('The Red Lion, RL');
    await screenshotStep(page, { browserName, testInfo, name: 'menu', viewportOnly: true });
    await settingsLine().click();
    await expect(dialog().getByLabel('App letters')).toHaveValue('RL');
    await expect(dialog().getByLabel('App name')).toHaveValue('The Red Lion');
    await expect(iconWith('RL')).toBeVisible();
    await expect(dialog()).toContainText('Phones that already have the app may keep the old ones.');
    await screenshotStep(page, { browserName, testInfo, name: 'form', viewportOnly: true });
    await screenshotCloseUp(dialog(), { name: 'form', browserName, testInfo });
  });

  test('refuses letters and a name that are too long', async ({ browserName }, testInfo) => {
    await dialog().getByLabel('App letters').fill('RLN');
    await dialog().getByLabel('App name').fill('The Red Lions');
    await dialog().getByRole('button', { name: 'Save' }).click();
    await expect(dialog()).toContainText('Use one or two characters.');
    await expect(dialog()).toContainText('Use up to 12 characters.');
    await screenshotStep(page, { browserName, testInfo, name: 'too-long', viewportOnly: true });
  });

  test('saves new ones, and the icon follows the letters while typing', async () => {
    await dialog().getByLabel('App letters').fill('L');
    await expect(iconWith('L')).toBeVisible();
    await dialog().getByLabel('App name').fill('Lion Staff');
    await dialog().getByRole('button', { name: 'Save' }).click();
    await expect(dialog()).toHaveCount(0);
    await expect(settingsLine()).toContainText('Lion Staff, L');
  });

  test('shows the same in a Staff app card on a computer', async ({ browserName }, testInfo) => {
    await resizeWindow(page, { width: 1280, height: 800 });
    const card = page.locator('[data-slot="card"]').filter({ has: page.getByRole('heading', { name: 'Staff app' }) });
    await expect(card.getByLabel('App letters')).toHaveValue('L');
    await expect(card.getByLabel('App name')).toHaveValue('Lion Staff');
    await expect(card.getByRole('button', { name: 'Save staff app' })).toBeVisible();
    await screenshotStep(page, { browserName, testInfo, name: 'computer' });
    await screenshotCloseUp(card, { name: 'card', browserName, testInfo });
    await resizeWindow(page, { width: 390, height: 844 });
  });

  test('gives a new install the new name and icon', async () => {
    await page.goto(staffLink);
    await expect(page.locator('meta[name="apple-mobile-web-app-title"]')).toHaveAttribute('content', 'Lion Staff');
    await expect(page.getByRole('region', { name: 'Your Shifts, one tap away' })).toContainText('as Lion Staff.');
  });
});
