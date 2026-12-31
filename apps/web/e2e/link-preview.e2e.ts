import { readFileSync } from 'node:fs';
import { expect, test, type APIResponse, type Page } from '@playwright/test';

const PICTURE_KEPT_BY_SCREENSHOTS = new URL('../../../docs/images/social-preview.png', import.meta.url);
const PNG_WIDTH_AT = 16;
const PNG_HEIGHT_AT = 20;

test.describe.serial('when an app that makes link previews reads the page without running its code', () => {
  let page: Page;
  let picture: APIResponse;
  let pictureBytes: Buffer;

  test.beforeAll(async ({ browser }) => {
    page = await browser.newPage({ javaScriptEnabled: false });
    await page.goto('/');
    const address = await tag('og:image').getAttribute('content');
    picture = await page.request.get(new URL(address ?? '').pathname);
    pictureBytes = await picture.body();
  });

  test.afterAll(async () => {
    await page.close();
  });

  test('finds the name of the app', async () => {
    await expect(tag('og:title')).toHaveAttribute('content', 'Rota Ready');
  });

  test('finds what the app is for', async () => {
    await expect(tag('og:description')).toHaveAttribute('content', 'Staff rotas for UK pubs and restaurants');
  });

  test('finds the kind of page', async () => {
    await expect(tag('og:type')).toHaveAttribute('content', 'website');
  });

  test('is asked to show the picture large', async () => {
    await expect(tag('twitter:card')).toHaveAttribute('content', 'summary_large_image');
  });

  test('finds the picture at a full address on the live app', async () => {
    await expect(tag('og:image')).toHaveAttribute('content', 'https://rotaready.dev/social-preview.png');
  });

  test('finds the kind of picture', async () => {
    await expect(tag('og:image:type')).toHaveAttribute('content', 'image/png');
  });

  test("finds the picture's real width", async () => {
    await expect(tag('og:image:width')).toHaveAttribute('content', String(pictureBytes.readUInt32BE(PNG_WIDTH_AT)));
  });

  test("finds the picture's real height", async () => {
    await expect(tag('og:image:height')).toHaveAttribute('content', String(pictureBytes.readUInt32BE(PNG_HEIGHT_AT)));
  });

  test('finds words for someone who cannot see the picture', async () => {
    await expect(tag('og:image:alt')).toHaveAttribute('content', /staff rota on a computer/);
  });

  test('finds no address for the page itself, so a Staff Link stays its own link', async () => {
    await expect(tag('og:url')).toHaveCount(0);
  });

  test('finds no canonical address either, so a Staff Link is not taken for the home page', async () => {
    await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
  });

  test('is served the picture as an image', () => {
    expect(picture.headers()['content-type']).toBe('image/png');
  });

  test('is served the picture that pnpm screenshots keeps up to date', () => {
    expect(pictureBytes.equals(readFileSync(PICTURE_KEPT_BY_SCREENSHOTS))).toBe(true);
  });

  test('is served a picture small enough for WhatsApp', () => {
    expect(pictureBytes.byteLength).toBeLessThan(300_000);
  });

  function tag(name: string) {
    return page.locator(`meta[property="${name}"], meta[name="${name}"]`);
  }
});
