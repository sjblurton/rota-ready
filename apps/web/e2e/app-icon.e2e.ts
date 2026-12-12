import { expect, test, type Page } from '@playwright/test';
import { openJourneyPage } from './journey-page';

test.describe.serial('The Rota Ready logo', () => {
  let page: Page;

  async function iconServedAt(selector: string) {
    const href = await page.locator(selector).getAttribute('href');
    expect(href).not.toBeNull();
    return page.request.get(href ?? '');
  }

  test.beforeAll(async ({ browser }) => {
    page = await openJourneyPage(browser);
    await page.goto('/');
  });

  test.afterAll(async () => {
    await page.close();
  });

  test('is the browser tab icon, as an SVG', async () => {
    const icon = await iconServedAt('link[rel="icon"][type="image/svg+xml"]');
    expect(icon.ok()).toBe(true);
    expect(await icon.text()).toContain('#009966');
  });

  test('has an ICO fallback for browsers without SVG icons', async () => {
    const icon = await iconServedAt('link[rel="icon"][href$=".ico"]');
    expect(icon.ok()).toBe(true);
  });

  test('is the home-screen icon on an iPhone', async () => {
    const icon = await iconServedAt('link[rel="apple-touch-icon"]');
    expect(icon.ok()).toBe(true);
    expect(icon.headers()['content-type']).toContain('image/png');
  });

  test("sits beside the app name in the header, without changing the link's name", async () => {
    const homeLink = page.getByRole('banner').getByRole('link', { name: 'Rota Ready home' });
    await expect(homeLink.locator('img[src="/favicon.svg"]')).toBeVisible();
    await expect(homeLink).toHaveText('Rota Ready');
  });
});
