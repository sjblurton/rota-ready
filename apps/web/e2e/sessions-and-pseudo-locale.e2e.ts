import { expect, test, type Locator, type Page } from '@playwright/test';
import { addDays } from '@rota-ready/shared';
import { fastForwardOnceApiIsIdle, openJourneyPage, screenshotCloseUp, screenshotStep } from './journey-page';
import { addRole, addStaffMember, createVenue, logIn, signUpOwner, type Owner } from './seed';

const venueName = 'The Rose & Crown';
const settingsUrl = /\/venues\/[^/]+$/;
const rotaWeekUrl = /\/venues\/[^/]+\/rota\/\d{4}-\d{2}-\d{2}$/;

async function textLeftInPlainEnglish(root: Locator): Promise<string[]> {
  return root.evaluate((element) => {
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    const texts: string[] = [];
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const text = node.textContent?.trim();
      if (text) {
        texts.push(text);
      }
    }
    return texts.filter((text) => !/^\[.*\]$/s.test(text));
  });
}

test.describe.serial('when a logged-out visitor is on the help page', () => {
  let page: Page;

  test.beforeAll(async ({ browser }) => {
    page = await openJourneyPage(browser);
    await page.goto('/help');
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo });
  });

  test.afterAll(async () => {
    await page.close();
  });

  test('the app name goes to the landing page', async () => {
    await page.getByRole('link', { name: 'Rota Ready home' }).click();
    await expect(page.getByRole('heading', { name: 'Weekly staff rotas for UK pubs and restaurants' })).toBeVisible();
  });
});

