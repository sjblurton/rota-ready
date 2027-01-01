import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { expect, test, type Browser, type Locator, type Page } from '@playwright/test';
import { addDays, formatLocalDate, weekStartOf } from '@rota-ready/shared';
import { OWNER_PASSWORD, signUpOwner, type Credentials, weekHeadingName } from './seed';
import { resizeWindow } from './resize-window';

const SEEDED_OWNER = { email: 'dev@seeded.com', password: 'seeded' };
const SEEDED_VENUE = 'The Red Lion';
const NEW_OWNER_SHOWN_EMAIL = 'new-owner@example.com';
const TIME_ZONE = 'Europe/London';
const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true };

function fixedNow() {
  const now = new Date(process.env.FIXED_NOW ?? '');
  if (Number.isNaN(now.getTime())) {
    throw new TypeError('Run this from playwright.screens.config.ts, which sets FIXED_NOW');
  }
  return now;
}

const now = fixedNow();
const thisWeek = weekStartOf(now, TIME_ZONE);
const draftWeek = addDays(thisWeek, 14);

async function openFixedClockPage(browser: Browser, options: Parameters<Browser['newPage']>[0] = {}) {
  const page = await browser.newPage(options);
  await page.clock.setFixedTime(now);
  return page;
}

async function logInAs(page: Page, { email, password }: Credentials) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Log in' }).click();
}

function venueIdOf(page: Page) {
  const venueId = /\/venues\/([^/]+)/.exec(new URL(page.url()).pathname)?.[1];
  if (!venueId) {
    throw new Error(`Expected a Venue's page, not ${page.url()}`);
  }
  return venueId;
}

async function readyForScreenshot(page: Page) {
  await page.mouse.move(0, 0);
  await page.evaluate(() => document.fonts.ready);
}

test.describe('when nobody is signed in', () => {
  let page: Page;

  test.beforeEach(async ({ browser }) => {
    page = await openFixedClockPage(browser);
  });

  test.afterEach(async () => {
    await page.close();
  });

  test('the landing page', async () => {
    await page.goto('/');
    await expect(page.getByRole('region', { name: 'Plans' })).toBeVisible();
    await readyForScreenshot(page);
    await expect(page).toHaveScreenshot('landing-page.png', { fullPage: true });
  });

  test('the sign-up page', async () => {
    await page.goto('/signup');
    await expect(page.getByLabel('Password')).toBeVisible();
    await readyForScreenshot(page);
    await expect(page).toHaveScreenshot('sign-up.png');
  });

  test('the Check your email screen after signing up', async () => {
    await page.goto('/signup');
    await page.getByLabel('Email').fill(`key-screens-${randomUUID()}@example.com`);
    await page.getByLabel('Password').fill(OWNER_PASSWORD);
    await page.getByRole('button', { name: 'Create account' }).click();
    await expect(page.getByRole('heading', { name: 'Check your email' })).toBeVisible();
    await page.getByText(/^We sent a link to /).evaluate((sentTo, sameEveryRun) => {
      sentTo.textContent = sameEveryRun;
    }, `We sent a link to ${NEW_OWNER_SHOWN_EMAIL}.`);
    await readyForScreenshot(page);
    await expect(page).toHaveScreenshot('check-your-email.png');
  });

  test('the expired confirmation link', async () => {
    await page.goto('/confirm-email');
    await expect(page.getByRole('heading', { name: 'That link has expired' })).toBeVisible();
    await readyForScreenshot(page);
    await expect(page).toHaveScreenshot('confirmation-link-expired.png');
  });

  test('the log-in page', async () => {
    await page.goto('/login');
    await expect(page.getByRole('button', { name: 'Log in' })).toBeVisible();
    await readyForScreenshot(page);
    await expect(page).toHaveScreenshot('log-in.png');
  });

  test('the forgot password page', async () => {
    await page.goto('/forgot-password');
    await expect(page.getByRole('heading', { name: 'Reset your password' })).toBeVisible();
    await readyForScreenshot(page);
    await expect(page).toHaveScreenshot('forgot-password.png');
  });

  test('the expired password reset link', async () => {
    await page.goto('/reset-password');
    await expect(page.getByRole('heading', { name: 'That link has expired' })).toBeVisible();
    await readyForScreenshot(page);
    await expect(page).toHaveScreenshot('reset-link-expired.png');
  });

  test('choosing a new password', async () => {
    await page.goto('/reset-password#token_hash=a-link');
    await expect(page.getByRole('heading', { name: 'Choose a new password' })).toBeVisible();
    await readyForScreenshot(page);
    await expect(page).toHaveScreenshot('new-password.png');
  });

  test('the Getting started page', async () => {
    await page.goto('/help');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await readyForScreenshot(page);
    await expect(page).toHaveScreenshot('getting-started.png', { fullPage: true });
  });
});

