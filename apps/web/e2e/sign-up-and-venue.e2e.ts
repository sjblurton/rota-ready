import { randomUUID } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import { emailsTo, newestConfirmationLink } from './mailpit';
import {
  fastForwardOnceApiIsIdle,
  openJourneyPage,
  screenshotStep,
  mostToastsShownWhileTimePasses,
  phoneOptions,
  screenshotCloseUp,
} from './journey-page';
import { resizeWindow } from './resize-window';

const email = `e2e-${randomUUID()}@example.com`;
const password = 'correct-horse-battery-staple';
const venueName = 'The Crown';
const renamedVenue = 'The Rose & Crown';

test.describe.serial('when a logged-out visitor opens the landing page', () => {
  let page: Page;

  test.beforeAll(async ({ browser }) => {
    page = await openJourneyPage(browser);
    await page.goto('/');
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo });
  });

  test.afterAll(async () => {
    await page.close();
  });

  test('says who Rota Ready is for', async () => {
    await expect(
      page.getByRole('heading', { level: 1, name: 'Weekly staff rotas for UK pubs and restaurants' }),
    ).toBeVisible();
  });

  test('shows the Rota grid at the size the page keeps for it', async () => {
    const rotaScreenshot = page.getByRole('img', { name: /^The Owner's Rota grid/ });
    await expect(rotaScreenshot).toHaveJSProperty('complete', true);
    const { natural, declared } = await rotaScreenshot.evaluate((image: HTMLImageElement) => ({
      natural: [image.naturalWidth, image.naturalHeight],
      declared: [Number(image.getAttribute('width')), Number(image.getAttribute('height'))],
    }));
    expect(natural).toEqual(declared);
  });

  test('shows a Free plan', async () => {
    await expect(page.getByRole('heading', { name: 'Free' })).toBeVisible();
  });

  test('marks Pro as coming soon', async () => {
    const proPlan = page.locator('[data-slot="card"]').filter({ has: page.getByRole('heading', { name: 'Pro' }) });
    await expect(proPlan.getByText('Coming soon')).toBeVisible();
  });

  test('puts the email Reminder in Pro', async () => {
    const proPlan = page.locator('[data-slot="card"]').filter({ has: page.getByRole('heading', { name: 'Pro' }) });
    await expect(proPlan.getByText('An email Reminder the day before each Shift')).toBeVisible();
  });

  test('says Draft with AI comes to Pro later', async () => {
    const proPlan = page.locator('[data-slot="card"]').filter({ has: page.getByRole('heading', { name: 'Pro' }) });
    await expect(proPlan.getByText(/^Coming later: Draft with AI/)).toBeVisible();
  });

  test('gives Pro no link', async () => {
    const proPlan = page.locator('[data-slot="card"]').filter({ has: page.getByRole('heading', { name: 'Pro' }) });
    await expect(proPlan.getByRole('link')).toHaveCount(0);
  });
});

