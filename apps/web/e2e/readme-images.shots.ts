import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { expect, test, type Browser, type Locator, type Page } from '@playwright/test';
import { answerGovUkWith } from './gov-uk-stub';
import { logIn, signInOwner, staffLinkOf, staffMemberNamed, type Owner } from './seed';

const IMAGES = new URL('../../../docs/images/', import.meta.url);
const SEEDED_OWNER = { email: 'dev@seeded.com', password: 'seeded' };
const SEEDED_VENUE = 'The Red Lion';
const DESKTOP = { viewport: { width: 1280, height: 960 }, deviceScaleFactor: 2, colorScheme: 'light' as const };
const PHONE = {
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  colorScheme: 'light' as const,
};
const WEBP_QUALITY = 0.8;
const MAX_IMAGE_BYTES = 200_000;

async function saveAsWebp(browser: Browser, png: Buffer, name: string) {
  const converter = await browser.newPage();
  const dataUrl = await converter.evaluate(
    async ({ pngBase64, quality }) => {
      const image = new Image();
      image.src = `data:image/png;base64,${pngBase64}`;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      canvas.getContext('2d')?.drawImage(image, 0, 0);
      return canvas.toDataURL('image/webp', quality);
    },
    { pngBase64: png.toString('base64'), quality: WEBP_QUALITY },
  );
  await converter.close();
  const webp = Buffer.from(dataUrl.slice(dataUrl.indexOf(',') + 1), 'base64');
  expect(webp.byteLength, `${name}.webp is too big for the landing page and README`).toBeLessThan(MAX_IMAGE_BYTES);
  writeFileSync(new URL(`${name}.webp`, IMAGES), webp);
}

async function scrollToVenueName(page: Page) {
  await page.getByRole('heading', { level: 1 }).evaluate((venueName) => {
    venueName.scrollIntoView();
    window.scrollBy(0, -32);
  });
}

async function shoot(browser: Browser, page: Page, name: string, element?: Locator) {
  await page.mouse.move(0, 0);
  await saveAsWebp(browser, await (element ?? page).screenshot(), name);
}

function venueIdOf(page: Page) {
  const venueId = /\/venues\/([^/]+)/.exec(new URL(page.url()).pathname)?.[1];
  if (!venueId) throw new Error(`Expected a Venue's page, not ${page.url()}`);
  return venueId;
}

test.describe.serial('README and landing page images', () => {
  let browser: Browser;
  let page: Page;
  let owner: Owner;
  let venueId: string;

  test.beforeAll(async ({ browser: launched, baseURL }) => {
    execFileSync('pnpm', ['--filter', '@rota-ready/api', 'db:seed'], { stdio: 'inherit' });
    await answerGovUkWith({ englandAndWales: [], scotland: [], northernIreland: [] });
    browser = launched;
    page = await browser.newPage(DESKTOP);
    owner = await signInOwner(baseURL, SEEDED_OWNER);
    await logIn(page, owner, SEEDED_VENUE);
    venueId = venueIdOf(page);
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test('the Rota grid for this Week', async () => {
    await page.goto(`/venues/${venueId}/rota`);
    await expect(page.getByRole('table').first()).toBeVisible();
    await scrollToVenueName(page);
    await shoot(browser, page, 'rota-grid');
  });

  test('Send Updates listing who to tell, with what changed', async () => {
    await page.getByRole('button', { name: 'Send Updates' }).click();
    const dialog = page.getByRole('alertdialog');
    await dialog.getByRole('button', { name: 'Send Updates' }).click();
    await expect(dialog.getByRole('list', { name: 'Staff Members to notify' })).toBeVisible();
    await shoot(browser, page, 'send-updates', dialog);
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
  });

  test('the Staff tab with Hours and Unavailable dates', async () => {
    await page.goto(`/venues/${venueId}/staff`);
    await expect(page.getByText('Priya Shah')).toBeVisible();
    await scrollToVenueName(page);
    await shoot(browser, page, 'staff-tab');
  });

  test('Settings with Department hours', async () => {
    await page.goto(`/venues/${venueId}`);
    const usualWeek = page
      .locator('[data-slot="card"]')
      .filter({ has: page.getByRole('heading', { name: 'A usual week' }) });
    await expect(usualWeek).toBeVisible();
    await shoot(browser, page, 'settings-department-hours', usualWeek);
  });

  test("a Staff Member's Staff Link on a phone", async () => {
    const staffLink = await staffLinkOf(owner, venueId, (await staffMemberNamed(owner, venueId, 'Sam Jones')).id);
    const phone = await browser.newPage(PHONE);
    await phone.goto(staffLink);
    await expect(phone.getByRole('heading', { name: 'Hi Sam' })).toBeVisible();
    await shoot(browser, phone, 'staff-link-phone');
    await phone.close();
  });

  test('the landing page a signed-out visitor sees', async () => {
    const visitor = await browser.newPage({ ...DESKTOP, deviceScaleFactor: 1 });
    await visitor.goto('/');
    await expect(visitor.getByRole('img', { name: /Rota grid/ })).toBeVisible();
    await saveAsWebp(browser, await visitor.screenshot({ fullPage: true }), 'landing-page');
    await visitor.close();
  });
});