test.describe('when a new Owner has no Venue yet', () => {
  let page: Page;
  let email: string;

  test.beforeEach(async ({ browser, baseURL }) => {
    const owner = await signUpOwner(baseURL);
    await owner.api.dispose();
    email = owner.email;
    page = await openFixedClockPage(browser);
    await logInAs(page, owner);
    await expect(page.getByLabel('Venue name')).toBeVisible();
  });

  test.afterEach(async () => {
    await page.close();
  });

  test('onboarding asks for the Venue', async () => {
    await page
      .getByRole('banner')
      .getByText(email)
      .evaluate((shownEmail, sameEveryRun) => {
        shownEmail.textContent = sameEveryRun;
      }, NEW_OWNER_SHOWN_EMAIL);
    await readyForScreenshot(page);
    await expect(page).toHaveScreenshot('onboarding.png');
  });
});

test.beforeAll(() => {
  execFileSync('pnpm', ['--filter', '@rota-ready/api', 'db:seed'], { stdio: 'inherit' });
});

type OpenWeekArguments = { weekStart: string; department?: string };

test.describe.serial('when the Owner of the busy Venue is signed in', () => {
  let page: Page;
  let venueId: string;

  async function screenshotAndClose(dialog: Locator, screen: string, options: { mask?: Locator[] } = {}) {
    await readyForScreenshot(page);
    await expect(page).toHaveScreenshot(screen, options);
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
  }

  function rotaGrid() {
    return page.getByRole('table', { name: 'Rota' });
  }

  async function openWeek({ weekStart, department = 'Kitchen' }: OpenWeekArguments) {
    await page.goto(`/venues/${venueId}/rota/${weekStart}`);
    await page.getByRole('tablist', { name: 'Departments' }).getByRole('tab', { name: department }).click();
    await expect(page.getByRole('heading', { name: weekHeadingName(weekStart) })).toBeVisible();
    await expect(rotaGrid()).toBeVisible();
  }

  test.beforeAll(async ({ browser }) => {
    page = await openFixedClockPage(browser);
    await logInAs(page, SEEDED_OWNER);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(SEEDED_VENUE, { timeout: 15_000 });
    venueId = venueIdOf(page);
  });

  test.afterAll(async () => {
    await page.close();
  });

  test("this Week's Kitchen Rota, with a Changed and a Removed Shift", async () => {
    await openWeek({ weekStart: thisWeek });
    await readyForScreenshot(page);
    await expect(page).toHaveScreenshot('rota-this-week-kitchen.png', { fullPage: true });
  });

  test('Send Updates lists who to tell, with what changed', async () => {
    await page.getByRole('button', { name: 'Send Updates' }).click();
    const dialog = page.getByRole('alertdialog');
    await expect(dialog).toBeVisible();
    await screenshotAndClose(dialog, 'send-updates.png');
  });

  test("this Week's Bar Rota", async () => {
    await openWeek({ weekStart: thisWeek, department: 'Bar' });
    await readyForScreenshot(page);
    await expect(page).toHaveScreenshot('rota-this-week-bar.png', { fullPage: true });
  });

  test('editing a Shift', async () => {
    await openWeek({ weekStart: thisWeek });
    await rotaGrid()
      .getByRole('row', { name: 'Priya Shah' })
      .getByRole('button', { name: /^Edit Priya Shah's Shift/ })
      .first()
      .click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await screenshotAndClose(page.getByRole('dialog'), 'edit-shift.png');
  });

  test('the Draft Week with a Special Day', async () => {
    await openWeek({ weekStart: draftWeek });
    await readyForScreenshot(page);
    await expect(page).toHaveScreenshot('rota-draft-week.png', { fullPage: true });
  });

  test('Compare shows the last 4 Weeks with the Draft', async () => {
    await page.getByRole('button', { name: 'Compare' }).click();
    const compared = page.getByRole('dialog').getByRole('list', { name: 'Staff Members compared' });
    await expect(compared).toBeVisible();
    await readyForScreenshot(page);
    await expect(page).toHaveScreenshot('compare.png');
    await compared.getByRole('button').first().click();
    await expect(page.getByRole('dialog').getByRole('table').first()).toBeVisible();
    await readyForScreenshot(page);
    await expect(page).toHaveScreenshot('compare-person.png');
    await page.keyboard.press('Escape');
    await expect(compared).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('adding a Shift', async () => {
    await page.getByRole('button', { name: `Add Shift for Priya Shah, ${formatLocalDate(draftWeek)}` }).click();
    await expect(page.getByRole('dialog', { name: 'Add a Shift' })).toBeVisible();
    await screenshotAndClose(page.getByRole('dialog'), 'add-shift.png');
  });

  test('Publish asks before telling the staff', async () => {
    await page.getByRole('button', { name: 'Publish' }).click();
    await expect(page.getByRole('alertdialog')).toBeVisible();
    await screenshotAndClose(page.getByRole('alertdialog'), 'publish-rota.png');
  });

  test('the Staff tab', async () => {
    await page.getByRole('tab', { name: 'Staff' }).click();
    await expect(page.getByRole('table', { name: 'Staff' })).toBeVisible();
    await readyForScreenshot(page);
    await expect(page).toHaveScreenshot('staff.png', { fullPage: true });
  });

  test('the header, tabs and Settings on a phone', async () => {
    await resizeWindow(page, PHONE.viewport);
    await page.goto(`/venues/${venueId}`);
    await expect(page.getByRole('list', { name: 'Settings' })).toBeVisible();
    await readyForScreenshot(page);
    await expect(page).toHaveScreenshot('phone-settings.png');
    await page.getByRole('banner').getByRole('button', { name: 'Menu' }).click();
    await expect(page.getByRole('menu')).toBeVisible();
    await readyForScreenshot(page);
    await expect(page).toHaveScreenshot('phone-header-menu.png');
    await page.keyboard.press('Escape');
    await page.getByRole('tab', { name: 'Staff' }).click();
    await expect(page.getByRole('list', { name: 'Staff' })).toBeVisible();
    await readyForScreenshot(page);
    await expect(page).toHaveScreenshot('phone-staff.png');
    await resizeWindow(page, { width: 1280, height: 720 });
    await page.getByRole('tab', { name: 'Staff' }).click();
    await expect(page.getByRole('table', { name: 'Staff' })).toBeVisible();
  });

  test("a Staff Member's sections, with Hours open", async () => {
    await page.getByRole('button', { name: "edit Aisha Khan's hours" }).click();
    await expect(page.getByRole('region', { name: 'Aisha Khan' })).toBeVisible();
    await readyForScreenshot(page);
    await expect(page).toHaveScreenshot('staff-member-details.png', { fullPage: true });
    await page.getByRole('button', { name: 'Close Aisha Khan' }).click();
    await expect(page.getByRole('region', { name: 'Aisha Khan' })).toHaveCount(0);
  });

  test("a Staff Member's Staff Link", async () => {
    await page.getByRole('button', { name: 'Staff Link for Sam Jones' }).click();
    const link = page.getByRole('dialog').getByLabel('Link', { exact: true });
    await expect(link).toHaveValue(/\/s\/[\w-]{43}$/);
    await screenshotAndClose(page.getByRole('dialog'), 'staff-link-dialog.png', { mask: [link] });
  });

  test('Settings', async () => {
    await page.getByRole('tab', { name: 'Settings' }).click();
    await expect(page.getByRole('button', { name: 'Add Special Day' })).toBeVisible();
    await readyForScreenshot(page);
    await expect(page).toHaveScreenshot('settings.png', { fullPage: true });
  });

  test('editing Opening Hours', async () => {
    await page.getByRole('button', { name: "Edit Tuesday's Opening Hours" }).first().click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await screenshotAndClose(page.getByRole('dialog'), 'edit-opening-hours.png');
  });

  test('adding a Special Day', async () => {
    await page.getByRole('button', { name: 'Add Special Day' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await screenshotAndClose(page.getByRole('dialog'), 'add-special-day.png');
  });

  test('managing Roles', async () => {
    await page.getByRole('button', { name: 'Manage Roles' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await screenshotAndClose(page.getByRole('dialog'), 'manage-roles.png');
  });

  test("this Week's Rota on a phone", async ({ browser }) => {
    const phonePage = await openFixedClockPage(browser, PHONE);
    await logInAs(phonePage, SEEDED_OWNER);
    await expect(phonePage.getByRole('heading', { level: 1 })).toHaveText(SEEDED_VENUE, { timeout: 15_000 });
    await phonePage.goto(`/venues/${venueId}/rota/${thisWeek}`);
    await expect(phonePage.getByRole('table', { name: 'Rota' })).toBeVisible();
    await readyForScreenshot(phonePage);
    await expect(phonePage).toHaveScreenshot('rota-phone-week.png', { fullPage: true });
    await phonePage.close();
  });

  test('Draft with AI, adding someone and Shift Needs on a phone', async ({ browser }) => {
    const phonePage = await openFixedClockPage(browser, PHONE);
    await logInAs(phonePage, SEEDED_OWNER);
    await expect(phonePage.getByRole('heading', { level: 1 })).toHaveText(SEEDED_VENUE, { timeout: 15_000 });
    await phonePage.goto(`/venues/${venueId}/rota/${draftWeek}`);
    await expect(phonePage.getByRole('table', { name: 'Rota' })).toBeVisible();
    const actions = phonePage.getByRole('region', { name: 'Rota actions' });
    const more = phonePage.getByRole('dialog', { name: 'More' });
    for (const [action, screen] of [
      ['Draft with AI', 'phone-draft-with-ai.png'],
      ['Add someone to the Rota', 'phone-add-someone.png'],
    ] as const) {
      await actions.getByRole('button', { name: 'More' }).click();
      await more.getByRole('button', { name: action }).click();
      const dialog = phonePage.getByRole('dialog', { name: action });
      await expect(dialog).toBeVisible();
      await readyForScreenshot(phonePage);
      await expect(phonePage).toHaveScreenshot(screen);
      await dialog.getByRole('button', { name: 'Back' }).click();
      await expect(dialog).toHaveCount(0);
    }
    await phonePage.goto(`/venues/${venueId}`);
    await phonePage.getByRole('button', { name: /^Opening Hours/ }).click();
    await phonePage.getByRole('button', { name: /^Friday/ }).click();
    const friday = phonePage.getByRole('dialog', { name: /^Friday/ });
    await friday.getByRole('button', { name: /^Shift Need 1:/ }).click();
    await friday.getByRole('button', { name: 'Add Shift Need' }).scrollIntoViewIfNeeded();
    await readyForScreenshot(phonePage);
    await expect(phonePage).toHaveScreenshot('phone-shift-needs.png');
    await phonePage.close();
  });
});

test.describe.serial('when Sam opens their Staff Link', () => {
  let samsStaffLink: string;

  test.beforeAll(async ({ browser }) => {
    const ownerPage = await openFixedClockPage(browser);
    await logInAs(ownerPage, SEEDED_OWNER);
    await expect(ownerPage.getByRole('heading', { level: 1 })).toHaveText(SEEDED_VENUE, { timeout: 15_000 });
    await ownerPage.getByRole('tab', { name: 'Staff' }).click();
    await ownerPage.getByRole('button', { name: 'Staff Link for Sam Jones' }).click();
    const link = ownerPage.getByRole('dialog').getByLabel('Link', { exact: true });
    await expect(link).toHaveValue(/\/s\/[\w-]{43}$/);
    samsStaffLink = await link.inputValue();
    await ownerPage.close();
  });

  for (const [device, screen, options] of [
    ['on a desktop', 'staff-link.png', {}],
    ['on a phone', 'staff-link-phone.png', PHONE],
  ] as const) {
    test(device, async ({ browser }) => {
      const staffLinkPage = await openFixedClockPage(browser, options);
      await staffLinkPage.goto(samsStaffLink);
      await expect(staffLinkPage.getByRole('heading', { name: 'Hi Sam' })).toBeVisible();
      await readyForScreenshot(staffLinkPage);
      await expect(staffLinkPage).toHaveScreenshot(screen, { fullPage: true });
      await staffLinkPage.close();
    });
  }

  test('and then the whole Rota on a phone', async ({ browser }) => {
    const staffLinkPage = await openFixedClockPage(browser, PHONE);
    await staffLinkPage.goto(`${samsStaffLink}?rota=true`);
    await expect(staffLinkPage.getByRole('table', { name: 'Rota' })).toBeVisible();
    await readyForScreenshot(staffLinkPage);
    await expect(staffLinkPage).toHaveScreenshot('staff-link-whole-rota-phone.png', { fullPage: true });
    await staffLinkPage.close();
  });
});
