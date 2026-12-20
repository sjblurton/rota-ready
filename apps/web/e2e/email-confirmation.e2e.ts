import { randomUUID } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import { emailsTo, newestConfirmationLink } from './mailpit';
import { openJourneyPage, screenshotStep } from './journey-page';
import { OWNER_PASSWORD } from './seed';

const email = `e2e-confirm-${randomUUID()}@example.com`;
const unconfirmedEmail = `e2e-unconfirmed-${randomUUID()}@example.com`;

test.describe.serial('Confirming an email address', () => {
  let page: Page;
  let shown: Page;
  let visitor: Page;
  const openedPages: Page[] = [];
  let firstLink: string;
  let secondLink: string;

  async function waitForEmails(address: string, count: number) {
    await expect.poll(async () => (await emailsTo(address)).length).toBeGreaterThanOrEqual(count);
    return emailsTo(address);
  }

  test.beforeAll(async ({ browser }) => {
    page = await openJourneyPage(browser);
    shown = page;
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(shown, { browserName, testInfo });
    shown = page;
  });

  test.afterAll(async () => {
    await Promise.all(openedPages.map((opened) => opened.close()));
    await page.close();
  });

  test('asks a new Owner to check their email, naming the address', async () => {
    await page.goto('/signup');
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Password').fill(OWNER_PASSWORD);
    await page.getByRole('button', { name: 'Create account' }).click();
    await expect(page.getByRole('heading', { name: 'Check your email' })).toBeVisible();
    await expect(page.getByRole('main')).toContainText(`We sent a link to ${email}.`);
    await expect(page.getByRole('button', { name: 'Log out' })).toHaveCount(0);
  });

  test('sends the confirmation email to the local inbox', async () => {
    await waitForEmails(email, 1);
    firstLink = await newestConfirmationLink(email);
    expect(firstLink).toContain('/auth/v1/verify');
  });

  test('sends the email again from "Resend the email"', async () => {
    await expect(async () => {
      await page.getByRole('button', { name: 'Resend the email' }).click();
      await expect(page.getByRole('status')).toHaveText('We sent it again.', { timeout: 1_500 });
    }).toPass();
    await waitForEmails(email, 2);
    secondLink = await newestConfirmationLink(email);
    expect(secondLink).not.toBe(firstLink);
  });

  test('returns to the sign-up form from "Use a different email"', async () => {
    await page.getByRole('button', { name: 'Use a different email' }).click();
    await expect(page.getByRole('heading', { name: 'Create your account' })).toBeVisible();
  });

  test('shows the expired-link page for the link the resend replaced', async ({ browser }) => {
    const stranger = await openJourneyPage(browser);
    shown = stranger;
    openedPages.push(stranger);
    await stranger.goto(firstLink);
    await expect(stranger.getByRole('heading', { name: 'That link has expired' })).toBeVisible();
  });

  test('signs the Owner in from the newest link and sends them to set up their Venue', async () => {
    await page.goto(secondLink);
    await expect(page.getByRole('heading', { name: 'Set up your venue' })).toBeVisible();
    await expect(page.getByRole('banner')).toContainText(email);
  });

  test('shows the expired-link page for a link already used, and sends a new one on request', async ({ browser }) => {
    const stranger = await openJourneyPage(browser);
    shown = stranger;
    openedPages.push(stranger);
    await stranger.goto(secondLink);
    await expect(stranger.getByRole('heading', { name: 'That link has expired' })).toBeVisible();
    await stranger.getByLabel('Email').fill(email);
    await stranger.getByRole('button', { name: 'Send a new link' }).click();
    await expect(stranger.getByRole('status')).toContainText(`a new link is on its way`);
  });

  test('tells an Owner who logs in before confirming to confirm first, with a resend', async ({ browser }) => {
    visitor = await openJourneyPage(browser);
    openedPages.push(visitor);
    await visitor.goto('/signup');
    await visitor.getByLabel('Email').fill(unconfirmedEmail);
    await visitor.getByLabel('Password').fill(OWNER_PASSWORD);
    await visitor.getByRole('button', { name: 'Create account' }).click();
    await expect(visitor.getByRole('heading', { name: 'Check your email' })).toBeVisible();
    await visitor.goto('/login');
    await visitor.getByLabel('Email').fill(unconfirmedEmail);
    await visitor.getByLabel('Password').fill(OWNER_PASSWORD);
    await visitor.getByRole('button', { name: 'Log in' }).click();
    await expect(visitor.getByRole('heading', { name: 'Confirm your email first' })).toBeVisible();
    await expect(async () => {
      await visitor.getByRole('button', { name: 'Resend the email' }).click();
      await expect(visitor.getByRole('status')).toHaveText('We sent it again.', { timeout: 1_500 });
    }).toPass();
    await waitForEmails(unconfirmedEmail, 2);
    shown = visitor;
  });

  test('returns to the log-in form from "Use a different email"', async () => {
    shown = visitor;
    await visitor.getByRole('button', { name: 'Use a different email' }).click();
    await expect(visitor.getByRole('heading', { name: 'Log in' })).toBeVisible();
  });
});
