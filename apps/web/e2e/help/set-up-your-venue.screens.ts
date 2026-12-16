import { expect, test, type Browser, type Page } from '@playwright/test';
import { expectHelpScreenshot, openSeededVenue } from '../help-screen';
import { OWNER_PASSWORD, signUpOwner } from '../seed';

const TASK = 'set-up-your-venue';

async function openFixedClockPage(browser: Browser) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 });
  await page.clock.setFixedTime(new Date(process.env.FIXED_NOW ?? ''));
  return page;
}

test.describe.serial('Set up your Venue', () => {
  test('1. create the account', async ({ browser }) => {
    const page = await openFixedClockPage(browser);
    await page.goto('/signup');
    const create = page.getByRole('button', { name: 'Create account' });
    await expect(create).toBeVisible();
    await expectHelpScreenshot(page, {
      task: TASK,
      stepNumber: 1,
      targets: [page.getByLabel('Email'), page.getByLabel('Password', { exact: true }), create],
      padding: { x: 60, y: 90 },
    });
    await page.close();
  });

  test('2. name the Venue and choose its Timezone', async ({ browser, baseURL }) => {
    const owner = await signUpOwner(baseURL);
    await owner.api.dispose();
    const page = await openFixedClockPage(browser);
    await page.goto('/login');
    await page.getByLabel('Email').fill(owner.email);
    await page.getByLabel('Password').fill(OWNER_PASSWORD);
    await page.getByRole('button', { name: 'Log in' }).click();
    const create = page.getByRole('button', { name: 'Create venue' });
    await expect(create).toBeVisible();
    await expectHelpScreenshot(page, {
      task: TASK,
      stepNumber: 2,
      targets: [page.getByLabel('Venue name'), page.getByLabel('Timezone'), create],
      padding: { x: 60, y: 80 },
    });
    await page.close();
  });

  test.describe('on the Settings tab', () => {
    let page: Page;

    test.beforeAll(async ({ browser }) => {
      ({ page } = await openSeededVenue(browser));
      await page.getByRole('tab', { name: 'Settings' }).click();
      await expect(page.getByRole('heading', { name: 'A usual week' })).toBeVisible();
    });

    test.afterAll(async () => {
      await page.close();
    });

    test('3. click Manage Roles', async () => {
      const manage = page.getByRole('button', { name: 'Manage Roles' });
      await expectHelpScreenshot(page, { task: TASK, stepNumber: 3, targets: [manage], padding: { x: 560, y: 110 } });
    });

    test('4. click Edit on a day', async () => {
      const edit = page.getByRole('button', { name: "Edit Tuesday's Opening Hours" });
      await expectHelpScreenshot(page, { task: TASK, stepNumber: 4, targets: [edit], padding: { x: 230, y: 90 } });
    });
  });
});
