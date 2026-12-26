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
  signUpManager,
  signUpOwner,
  supabaseOwnResetLink,
  type Owner,
} from './seed';

const NEW_PASSWORD = 'a-brand-new-password';
const unknownEmail = `e2e-nobody-${randomUUID()}@example.com`;
const unconfirmedEmail = `e2e-reset-unconfirmed-${randomUUID()}@example.com`;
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
  return newestPasswordResetLink(email);
}

async function chooseNewPassword(page: Page, password: string) {
  await page.getByLabel('New password').fill(password);
  await page.getByRole('button', { name: 'Save and log in' }).click();
}

function tokenIn(link: string) {
  return required(link.split('#token_hash=', 2)[1], 'The reset link carries a token');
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

  test('gives an Owner the same answer, and emails them a link to the app', async ({ baseURL }) => {
    expect(await askForReset(computer, owner.email)).toBeGreaterThanOrEqual(1900);
    ownerLink = await emailedLink(owner.email, 1);
    expect(ownerLink).toContain(`${String(baseURL)}/reset-password#token_hash=`);
  });

  test('keeps the link usable when something else opens it first', async ({ browser }) => {
    const scanner = anotherPage(await openJourneyPage(browser));
    await scanner.goto(ownerLink);
    await expect(scanner.getByRole('heading', { name: 'Choose a new password' })).toBeVisible();
  });

  test('takes the token out of the address, and sends it only to Supabase’s check', async () => {
    const carriedTheToken: string[] = [];
    computer.on('request', (request) => {
      const sent = [request.url(), JSON.stringify(request.headers()), request.postData() ?? ''].join(' ');
      if (sent.includes(tokenIn(ownerLink))) {
        carriedTheToken.push(new URL(request.url()).pathname);
      }
    });
    await computer.goto(ownerLink);
    await expect(computer.getByRole('heading', { name: 'Choose a new password' })).toBeVisible();
    await expect(computer).toHaveURL(/\/reset-password$/);
    await computer.reload();
    await chooseNewPassword(computer, 'abc');
    await expect(computer.getByRole('main')).toContainText('Choose a longer password.');
    expect(carriedTheToken).toEqual(['/auth/v1/verify']);
  });

  test('saves the new password and signs the Owner in', async () => {
    await chooseNewPassword(computer, NEW_PASSWORD);
    await expect(computer.getByRole('heading', { level: 1, name: 'The Bell' })).toBeVisible();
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

  test('signs the Manager in on their phone with the new password', async () => {
    shown = phonePage;
    await phonePage.goto(managerLink);
    await chooseNewPassword(phonePage, NEW_PASSWORD);
    await expect(phonePage.getByRole('heading', { level: 1, name: 'The Bell' })).toBeVisible();
  });

  test('confirms the email of someone who never had, and signs them in', async ({ browser }) => {
    await createUnconfirmedUser({ email: unconfirmedEmail, password: OWNER_PASSWORD });
    const newcomer = anotherPage(await openJourneyPage(browser));
    await newcomer.goto('/forgot-password');
    await askForReset(newcomer, unconfirmedEmail);
    await newcomer.goto(await emailedLink(unconfirmedEmail, 1));
    await chooseNewPassword(newcomer, NEW_PASSWORD);
    await expect(newcomer.getByRole('heading', { name: 'Set up your Venue' })).toBeVisible();
  });

  test('also works from Supabase’s own email wording, until the live template changes', async ({
    browser,
    baseURL,
  }) => {
    const returning = anotherPage(await openJourneyPage(browser));
    await returning.goto(await supabaseOwnResetLink(owner.email, `${String(baseURL)}/reset-password`));
    await expect(returning.getByRole('heading', { name: 'Choose a new password' })).toBeVisible();
    await chooseNewPassword(returning, 'yet-another-password');
    await expect(returning.getByRole('heading', { level: 1, name: 'The Bell' })).toBeVisible();
  });
});
