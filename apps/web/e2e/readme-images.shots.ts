import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { addDays } from '@rota-ready/shared';
import { STUB_FILL_THE_WEEK } from './anthropic-stub';
import { gifOf, type Shot } from './gif-of-shots';
import { answerGovUkWith } from './gov-uk-stub';
import { required } from './required';
import { SOCIAL_PREVIEW_SIZE, socialPreviewOf } from './social-preview';
import { logIn, signInOwner, thisWeekShownTo, type Owner } from './seed';

const IMAGES = new URL('../../../docs/images/', import.meta.url);
const SEEDED_OWNER = { email: 'dev@seeded.com', password: 'seeded' };
const SEEDED_VENUE = 'The Red Lion';
const DESKTOP = { viewport: { width: 1280, height: 960 }, deviceScaleFactor: 2, colorScheme: 'light' as const };
const PHONE = {
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 1,
  isMobile: true,
  hasTouch: true,
  colorScheme: 'light' as const,
};
const WEBP_QUALITY = 0.8;
const MAX_IMAGE_BYTES = 200_000;
const INSTRUCTIONS_HOLD_MS = 1500;
const GRID_FILLED_HOLD_MS = 2500;
const ANSWER_HOLD_MS = 6000;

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

async function recordUntil(page: Page, isDone: () => Promise<boolean>) {
  const shots: Shot[] = [];
  do {
    const png = await page.screenshot();
    const previous = shots.at(-1);
    if (!previous || !previous.png.equals(png)) {
      shots.push({ png, at: performance.now() });
    }
  } while (!(await isDone()));
  shots.push({ png: await page.screenshot(), at: performance.now() });
  return shots;
}

type WithStillsAroundArguments = { asked: Buffer; answered: Buffer };

function withStillsAround(filling: Shot[], { asked, answered }: WithStillsAroundArguments) {
  const startedAt = required(filling[0], 'Nothing was recorded').at;
  const finishedAt = required(filling.at(-1), 'Nothing was recorded').at;
  const answeredAt = finishedAt + GRID_FILLED_HOLD_MS;
  return [
    { png: asked, at: startedAt - INSTRUCTIONS_HOLD_MS },
    ...filling,
    { png: answered, at: answeredAt },
    { png: answered, at: answeredAt + ANSWER_HOLD_MS },
  ];
}

async function saveAsGif(browser: Browser, shots: Shot[], name: string) {
  const gif = await gifOf(browser, { shots });
  expect(gif.byteLength, `${name}.gif is too big for the README`).toBeLessThan(MAX_IMAGE_BYTES);
  writeFileSync(new URL(`${name}.gif`, IMAGES), gif);
}

async function scrollToVenueName(page: Page) {
  await page.getByRole('heading', { level: 1 }).evaluate((venueName) => {
    venueName.scrollIntoView();
    window.scrollBy(0, -32);
  });
}

function venueIdOf(page: Page) {
  const venueId = /\/venues\/([^/]+)/.exec(new URL(page.url()).pathname)?.[1];
  if (!venueId) {
    throw new Error(`Expected a Venue's page, not ${page.url()}`);
  }
  return venueId;
}

test.describe.serial('README, landing page and shared link images', () => {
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

  test('the Rota grid for this Week, which the landing page shows', async () => {
    await page.goto(`/venues/${venueId}/rota`);
    await expect(page.getByRole('table').first()).toBeVisible();
    await scrollToVenueName(page);
    await page.mouse.move(0, 0);
    await saveAsWebp(browser, await page.screenshot(), 'rota-grid');
  });

  test('the picture for shared links', async () => {
    const card = await browser.newPage({ viewport: SOCIAL_PREVIEW_SIZE });
    const logo = readFileSync(new URL('../public/favicon.svg', import.meta.url));
    const rota = await page.getByRole('table').first().screenshot();
    await card.setContent(socialPreviewOf({ logo, rota }));
    await card.evaluate(() => Promise.all(Array.from(document.images, (image) => image.decode())));
    const png = await card.screenshot();
    expect(png.byteLength, 'GitHub refuses a social preview of 1 MB or more').toBeLessThan(1_000_000);
    writeFileSync(new URL('social-preview.png', IMAGES), png);
    await card.close();
  });

  test('Draft with AI filling a Draft Week on a phone, answered by the e2e stub', async () => {
    const draftWeek = addDays(await thisWeekShownTo(page, venueId), 21);
    const phone = await browser.newPage({ ...PHONE, reducedMotion: 'reduce' });
    await logIn(phone, owner, SEEDED_VENUE);
    await phone.goto(`/venues/${venueId}/rota/${draftWeek}`);
    await phone.getByRole('main').getByRole('button', { name: 'Draft with AI' }).click();
    const dialog = phone.getByRole('dialog', { name: 'Draft with AI' });
    await dialog.getByRole('textbox', { name: /Instructions/ }).fill(STUB_FILL_THE_WEEK);
    const asked = await phone.screenshot();
    await dialog.getByRole('button', { name: 'Draft', exact: true }).click();
    await phone.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await phone.getByRole('table', { name: 'Rota' }).evaluate((grid) => grid.scrollIntoView());
    const finished = phone.getByText(/^Finished: \d+ Shifts? added/);
    const filling = await recordUntil(phone, async () => (await finished.count()) > 0);

    await phone.getByRole('button', { name: 'More' }).click();
    await phone.getByRole('dialog', { name: 'More' }).getByRole('button', { name: 'Draft with AI' }).click();
    await dialog.getByText('2 skipped', { exact: true }).click();
    await expect(dialog.getByText(/still needs a second Kitchen Porter/)).toBeVisible();
    await expect(dialog.getByText(/^Dan Price, /)).toBeVisible();
    await expect(phone.locator('[data-sonner-toast]')).toHaveCount(0, { timeout: 15_000 });
    const answered = await phone.screenshot();

    await saveAsGif(browser, withStillsAround(filling, { asked, answered }), 'draft-with-ai');
    await phone.close();
  });
});
