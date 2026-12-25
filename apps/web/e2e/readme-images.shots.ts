import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { expect, test, type Browser, type Locator, type Page } from '@playwright/test';
import { addDays } from '@rota-ready/shared';
import { encodeGif, type RgbaFrame } from './gif';
import { answerGovUkWith } from './gov-uk-stub';
import { required } from './required';
import { logIn, putVenueOnPlan, signInOwner, staffLinkOf, staffMemberNamed, thisWeekShownTo, type Owner } from './seed';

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
const CARD = 'xpath=ancestor::div[@data-slot="card"][1]';
const WEBP_QUALITY = 0.8;
const MAX_IMAGE_BYTES = 200_000;
const GIF_HEIGHT = 760;
const GIF_LAST_FRAME_HOLD_MS = 3000;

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

async function rgbaOf(converter: Page, png: Buffer) {
  const decoded = await converter.evaluate(async (pngBase64) => {
    const image = new Image();
    image.src = `data:image/png;base64,${pngBase64}`;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const context = canvas.getContext('2d');
    context?.drawImage(image, 0, 0);
    const pixels = context?.getImageData(0, 0, canvas.width, canvas.height).data ?? new Uint8ClampedArray();
    let binary = '';
    for (let start = 0; start < pixels.length; start += 0x80_00) {
      binary += String.fromCodePoint(...pixels.subarray(start, start + 0x80_00));
    }
    return { width: canvas.width, height: canvas.height, base64: btoa(binary) };
  }, png.toString('base64'));
  return { width: decoded.width, height: decoded.height, rgba: new Uint8Array(Buffer.from(decoded.base64, 'base64')) };
}

type RecordUntilArguments = { x: number; y: number; width: number; height: number };

async function recordUntil(page: Page, clip: RecordUntilArguments, isDone: () => Promise<boolean>) {
  const shots: { png: Buffer; at: number }[] = [];
  do {
    const png = await page.screenshot({ clip });
    const previous = shots.at(-1);
    if (!previous || !previous.png.equals(png)) {
      shots.push({ png, at: performance.now() });
    }
  } while (!(await isDone()));
  shots.push({ png: await page.screenshot({ clip }), at: performance.now() + GIF_LAST_FRAME_HOLD_MS });
  return shots;
}

async function saveAsGif(browser: Browser, shots: { png: Buffer; at: number }[], name: string) {
  const converter = await browser.newPage();
  const frames: RgbaFrame[] = [];
  for (const [position, { png, at }] of shots.entries()) {
    const next = shots[position + 1];
    if (!next) {
      break;
    }
    frames.push({ ...(await rgbaOf(converter, png)), delayMs: next.at - at });
  }
  await converter.close();
  const gif = encodeGif(frames);
  expect(gif.byteLength, `${name}.gif is too big for the README`).toBeLessThan(MAX_IMAGE_BYTES);
  writeFileSync(new URL(`${name}.gif`, IMAGES), gif);
}

async function scrollToVenueName(page: Page) {
  await page.getByRole('heading', { level: 1 }).evaluate((venueName) => {
    venueName.scrollIntoView();
    window.scrollBy(0, -32);
  });
}

type ShootArguments = { name: string; element?: Locator };

async function shoot(browser: Browser, page: Page, { name, element }: ShootArguments) {
  await page.mouse.move(0, 0);
  await saveAsWebp(browser, await (element ?? page).screenshot(), name);
}