test.describe.serial('Sign-up and the Venue', () => {
  let page: Page;
  const hostedSupabaseRequests: string[] = [];

  function toast() {
    return page.locator('[data-sonner-toast]');
  }

  async function dismissToasts() {
    await fastForwardOnceApiIsIdle(page, 10_000);
    await expect(toast()).toHaveCount(0);
  }

  async function failRenameRequests() {
    await page.route('**/api/venues/*', (route) =>
      route.request().method() === 'PATCH' ? route.abort('internetdisconnected') : route.continue(),
    );
  }

  test.beforeAll(async ({ browser }) => {
    page = await openJourneyPage(browser);
    page.on('request', (request) => {
      const url = new URL(request.url());
      if (url.hostname.endsWith('.supabase.co')) {
        hostedSupabaseRequests.push(url.origin);
      }
    });
    await page.goto('/');
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo });
  });

  test.afterAll(async () => {
    await page.close();
  });

  test('starts the Free plan at sign-up', async () => {
    await expect(page.getByRole('link', { name: 'Start free' })).toHaveCount(2);
    await page.getByRole('link', { name: 'Start free' }).last().click();
    await expect(page.getByRole('heading', { name: 'Create your account' })).toBeVisible();
    await page.goBack();
  });

  test("opens sign-up from the landing page's header", async () => {
    await page.getByRole('banner').getByRole('link', { name: 'Sign up' }).click();
    await expect(page.getByRole('heading', { name: 'Create your account' })).toBeVisible();
    await page.goBack();
  });

  test('stacks the plans on a phone, Free above Pro', async () => {
    await resizeWindow(page, { width: 390, height: 844 });
    const free = await page.getByRole('heading', { name: 'Free' }).boundingBox();
    const pro = await page.getByRole('heading', { name: 'Pro' }).boundingBox();
    expect(pro?.y).toBeGreaterThan((free?.y ?? 0) + (free?.height ?? 0));
  });

  test("opens the login page from the landing page's header", async () => {
    await resizeWindow(page, { width: 1280, height: 720 });
    await page.getByRole('banner').getByRole('link', { name: 'Log in' }).click();
    await expect(page.getByRole('heading', { name: 'Log in' })).toBeVisible();
  });

  test('opens the privacy page from the sign-up form, listing the named events', async () => {
    await page.getByRole('link', { name: 'Create an account' }).click();
    await expect(page.getByRole('heading', { name: 'Create your account' })).toBeVisible();
    await page.getByRole('link', { name: 'How Rota Ready handles your data' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Privacy' })).toBeVisible();
    await expect(page.getByRole('main').locator('code')).toHaveText([
      'draft_started',
      'draft_finished',
      'rota_published',
      'staff_member_added',
    ]);
    await expect(page.getByText('Records older than 90 days are deleted')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Changes to your Rotas' })).toBeVisible();
    await expect(page.getByText('kept exactly as they were typed, including any names in them')).toBeVisible();
    await expect(page.getByText('Records of changes to your Rotas older than 12 months are deleted')).toBeVisible();
    await expect(page.getByText('Simon Blurton', { exact: false })).toBeVisible();
    await expect(page.getByText(/privacy@rotaready\.dev/).first()).toBeVisible();
    await page.goBack();
  });

  test('opens the privacy page from the footer, and goes back to sign-up', async () => {
    await page.getByRole('contentinfo').getByRole('link', { name: 'Privacy' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Privacy' })).toBeVisible();
    await page.goBack();
    await expect(page.getByRole('heading', { name: 'Create your account' })).toBeVisible();
  });

  test('signs up, asks the new Owner to check their email, and shows the new email address in the header once the emailed link is followed', async () => {
    await expect(page.getByRole('heading', { name: 'Create your account' })).toBeVisible();
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Password').fill(password);
    await page.getByRole('button', { name: 'Create account' }).click();
    await expect(page.getByRole('heading', { name: 'Check your email' })).toBeVisible();
    await expect.poll(async () => (await emailsTo(email)).length).toBe(1);
    await page.goto(await newestConfirmationLink(email));
    await expect(page.getByRole('banner')).toContainText(email);
  });

  test('sends a new User with no Venue to onboarding', async () => {
    await expect(page.getByRole('heading', { name: 'Set up your Venue' })).toBeVisible();
  });

  test('defaults the Venue timezone to Europe/London', async () => {
    await expect(page.getByLabel('Timezone')).toHaveValue('Europe/London');
  });

  test('describes an empty Venue name with a translated error', async () => {
    await page.getByRole('button', { name: 'Create Venue' }).click();
    await expect(page.getByLabel('Venue name')).toHaveAccessibleDescription('This field is required.');
  });

  test('describes a Venue name over the limit with the limit from the shared schema', async () => {
    await page.getByLabel('Venue name').fill('x'.repeat(101));
    await page.getByRole('button', { name: 'Create Venue' }).click();
    await expect(page.getByLabel('Venue name')).toHaveAccessibleDescription('Use 100 characters or fewer.');
  });

  test('creates the Venue and shows its name', async () => {
    await page.getByLabel('Venue name').fill(venueName);
    await page.getByRole('button', { name: 'Create Venue' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(venueName);
    await expect(page.getByText('Timezone: Europe/London')).toBeVisible();
  });

  test('opens Upgrade to Pro from the header, showing Pro coming soon with no price or purchase', async () => {
    await page.getByRole('banner').getByRole('button', { name: 'Upgrade to Pro' }).click();
    const dialog = page.getByRole('dialog', { name: 'Upgrade to Pro' });
    await expect(dialog.getByRole('heading', { name: 'Pro', exact: true })).toBeVisible();
    await expect(dialog.getByText('Coming soon', { exact: true })).toBeVisible();
    await expect(dialog.getByText('An email Reminder the day before each Shift')).toBeVisible();
    await expect(dialog.getByText(/^Coming later: Draft with AI/)).toBeVisible();
    await expect(dialog).not.toContainText('£');
    await expect(dialog.getByRole('link')).toHaveCount(0);
    await expect(dialog.getByRole('button')).toHaveText(['Close']);
  });

  test('closes the Pro dialog with Close', async () => {
    await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('keeps the header on one line on a phone, with Pro in its menu', async () => {
    await resizeWindow(page, { width: 390, height: 844 });
    const menuButton = page.getByRole('banner').getByRole('button', { name: 'Menu' });
    await expect(menuButton).toBeInViewport();
    const pageWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(pageWidth).toBeLessThanOrEqual(390);
  });

  test('opens the Pro dialog on a phone', async () => {
    await page.getByRole('banner').getByRole('button', { name: 'Menu' }).click();
    await page.getByRole('menuitem', { name: 'Upgrade to Pro' }).click();
    const dialog = page.getByRole('dialog', { name: 'Upgrade to Pro' });
    await expect(dialog.getByText('Coming soon', { exact: true })).toBeVisible();
    await dialog.evaluate((element) => Promise.all(element.getAnimations().map((animation) => animation.finished)));
  });

  test('closes the Pro dialog with Escape', async () => {
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('fills a phone screen with the Pro dialog, and closes it on Back without leaving the Venue', async ({
    browser,
    browserName,
  }, testInfo) => {
    const phone = await openJourneyPage(browser, phoneOptions(browser));
    await phone.goto('/login');
    await phone.getByLabel('Email').fill(email);
    await phone.getByLabel('Password').fill(password);
    await phone.getByRole('button', { name: 'Log in' }).click();
    const menuButton = phone.getByRole('banner').getByRole('button', { name: 'Menu' });
    await menuButton.click();
    await phone.getByRole('menuitem', { name: 'Upgrade to Pro' }).click();
    const dialog = phone.getByRole('dialog', { name: 'Upgrade to Pro' });
    await expect.poll(() => dialog.boundingBox()).toEqual({ x: 0, y: 0, ...phone.viewportSize() });
    await screenshotCloseUp(dialog, { name: 'upgrade-phone', browserName, testInfo });
    const url = phone.url();
    await phone.goBack();
    await expect(dialog).toHaveCount(0);
    await expect(phone).toHaveURL(url);
    await expect(menuButton).toBeVisible();
    await phone.close();
  });

  test('renames the Venue', async () => {
    await resizeWindow(page, { width: 1280, height: 720 });
    await page.getByLabel('Venue name').fill(renamedVenue);
    await page.getByRole('button', { name: 'Save name' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(renamedVenue);
  });

  test('shows the down banner, with no toast or form error, and keeps the new name, when saving the name fails before reaching the API', async () => {
    await failRenameRequests();
    await page.getByLabel('Venue name').fill('The Bell and Anchor');
    await page.getByRole('button', { name: 'Save name' }).click();
    await expect(page.getByRole('alert').filter({ hasText: "Can't reach Rota Ready. Trying again…" })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Save name' })).toBeEnabled();
    expect(await mostToastsShownWhileTimePasses(page, 1000)).toBe(0);
    await expect(page.locator('form').getByRole('alert')).toHaveCount(0);
    await expect(page.getByLabel('Venue name')).toHaveValue('The Bell and Anchor');
    await page.getByLabel('Venue name').fill(renamedVenue);
    await page.unroute('**/api/venues/*');
    await page.getByRole('button', { name: 'Try again now' }).click();
    await expect(toast().filter({ hasText: 'Back online' })).toBeVisible();
    await dismissToasts();
  });

  test('calls no hosted Supabase host at any step, from sign-up to renaming the Venue', () => {
    expect(hostedSupabaseRequests).toEqual([]);
  });
});
