import { randomUUID } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import { openJourneyPage, openPageIn, screenshotStep } from './journey-page';
import { emailsTo, newestPasswordResetLink } from './mailpit';
import { required } from './required';
import {
  ageResetLinkByTwoHours,
  createUnconfirmedUser,
  createVenue,
  firstDepartmentPath,
  giveManagerAccess,
  OWNER_PASSWORD,
  signedInDevice,
  signOutEverywhere,
  signUpManager,
  signUpOwner,
  supabaseOwnResetLink,
  type Owner,
} from './seed';

const LOCAL_SITE_URL = 'http://localhost:5173';
const NEW_PASSWORD = 'a-brand-new-password';
const unknownEmail = `e2e-nobody-${randomUUID()}@example.com`;
const newcomerEmail = `e2e-reset-newcomer-${randomUUID()}@example.com`;
const phone = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };

async function askForReset(page: Page, email: string) {
  await page.getByLabel('Email').fill(email);
  const askedAt = performance.now();
  await page.getByRole('button', { name: 'Send reset link' }).click();
  await expect(page.getByRole('status')).toContainText(`If ${email} has an account, we've sent it a link.`);
  return performance.now() - askedAt;
}

async function emailedLink(email: string, count: number) {
  await expect.poll(async () => (await emailsTo(email)).length).toBeGreaterThanOrEqual(count);
  const link = new URL(await newestPasswordResetLink(email));
  expect(link.origin).toBe(LOCAL_SITE_URL);
  return `${link.pathname}${link.hash}`;
}

async function chooseNewPassword(page: Page, password: string) {
  await page.getByLabel('New password').fill(password);
  await page.getByRole('button', { name: 'Save and log in' }).click();
}

function tokenIn(link: string) {
  return required(link.split('#token_hash=', 2)[1], 'The reset link carries a token');
}

async function expireStoredSession(page: Page) {
  const stored = await page.evaluate(() => {
    const key = Object.keys(localStorage).find((name) => name.endsWith('-auth-token')) ?? '';
    const value = localStorage.getItem(key) ?? '{}';
    localStorage.setItem(key, JSON.stringify({ ...(JSON.parse(value) as object), expires_at: 1 }));
    return { key, value };
  });
  return () => page.evaluate(({ key, value }) => localStorage.setItem(key, value), stored);
}

async function refuseTheNextPassword(page: Page) {
  await page.route(
    '**/auth/v1/user',
    (route) =>
      route.fulfill({
        status: 422,
        headers: { 'access-control-allow-origin': '*' },
        json: { code: 'weak_password', error_code: 'weak_password', msg: 'Password is too short' },
      }),
    { times: 1 },
  );
}

async function expectNoPasswordForm(page: Page) {
  await expect(page.getByRole('button', { name: 'Send reset link' })).toBeVisible();
  await expect(page.getByLabel('New password')).toHaveCount(0);
}

async function expectExpired(page: Page) {
  await expect(page.getByRole('heading', { name: 'That link has expired' })).toBeVisible();
}