test.describe.serial('Sessions and the pseudo-locale', () => {
  let page: Page;
  let owner: Owner;
  let settingsPath: string;
  let venueId: string;
  let thisWeek: string;

  function toast() {
    return page.locator('[data-sonner-toast]');
  }

  async function dismissToasts() {
    await fastForwardOnceApiIsIdle(page, 10_000);
    await expect(toast()).toHaveCount(0);
  }

  async function textLeftInPlainEnglishApartFromGovUk() {
    const fromGovUk = await page.locator('ul[aria-label^="[Úρçöɱíñĝ Ɓáñķ Ĥöļíðáýš"] li span').allTextContents();
    return (await textLeftInPlainEnglish(page.locator('body'))).filter((text) => !fromGovUk.includes(text));
  }

  async function invalidateSessionToken() {
    await page.evaluate(() => {
      const key = Object.keys(localStorage).find((name) => /^sb-.+-auth-token$/.test(name));
      if (!key) {
        throw new Error('No Supabase session in localStorage');
      }
      const session = JSON.parse(localStorage.getItem(key) ?? '') as { access_token: string };
      const [header, payload] = session.access_token.split('.', 2);
      session.access_token = `${String(header)}.${String(payload)}.not-the-signature`;
      localStorage.setItem(key, JSON.stringify(session));
    });
  }

  async function logBackIn() {
    await page.getByLabel('Email').fill(owner.email);
    await page.getByLabel('Password').fill(owner.password);
    await page.getByRole('button', { name: 'Log in' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(venueName);
  }

  async function failRenameRequests() {
    await page.route('**/api/venues/*', (route) =>
      route.request().method() === 'PATCH' ? route.abort('internetdisconnected') : route.continue(),
    );
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone: 'Europe/London' });
    venueId = venue.id;
    settingsPath = `/venues/${venue.id}`;
    page = await openJourneyPage(browser);
    await logIn(page, owner, venueName);
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo });
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test('lands on Settings after logging in while the Venue has no Staff Members', async () => {
    await expect(page).toHaveURL(settingsUrl);
    await expect(page.getByRole('tab', { name: 'Settings' })).toHaveAttribute('aria-selected', 'true');
  });

  test('keeps a User with a Venue and no Staff Members on Settings when they open onboarding', async () => {
    await page.goto('/onboarding');
    await expect(page).toHaveURL(settingsUrl);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(venueName);
  });

  test("lands on this Week's Rota, with the new Staff Member listed, once the Venue has one", async () => {
    const floor = await addRole(owner, { venueId, name: 'Floor' });
    await addStaffMember(owner, venueId, { name: 'Sam Jones', roleId: floor.id });
    await page.getByRole('button', { name: 'Log out' }).click();
    await expect(page.getByRole('heading', { name: 'Log in' })).toBeVisible();
    await logIn(page, owner, venueName);
    await expect(page).toHaveURL(rotaWeekUrl);
    await expect(page.getByRole('tab', { name: 'Rota' })).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByRole('heading', { name: /^Week of / })).toBeVisible();
    thisWeek = page.url().slice(-10);
    await expect(page.getByRole('table', { name: 'Rota' }).getByRole('row', { name: /Sam Jones/ })).toBeVisible();
  });

  test("lands on this Week's Rota when a signed-in Owner opens the home address", async () => {
    await page.getByRole('tab', { name: 'Staff' }).click();
    await page.goto('/');
    await expect(page).toHaveURL(new RegExp(`/rota/${thisWeek}$`));
    await expect(page.getByRole('heading', { name: /^Week of / })).toBeVisible();
  });

  test('lands on the Rota from the app name without asking the API for the staff list again', async () => {
    await page.getByRole('tab', { name: 'Staff' }).click();
    await expect(page.getByRole('tab', { name: 'Staff' })).toHaveAttribute('aria-selected', 'true');
    await page.route('**/api/venues/*/staff-members', (route) => route.abort());
    await page.getByRole('link', { name: 'Rota Ready home' }).click();
    await expect(page).toHaveURL(new RegExp(`/rota/${thisWeek}$`));
    await expect(page.getByRole('table', { name: 'Rota' }).getByRole('row', { name: /Sam Jones/ })).toBeVisible();
    await page.unroute('**/api/venues/*/staff-members');
  });

  test('lands on Settings when the staff list cannot be fetched on a fresh load', async () => {
    await page.route('**/api/venues/*/staff-members', (route) => route.abort());
    await page.goto('/');
    await expect(page).toHaveURL(settingsUrl);
    await expect(page.getByRole('tab', { name: 'Settings' })).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByRole('button', { name: 'Manage Roles' })).toBeVisible();
    await page.unroute('**/api/venues/*/staff-members');
  });

  test("shows another Owner's Rota as not found, with no Try again and a way home", async ({
    baseURL,
    browserName,
  }, testInfo) => {
    const otherOwner = await signUpOwner(baseURL);
    const otherVenue = await createVenue(otherOwner, { name: 'The Anchor', timeZone: 'Europe/London' });
    await otherOwner.api.dispose();
    await page.goto(`/venues/${otherVenue.id}/rota`);
    await expect(page.getByRole('alert').getByRole('heading', { level: 1 })).toHaveText("We couldn't find this page");
    await expect(page.getByRole('alert')).toContainText('It may have been removed, or the link is wrong.');
    await expect(page.getByRole('button', { name: 'Try again' })).toHaveCount(0);
    await screenshotCloseUp(page.locator('main'), { name: 'venue-not-found', browserName, testInfo });
    await page.getByRole('link', { name: 'Go to home' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(venueName);
  });

  test('shows an unknown address as not found, with a way home', async ({ browserName }, testInfo) => {
    await page.goto('/no-such-page');
    await expect(page.getByRole('alert').getByRole('heading', { level: 1 })).toHaveText("We couldn't find this page");
    await screenshotCloseUp(page.locator('body'), { name: 'unknown-address', browserName, testInfo });
    await page.getByRole('link', { name: 'Go to home' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(venueName);
  });

  test('goes home from the app name in the header', async () => {
    await page.getByRole('tab', { name: 'Staff' }).click();
    await expect(page.getByRole('tab', { name: 'Staff' })).toHaveAttribute('aria-selected', 'true');
    await page.getByRole('link', { name: 'Rota Ready home' }).click();
    await expect(page).toHaveURL(rotaWeekUrl);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(venueName);
  });

  test('logs out and lands on the login page', async () => {
    await page.getByRole('button', { name: 'Log out' }).click();
    await expect(page.getByRole('heading', { name: 'Log in' })).toBeVisible();
  });

  test('keeps a logged-out visitor out of the app', async () => {
    await page.goto('/onboarding');
    await expect(page.getByRole('heading', { name: 'Log in' })).toBeVisible();
  });

  test('rejects a wrong password with a translated message', async () => {
    await page.goto('/login');
    await page.getByLabel('Email').fill(owner.email);
    await page.getByLabel('Password').fill('not-the-password');
    await page.getByRole('button', { name: 'Log in' }).click();
    await expect(page.getByRole('alert')).toHaveText("That email and password don't match an account.");
  });

  test('logs back in and shows the email address in the header', async () => {
    await page.getByLabel('Password').fill(owner.password);
    await page.getByRole('button', { name: 'Log in' }).click();
    await expect(page.getByRole('banner')).toContainText(owner.email);
    await expect(page).toHaveURL(rotaWeekUrl);
  });

  test('lands on the Venue after logging back in', async () => {
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(venueName);
  });

  test('sends a User whose session the API rejects on a page load to log in again', async () => {
    await page.goto(`/venues/${venueId}/rota/${addDays(thisWeek, 14)}`);
    await expect(page.getByRole('heading', { name: /^Week of / })).toBeVisible();
    await invalidateSessionToken();
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Log in' })).toBeVisible();
    await expect(page.getByRole('status')).toHaveText('Your session has ended. Please log in again.');
  });

  test('sends a User whose session the API rejects on a form submit to log in again', async () => {
    await logBackIn();
    await expect(page).toHaveURL(new RegExp(`/rota/${thisWeek}$`));
    await page.goto(settingsPath);
    await expect(page.getByRole('button', { name: 'Save name' })).toBeVisible();
    await invalidateSessionToken();
    await page.getByRole('button', { name: 'Save name' }).click();
    await expect(page.getByRole('heading', { name: 'Log in' })).toBeVisible();
    await expect(page.getByRole('status')).toHaveText('Your session has ended. Please log in again.');
  });

  test('logs back in after the session ended', async () => {
    await logBackIn();
    await expect(page.getByRole('banner')).toContainText(owner.email);
  });

  test('shows a loading screen while the API is slow to answer', async () => {
    await page.route('**/api/me', async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 2000));
      await route.continue();
    });
    await page.goto('/');
    await expect(page.getByText('Loading…')).toBeVisible();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(venueName, { timeout: 15_000 });
    await expect(page).toHaveURL(rotaWeekUrl);
    await page.unroute('**/api/me');
  });

  test('shows every string as pseudo-text with ?lng=pseudo, apart from the email address, Venue name and Bank Holidays from gov.uk', async () => {
    await page.goto(`${settingsPath}?lng=pseudo`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(venueName);
    await expect(page.getByRole('tab').first()).toHaveText(/^\[.*\]$/);
    expect(await textLeftInPlainEnglishApartFromGovUk()).toEqual([owner.email, venueName, 'Floor']);
  });

  test('shows the Pro dialog as pseudo-text with ?lng=pseudo', async () => {
    await page.getByRole('banner').getByRole('button').first().click();
    await expect(page.getByRole('dialog').getByRole('heading', { level: 2 })).toHaveText(/^\[.*\]$/);
    expect(await textLeftInPlainEnglishApartFromGovUk()).toEqual([owner.email, venueName, 'Floor']);
  });

  test('closes the pseudo-text Pro dialog with Escape', async () => {
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('shows the down banner and the Back online toast as pseudo-text with ?lng=pseudo', async () => {
    await failRenameRequests();
    await page.locator('form').first().getByRole('button').click();
    await expect(page.getByRole('alert')).toHaveText(/^\[.*\]$/);
    await page.unroute('**/api/venues/*');
    await page.getByRole('alert').getByRole('button').click();
    await expect(toast()).toHaveText(/^\[.*\]$/);
    await dismissToasts();
  });

  test('shows the login page as pseudo-text after logging out with ?lng=pseudo', async () => {
    await page.getByRole('banner').getByRole('button').last().click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(/^\[.*\]$/);
    expect(await textLeftInPlainEnglish(page.locator('body'))).toEqual([]);
  });

  test('shows the landing page as pseudo-text with ?lng=pseudo', async () => {
    await page.goto('/?lng=pseudo');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(/^\[.*\]$/);
    expect(await textLeftInPlainEnglish(page.locator('body'))).toEqual([]);
  });
});
