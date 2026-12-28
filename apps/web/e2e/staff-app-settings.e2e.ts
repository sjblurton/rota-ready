import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { openPageIn, phoneOptions, screenshotCloseUp, screenshotStep } from './journey-page';
import { resizeWindow } from './resize-window';
import { addRole, addStaffMember, createVenue, logIn, signUpOwner, staffLinkOf, type Owner } from './seed';

const IPHONE_USER_AGENT =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';

async function holdSaves(page: Page) {
  const held = Promise.withResolvers<undefined>();
  await page.route('**/staff-app', async (route) => {
    await held.promise;
    await route.continue();
  });
  return async () => {
    const saved = page.waitForResponse((response) => response.url().endsWith('/staff-app'));
    held.resolve(undefined);
    await saved;
    await page.unroute('**/staff-app');
  };
}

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
    await expect(settingsLine()).toContainText('Red Lion, RL');
    await screenshotStep(page, { browserName, testInfo, name: 'menu', viewportOnly: true });
    await settingsLine().click();
    await expect(dialog().getByLabel('App letters')).toHaveValue('RL');
    await expect(dialog().getByLabel('App name')).toHaveValue('Red Lion');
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

  test("can't be typed into on a phone while a save is running", async () => {
    await settingsLine().click();
    const release = await holdSaves(page);
    await dialog().getByRole('button', { name: 'Save' }).click();
    await expect(dialog().getByLabel('App letters')).not.toBeEditable();
    await expect(dialog().getByLabel('App name')).not.toBeEditable();
    await release();
    await expect(dialog()).toHaveCount(0);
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

test.describe.serial('The Owner renames the Venue with the Staff app card on screen', () => {
  let context: BrowserContext;
  let page: Page;
  let owner: Owner;
  let venueId: string;

  function card() {
    return page.locator('[data-slot="card"]').filter({ has: page.getByRole('heading', { name: 'Staff app' }) });
  }

  async function rename(venueName: string) {
    await page.getByLabel('Venue name').fill(venueName);
    await page.getByRole('button', { name: 'Save name' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(venueName);
  }

  async function renameElsewhere(name: string) {
    const response = await owner.api.patch(`/api/venues/${venueId}`, { data: { name } });
    expect(response.ok()).toBe(true);
  }

  async function saveStaffApp() {
    const saved = page.waitForResponse((response) => response.url().endsWith('/staff-app'));
    await card().getByRole('button', { name: 'Save staff app' }).click();
    await saved;
    await expect(card().getByRole('button', { name: 'Save staff app' })).toBeEnabled();
  }

  async function expectStaffApp({ letters, name }: { letters: string; name: string }) {
    await expect(card().getByLabel('App letters')).toHaveValue(letters);
    await expect(card().getByLabel('App name')).toHaveValue(name);
    await expect(card().getByRole('img', { name: `App icon with the letters ${letters}` })).toBeVisible();
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: 'The Red Lion', timeZone: 'Europe/London' });
    venueId = venue.id;
    context = await browser.newContext();
    page = await openPageIn(context);
    await logIn(page, owner, 'The Red Lion');
    await page.goto(`/venues/${venue.id}`);
    await page.getByRole('tab', { name: 'Settings' }).click();
  });

  test.afterAll(async () => {
    await context.close();
    await owner.api.dispose();
  });

  test('the card follows the new name', async () => {
    await expectStaffApp({ letters: 'RL', name: 'Red Lion' });
    await rename('The Old Mill');
    await expectStaffApp({ letters: 'OM', name: 'Old Mill' });
  });

  test('saving only new letters leaves the name following the Venue', async () => {
    await card().getByLabel('App letters').fill('M');
    await saveStaffApp();
    await rename('The Coach House');
    await expectStaffApp({ letters: 'M', name: 'Coach House' });
  });

  test('keeps what is typed and not saved, and follows a field typed back to what it was', async () => {
    await card().getByLabel('App letters').fill('QQ');
    await card().getByLabel('App name').fill('Something');
    await card().getByLabel('App name').fill('Coach House');
    await rename('The Red Lion');
    await expectStaffApp({ letters: 'QQ', name: 'Red Lion' });
  });

  test('goes back to the automatic ones when the fields are cleared and saved', async ({ browserName }, testInfo) => {
    await card().getByLabel('App letters').fill('Z');
    await card().getByLabel('App name').fill('Our Lion');
    await saveStaffApp();
    await card().getByLabel('App letters').clear();
    await card().getByLabel('App name').clear();
    await expect(card().getByRole('img', { name: 'App icon with the letters RL' })).toBeVisible();
    await expect(card()).toContainText('Leave empty to use Red Lion.');
    await screenshotCloseUp(card(), { name: 'cleared', browserName, testInfo });
    await saveStaffApp();
    await expectStaffApp({ letters: 'RL', name: 'Red Lion' });
  });

  test('follows the Venue again after saving what its name already gives', async () => {
    await card().getByLabel('App letters').fill('RL');
    await saveStaffApp();
    await rename('The Old Mill');
    await expectStaffApp({ letters: 'OM', name: 'Old Mill' });
  });

  test('keeps a Venue name changed elsewhere in charge when only the letters are saved', async () => {
    await renameElsewhere('The Coach House');
    await card().getByLabel('App letters').fill('X');
    await saveStaffApp();
    await expectStaffApp({ letters: 'X', name: 'Coach House' });
  });

  test("can't be typed into on a computer while a save is running", async () => {
    const release = await holdSaves(page);
    await card().getByLabel('App letters').fill('Y');
    await card().getByRole('button', { name: 'Save staff app' }).click();
    await expect(card().getByLabel('App letters')).not.toBeEditable();
    await expect(card().getByLabel('App name')).not.toBeEditable();
    await release();
    await expect(card().getByLabel('App letters')).toBeEditable();
    await expect(card().getByLabel('App name')).toBeEditable();
  });
});
