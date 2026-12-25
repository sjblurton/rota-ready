import { expect, test, type Page } from '@playwright/test';
import { openJourneyPage, screenshotStep } from './journey-page';
import { resizeWindow } from './resize-window';
import { createVenue, logIn, signUpOwner, type Owner } from './seed';

const venueName = 'The Red Lion';
const phone = { width: 390, height: 844 };
const computer = { width: 1280, height: 800 };

test.describe.serial('Resizing the window in a journey', () => {
  let page: Page;
  let owner: Owner;

  function phoneHeader() {
    return page.locator('[data-slot=phone-header]');
  }

  function isPhoneHeaderOnScreenNow() {
    return page.evaluate(() => document.querySelector('[data-slot=phone-header]') !== null);
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    await createVenue(owner, { name: venueName, timeZone: 'Europe/London' });
    page = await openJourneyPage(browser);
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo });
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test('returns on a page that has one layout', async () => {
    await page.goto('/');
    await resizeWindow(page, phone);
    await resizeWindow(page, computer);
    expect(page.viewportSize()).toEqual(computer);
  });

  test('returns once the phone layout is on the screen', async () => {
    await logIn(page, owner, venueName);
    await expect(page.getByRole('banner')).toBeVisible();
    await resizeWindow(page, phone);
    expect(await isPhoneHeaderOnScreenNow()).toBe(true);
  });

  test('returns once the computer layout is on the screen', async () => {
    await resizeWindow(page, computer);
    expect(await isPhoneHeaderOnScreenNow()).toBe(false);
  });

  test('returns with the old layout while an open dialog holds it', async () => {
    await resizeWindow(page, phone);
    await page.getByRole('tab', { name: 'Staff' }).click();
    await page.getByRole('button', { name: 'Add a staff member' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await resizeWindow(page, computer);
    expect(await isPhoneHeaderOnScreenNow()).toBe(true);
    await page.getByRole('dialog').getByRole('button', { name: 'Back' }).click();
    await expect(phoneHeader()).toHaveCount(0);
  });
});
