import { expect, test, type Page } from '@playwright/test';
import { openJourneyPage } from './journey-page';

function doNothing() {}

test.describe.serial("When the app's code is still downloading", () => {
  let page: Page;
  let releaseScripts = doNothing;

  function bootSpinner() {
    return page.locator('[data-boot-loading]');
  }

  test.beforeAll(async ({ browser }) => {
    page = await openJourneyPage(browser);
    const scriptsReleased: PromiseWithResolvers<void> = Promise.withResolvers();
    releaseScripts = scriptsReleased.resolve;
    await page.route(
      (url) => url.pathname.endsWith('.js') || url.pathname.endsWith('.tsx') || url.pathname.endsWith('.ts'),
      async (route) => {
        await scriptsReleased.promise;
        await route.continue();
      },
    );
    await page.goto('/', { waitUntil: 'commit' });
  });

  test.afterAll(async () => {
    await page.close();
  });

  test('shows a spinner from the page itself, before any of the code has run', async () => {
    await expect(bootSpinner()).toBeVisible();
  });

  test('replaces the spinner with the app once the code has loaded', async () => {
    releaseScripts();
    await expect(
      page.getByRole('heading', { level: 1, name: 'Weekly staff rotas for UK bars and restaurants' }),
    ).toBeVisible();
    await expect(bootSpinner()).toHaveCount(0);
  });
});
