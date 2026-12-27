import { expect, test, type Page } from '@playwright/test';
import { addDays } from '@rota-ready/shared';
import { openJourneyPage, screenshotCloseUp, screenshotStep } from './journey-page';
import {
  addRole,
  addStaffMember,
  createVenue,
  logIn,
  signUpOwner,
  thisWeekShownTo,
  weekHeadingName,
  type Owner,
} from './seed';

const venueName = 'The Lamplighter';

test.describe.serial('Logging in from a link', () => {
  let page: Page;
  let owner: Owner;
  let weekPath: string;
  let laterWeek: string;

  async function fillLogInForm() {
    await page.getByLabel('Email').fill(owner.email);
    await page.getByLabel('Password').fill(owner.password);
  }

  async function holdApi() {
    const answered = Promise.withResolvers<undefined>();
    await page.route('**/api/**', async (route) => {
      await answered.promise;
      await route.continue();
    });
    return async () => {
      answered.resolve(undefined);
      await page.unrouteAll({ behavior: 'wait' });
    };
  }

  async function logOut() {
    await page.getByRole('button', { name: 'Log out' }).click();
    await expect(page.getByRole('heading', { name: 'Log in' })).toBeVisible();
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone: 'Europe/London' });
    const floor = await addRole(owner, { venueId: venue.id, name: 'Floor' });
    await addStaffMember(owner, venue.id, { name: 'Sam Jones', roleId: floor.id });
    page = await openJourneyPage(browser);
    await logIn(page, owner, venueName);
    laterWeek = addDays(await thisWeekShownTo(page, venue.id), 21);
    weekPath = `/venues/${venue.id}/rota/${laterWeek}`;
    await logOut();
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo });
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test('shows the password while Show is on, and hides it again', async ({ browserName }, testInfo) => {
    await fillLogInForm();
    const password = page.getByLabel('Password');
    await expect(password).toHaveAttribute('type', 'password');
    await page.getByRole('button', { name: 'Show password' }).click();
    await expect(password).toHaveAttribute('type', 'text');
    await screenshotCloseUp(page.locator('main'), { name: 'password-shown', browserName, testInfo });
    await page.getByRole('button', { name: 'Hide password' }).click();
    await expect(password).toHaveAttribute('type', 'password');
  });

  test('shows the password at sign-up while Show is on', async () => {
    await page.goto('/signup');
    await page.getByLabel('Password').fill('correct-horse');
    await page.getByRole('button', { name: 'Show password' }).click();
    await expect(page.getByLabel('Password')).toHaveAttribute('type', 'text');
    await expect(page.getByLabel('Password')).toHaveValue('correct-horse');
  });

  test('opens the linked Week after logging in, with Log in held while it loads', async () => {
    await page.goto(weekPath);
    await expect(page.getByRole('heading', { name: 'Log in' })).toBeVisible();
    await fillLogInForm();
    const answerTheApi = await holdApi();
    const signedIn = page.waitForResponse('**/auth/v1/token*');
    await page.getByRole('button', { name: 'Log in' }).click();
    await signedIn;
    await expect(page.getByRole('button', { name: 'Log in' })).toBeDisabled({ timeout: 500 });
    await answerTheApi();
    await expect(page.getByRole('heading', { level: 2, name: weekHeadingName(laterWeek) })).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`${weekPath}$`));
  });

  test('opens the linked Week from the login address while already logged in', async () => {
    const unvisitedWeek = addDays(laterWeek, 7);
    const unvisitedPath = `${weekPath.slice(0, -laterWeek.length)}${unvisitedWeek}`;
    await page.goto(`/login?returnTo=${encodeURIComponent(unvisitedPath)}`);
    await expect(page.getByRole('heading', { level: 2, name: weekHeadingName(unvisitedWeek) })).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`${unvisitedPath}$`));
  });

  test('stays in the app from a login address that asks for another site while logged in', async ({ baseURL }) => {
    await page.goto(`/login?returnTo=${encodeURIComponent('//example.com')}`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(venueName);
    expect(new URL(page.url()).origin).toBe(new URL(String(baseURL)).origin);
  });

  for (const outside of ['https://example.com/', '//example.com/', '/\\example.com/']) {
    test(`stays in the app after logging in from a link that asks for ${outside}`, async ({ baseURL }) => {
      await logOut();
      await page.goto(`/login?returnTo=${encodeURIComponent(outside)}`);
      await fillLogInForm();
      await page.getByRole('button', { name: 'Log in' }).click();
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(venueName, { timeout: 15_000 });
      expect(new URL(page.url()).origin).toBe(new URL(String(baseURL)).origin);
    });
  }
});