test.describe.serial('Resetting a forgotten password', () => {
  let owner: Owner;
  let manager: Owner;
  let computer: Page;
  let phonePage: Page;
  let shown: Page;
  let canStaySignedInElsewhere: () => Promise<boolean>;
  let ownerLink: string;
  let expiredLink: string;
  let managerLink: string;
  const openedPages: Page[] = [];
  const carriedTheToken: string[] = [];

  function anotherPage(opened: Page) {
    openedPages.push(opened);
    shown = opened;
    return opened;
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venueId = (await createVenue(owner, { name: 'The Bell', timeZone: 'Europe/London' })).id;
    manager = await signUpManager({ baseURL, venueId });
    const departmentPath = await firstDepartmentPath(owner, venueId);
    await giveManagerAccess(manager, required(departmentPath.split('/').at(-1), 'A Department has an id'), 'view');
    canStaySignedInElsewhere = await signedInDevice(owner);
    computer = await openJourneyPage(browser);
    phonePage = await openPageIn(await browser.newContext(phone));
    shown = computer;
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(shown, { browserName, testInfo });
    shown = computer;
  });

  test.afterAll(async () => {
    await Promise.all(openedPages.map((opened) => opened.context().close()));
    await phonePage.context().close();
    await computer.close();
    await owner.api.dispose();
    await manager.api.dispose();
  });

  test('goes from "Forgot password?" on Log in to asking for an email address', async () => {
    await computer.goto('/login');
    await computer.getByRole('link', { name: 'Forgot password?' }).click();
    await expect(computer.getByRole('heading', { name: 'Reset your password' })).toBeVisible();
  });

  test('answers an unknown address after the same wait as any other, and sends nothing', async () => {
    expect(await askForReset(computer, unknownEmail)).toBeGreaterThanOrEqual(1900);
    expect(await emailsTo(unknownEmail)).toHaveLength(0);
  });

  test('gives an Owner the same answer, and emails them a link to the app', async () => {
    expect(await askForReset(computer, owner.email)).toBeGreaterThanOrEqual(1900);
    ownerLink = await emailedLink(owner.email, 1);
    expect(ownerLink).toContain('/reset-password#token_hash=');
  });

  test('keeps the link usable when something else opens it first', async ({ browser }) => {
    const scanner = anotherPage(await openJourneyPage(browser));
    await scanner.goto(ownerLink);
    await expect(scanner.getByRole('heading', { name: 'Choose a new password' })).toBeVisible();
  });

  test('takes the token out of the address, and keeps the link through a short password and a reload', async () => {
    computer.on('request', (request) => {
      const sent = [request.url(), JSON.stringify(request.headers()), request.postData() ?? ''].join(' ');
      if (sent.includes(tokenIn(ownerLink))) {
        carriedTheToken.push(new URL(request.url()).pathname);
      }
    });
    await computer.goto(ownerLink);
    await expect(computer.getByRole('heading', { name: 'Choose a new password' })).toBeVisible();
    await expect(computer).toHaveURL(/\/reset-password$/);
    await chooseNewPassword(computer, 'abc');
    await expect(computer.getByRole('main')).toContainText('Choose a longer password.');
    await computer.reload();
    await expect(computer.getByRole('heading', { name: 'Choose a new password' })).toBeVisible();
    expect(carriedTheToken).toEqual([]);
  });

  test('saves the new password and signs the Owner in, without saying the link expired on the way', async () => {
    const held = Promise.withResolvers<boolean>();
    await computer.route('**/api/me', async (route) => {
      await held.promise;
      await route.fallback();
    });
    const currentUserAsked = computer.waitForRequest('**/api/me');
    await chooseNewPassword(computer, NEW_PASSWORD);
    await currentUserAsked;
    await expect(computer.getByRole('heading', { name: 'That link has expired' })).toHaveCount(0, { timeout: 1 });
    held.resolve(true);
    await expect(computer.getByRole('heading', { level: 1, name: 'The Bell' })).toBeVisible();
    expect(carriedTheToken).toEqual(['/auth/v1/verify']);
  });

  test('shows no password form on Back after the reset', async () => {
    await computer.goBack();
    await expect(computer.getByRole('heading', { level: 1, name: 'The Bell' })).toBeVisible();
    await expect(computer.getByLabel('New password')).toHaveCount(0);
  });

  test('shows no password form to someone already logged in without a link', async () => {
    await computer.goto('/reset-password#type=recovery');
    await expectNoPasswordForm(computer);
    await computer.goto('/reset-password');
    await expectNoPasswordForm(computer);
  });

  test('signs the Owner out of their other devices', async () => {
    expect(await canStaySignedInElsewhere()).toBe(false);
  });

  test('says a used link has expired, and offers a new one', async ({ browser }) => {
    const stranger = anotherPage(await openJourneyPage(browser));
    await stranger.goto(ownerLink);
    await chooseNewPassword(stranger, 'somebody-elses-password');
    await expectExpired(stranger);
    await askForReset(stranger, owner.email);
    await expect(stranger.getByRole('heading', { name: 'Reset your password' })).toBeVisible();
  });

  test('says an expired link has expired, on a Manager’s phone', async () => {
    shown = phonePage;
    await phonePage.goto('/login');
    await phonePage.getByRole('link', { name: 'Forgot password?' }).click();
    await expect(phonePage.getByRole('heading', { name: 'Reset your password' })).toBeVisible();
    await askForReset(phonePage, manager.email);
    expiredLink = await emailedLink(manager.email, 1);
    await ageResetLinkByTwoHours(manager.email);
    await phonePage.goto(expiredLink);
    await chooseNewPassword(phonePage, NEW_PASSWORD);
    await expectExpired(phonePage);
  });

  test('sends the Manager a new link from there', async () => {
    shown = phonePage;
    await askForReset(phonePage, manager.email);
    managerLink = await emailedLink(manager.email, 2);
    expect(managerLink).not.toBe(expiredLink);
  });

  test('keeps the form while offline, and offers a new link once the session has ended elsewhere', async ({
    browser,
    baseURL,
  }) => {
    const user = await signUpOwner(baseURL);
    await user.api.dispose();
    const newcomer = anotherPage(await openJourneyPage(browser));
    await newcomer.goto('/forgot-password');
    await askForReset(newcomer, user.email);
    await newcomer.goto(await emailedLink(user.email, 1));
    await refuseTheNextPassword(newcomer);
    await chooseNewPassword(newcomer, NEW_PASSWORD);
    await expect(newcomer.getByRole('main')).toContainText('Choose a longer password.');
    const restoreSession = await expireStoredSession(newcomer);
    await newcomer.route('**/auth/v1/**', (route) => route.abort());
    await chooseNewPassword(newcomer, NEW_PASSWORD);
    await expect(async () => {
      await newcomer.clock.runFor(5000);
      await expect(newcomer.getByText('Something went wrong. Please try again.')).toBeVisible({ timeout: 500 });
    }).toPass();
    await expect(newcomer.getByLabel('New password')).toBeVisible();
    await newcomer.unroute('**/auth/v1/**');
    await restoreSession();
    await signOutEverywhere(user);
    await chooseNewPassword(newcomer, NEW_PASSWORD);
    await expectExpired(newcomer);
  });

  test('signs the Manager in on their phone, even with the password they already had', async () => {
    shown = phonePage;
    await phonePage.goto(managerLink);
    await chooseNewPassword(phonePage, manager.password);
    await expect(phonePage.getByRole('heading', { level: 1, name: 'The Bell' })).toBeVisible();
  });

  test('confirms the email of someone who never had, and signs them in', async ({ browser }) => {
    await createUnconfirmedUser({ email: newcomerEmail, password: OWNER_PASSWORD });
    const newcomer = anotherPage(await openJourneyPage(browser));
    await newcomer.goto('/forgot-password');
    await askForReset(newcomer, newcomerEmail);
    await newcomer.goto(await emailedLink(newcomerEmail, 1));
    await chooseNewPassword(newcomer, NEW_PASSWORD);
    await expect(newcomer.getByRole('heading', { name: 'Set up your Venue' })).toBeVisible();
  });

  test('logs someone in without a password form from Supabase’s own email wording', async ({ browser, baseURL }) => {
    const returning = anotherPage(await openJourneyPage(browser));
    await returning.goto(await supabaseOwnResetLink(owner.email, String(baseURL)));
    await expect(returning.getByRole('heading', { level: 1, name: 'The Bell' })).toBeVisible();
    await expect(returning.getByLabel('New password')).toHaveCount(0);
  });
});
