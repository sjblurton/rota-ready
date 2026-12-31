import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { addDays } from '@rota-ready/shared';
import { STUB_FILL_THE_WEEK } from './anthropic-stub';
import { gifOf, type Shot } from './gif-of-shots';
import { answerGovUkWith } from './gov-uk-stub';
import { required } from './required';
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
const SOCIAL_PREVIEW_SIZE = { width: 1280, height: 640 };
const DRAFTED_SHIFTS = 20;
const QUIET_ROWS = [/Dan Price/, /Kit Morgan/];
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

type PhoneRotaOfArguments = { owner: Owner; path: string };

type SocialPreviewOfArguments = { logo: Buffer; computer: Buffer; phone: Buffer };

function socialPreviewOf({ logo, computer, phone }: SocialPreviewOfArguments) {
  return `<!doctype html>
<body style="margin: 0; width: 1280px; height: 640px; overflow: hidden; position: relative; background: #0f3d3e; color: #fff; font-family: system-ui, sans-serif">
  <header style="display: flex; align-items: center; gap: 24px; padding: 40px 48px">
    <img src="data:image/svg+xml;base64,${logo.toString('base64')}" width="96" height="96" alt="Rota Ready logo">
    <div>
      <div style="font-size: 56px; font-weight: 700">Rota Ready</div>
      <div style="font-size: 30px">Staff rotas for UK pubs and restaurants</div>
    </div>
  </header>
  <img src="data:image/png;base64,${computer.toString('base64')}" style="display: block; width: 1100px; margin-left: 48px; border-radius: 16px" alt="A Week on the Rota on a computer">
  <img src="data:image/png;base64,${phone.toString('base64')}" style="position: absolute; top: 24px; right: 40px; width: 270px; border: 10px solid #111; border-radius: 40px; box-shadow: 0 16px 48px rgb(0 0 0 / 55%)" alt="The same Week on a phone">
</body>`;
}

async function phoneRotaOf(browser: Browser, { owner, path }: PhoneRotaOfArguments) {
  const phone = await browser.newPage({ ...PHONE, deviceScaleFactor: 2, reducedMotion: 'reduce' });
  await logIn(phone, owner, SEEDED_VENUE);
  await phone.goto(path);
  const table = phone.getByRole('table', { name: 'Rota' });
  await expect(table.getByRole('button', { name: /^Edit .+'s Shift on/ })).toHaveCount(DRAFTED_SHIFTS);
  for (const name of QUIET_ROWS) {
    await table
      .locator('tbody')
      .filter({ hasText: name })
      .evaluate((row) => row.remove());
  }
  await table.evaluate((grid) => grid.scrollIntoView());
  const png = await phone.screenshot();
  await phone.close();
  return png;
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
  let draftWeek: string;

  test.beforeAll(async ({ browser: launched, baseURL }) => {
    execFileSync('pnpm', ['--filter', '@rota-ready/api', 'db:seed'], { stdio: 'inherit' });
    await answerGovUkWith({ englandAndWales: [], scotland: [], northernIreland: [] });
    browser = launched;
    page = await browser.newPage(DESKTOP);
    owner = await signInOwner(baseURL, SEEDED_OWNER);
    await logIn(page, owner, SEEDED_VENUE);
    venueId = venueIdOf(page);
    draftWeek = addDays(await thisWeekShownTo(page, venueId), 21);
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

  test('Draft with AI filling a Draft Week on a phone, answered by the e2e stub', async () => {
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

    const drafted = phone.getByRole('table', { name: 'Rota' }).getByRole('button', { name: /^Edit .+'s Shift on/ });
    await expect(drafted).toHaveCount(DRAFTED_SHIFTS);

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

  test('the picture for shared links', async () => {
    const card = await browser.newPage({ viewport: SOCIAL_PREVIEW_SIZE });
    const logo = readFileSync(new URL('../public/favicon.svg', import.meta.url));
    await page.goto(`/venues/${venueId}/rota/${draftWeek}`);
    const table = page.getByRole('table').first();
    await expect(table.getByText('Drafted by AI')).toHaveCount(DRAFTED_SHIFTS);
    for (const name of QUIET_ROWS) {
      await table.getByRole('row', { name }).evaluate((row) => row.remove());
    }
    await page.mouse.move(0, 0);
    const computer = await table.screenshot();
    const phone = await phoneRotaOf(browser, { owner, path: `/venues/${venueId}/rota/${draftWeek}` });
    await card.setContent(socialPreviewOf({ logo, computer, phone }));
    await expect(card.getByRole('img')).toHaveCount(3);
    await card.evaluate(() => Promise.all(Array.from(document.images, (image) => image.decode())));
    const png = await card.screenshot();
    expect(png.byteLength, 'WhatsApp shows no picture for a link when it is 300 KB or more').toBeLessThan(300_000);
    writeFileSync(new URL('social-preview.png', IMAGES), png);
    await card.close();
  });
});