function venueIdOf(page: Page) {
  const venueId = /\/venues\/([^/]+)/.exec(new URL(page.url()).pathname)?.[1];
  if (!venueId) {
    throw new Error(`Expected a Venue's page, not ${page.url()}`);
  }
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
    await shoot(browser, page, { name: 'rota-grid' });
  });

  test('the Rota, Edit Shift and a tapped name on a phone', async () => {
    const phone = await browser.newPage({ ...PHONE, reducedMotion: 'reduce' });
    await logIn(phone, owner, SEEDED_VENUE);
    await phone.goto(`/venues/${venueId}/rota`);
    const grid = phone.getByRole('table', { name: 'Rota' });
    await expect(grid).toBeVisible();
    await shoot(browser, phone, { name: 'rota-phone' });

    await grid
      .getByRole('button', { name: /^Edit Ellie Ward's Shift on/ })
      .last()
      .click();
    const editShift = phone.getByRole('dialog', { name: 'Edit Shift' });
    await expect(editShift.getByRole('button', { name: 'Save changes' })).toBeVisible();
    await shoot(browser, phone, { name: 'edit-shift-phone' });
    await phone.keyboard.press('Escape');
    await expect(editShift).toHaveCount(0);

    const nextWeek = addDays(await thisWeekShownTo(page, venueId), 7);
    await phone.goto(`/venues/${venueId}/rota/${nextWeek}`);
    await grid.getByRole('button', { name: /^Ellie Ward/ }).click();
    const staffMember = phone.getByRole('dialog', { name: 'Ellie Ward' });
    await expect(staffMember.getByRole('heading', { name: 'Bank Holidays and big days' })).toBeVisible();
    await shoot(browser, phone, { name: 'tapped-name-phone' });
    await phone.close();
  });

  test('Send Updates listing who to tell, with what changed', async () => {
    await test.step('put the Venue on Free, which lists who to tell instead of emailing', async () => {
      await putVenueOnPlan(venueId, 'free');
      await page.reload();
    });

    const dialog = page.getByRole('alertdialog');

    await test.step('open the Send Updates confirmation', async () => {
      await page.getByRole('button', { name: 'Send Updates' }).click();
      await expect(dialog, 'the Send Updates confirmation did not open').toBeVisible();
    });

    await test.step('send the updates', async () => {
      await dialog.getByRole('button', { name: 'Send Updates' }).click();
      await expect(
        dialog.getByRole('list', { name: 'Staff Members to notify' }),
        'the Updates dialog on Free did not list the Staff Members to notify',
      ).toBeVisible();
    });

    await shoot(browser, page, { name: 'send-updates', element: dialog });
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await putVenueOnPlan(venueId, 'preview');
  });

  test('the Staff tab with Hours and Unavailable dates', async () => {
    await page.goto(`/venues/${venueId}/staff`);
    await expect(page.getByText('Priya Shah')).toBeVisible();
    await scrollToVenueName(page);
    await shoot(browser, page, { name: 'staff-tab' });
  });

  test('Settings with Department hours', async () => {
    await page.goto(`/venues/${venueId}`);
    const usualWeek = page
      .locator('[data-slot="card"]')
      .filter({ has: page.getByRole('heading', { name: 'A usual week' }) });
    await expect(usualWeek).toBeVisible();
    await shoot(browser, page, { name: 'settings-department-hours', element: usualWeek });
  });

  test("a Staff Member's Staff Link on a phone", async () => {
    const staffLink = await staffLinkOf(owner, {
      venueId,
      staffMemberId: (await staffMemberNamed(owner, { venueId, name: 'Sam Jones' })).id,
    });
    const phone = await browser.newPage(PHONE);
    await phone.goto(staffLink);
    await expect(phone.getByRole('heading', { name: 'Hi Sam' })).toBeVisible();
    await shoot(browser, phone, { name: 'staff-link-phone' });
    await phone.close();
  });

  test('the Operator page: errors, an opened error, usage and Venues', async () => {
    const operatorPage = await browser.newPage({ ...DESKTOP, viewport: { width: 1280, height: 900 } });
    await logIn(operatorPage, owner, SEEDED_VENUE);
    await operatorPage.goto('/operator');
    const errors = operatorPage.getByRole('heading', { level: 2, name: 'Errors' }).locator(CARD);
    await expect(errors).toBeVisible();
    await expect(errors.getByRole('row', { name: /Cannot read properties of undefined/ })).toBeVisible();
    await shoot(browser, operatorPage, { name: 'operator-errors', element: errors });
    await errors
      .getByRole('row', { name: /Cannot read properties of undefined/ })
      .getByRole('button', { name: 'View' })
      .click();
    const dialog = operatorPage.getByRole('dialog');
    await expect(dialog.getByText('shift-cell.tsx')).toBeVisible();
    await shoot(browser, operatorPage, { name: 'operator-error-stack', element: dialog });
    await operatorPage.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    const usage = operatorPage.getByRole('heading', { level: 2, name: 'Usage' }).locator(CARD);
    const venues = operatorPage.getByRole('heading', { level: 2, name: 'Venues' }).locator(CARD);
    await expect(venues.getByRole('cell', { name: 'The Red Lion', exact: true })).toBeVisible();
    await shoot(browser, operatorPage, { name: 'operator-usage', element: usage });
    await shoot(browser, operatorPage, { name: 'operator-venues', element: venues });
    await operatorPage.close();
  });

  test('the landing page a signed-out visitor sees', async () => {
    const visitor = await browser.newPage({ ...DESKTOP, deviceScaleFactor: 1 });
    await visitor.goto('/');
    await expect(visitor.getByRole('img', { name: /Rota grid/ })).toBeVisible();
    await saveAsWebp(browser, await visitor.screenshot({ fullPage: true }), 'landing-page');
    await visitor.close();
  });

  test('Draft with AI filling a Draft Week, answered by the e2e stub', async () => {
    const draftWeek = addDays(await thisWeekShownTo(page, venueId), 21);
    const filming = await browser.newPage({
      ...DESKTOP,
      deviceScaleFactor: 1,
      viewport: { width: 1280, height: 1100 },
    });
    await logIn(filming, owner, SEEDED_VENUE);
    await filming.goto(`/venues/${venueId}/rota/${draftWeek}`);
    await expect(filming.getByText('This is taking longer than usual.')).toHaveCount(0);
    await filming.getByRole('button', { name: 'Draft with AI' }).click();
    const panel = filming.getByRole('region', { name: 'Draft with AI' });
    await expect(panel).toBeVisible();
    const panelBox = required(await panel.boundingBox(), 'The Draft with AI panel is not on screen');
    const clip = { x: panelBox.x - 8, y: panelBox.y - 8, width: Math.round(panelBox.width) + 16, height: GIF_HEIGHT };
    await filming.mouse.move(0, 0);
    await panel.getByRole('button', { name: 'Draft', exact: true }).click();
    const finished = filming.getByText(/^Finished: \d+ Shifts? added/);
    const shots = await recordUntil(filming, clip, async () => (await finished.count()) > 0);
    await saveAsGif(browser, shots, 'draft-with-ai');
    await filming.close();
  });
});
