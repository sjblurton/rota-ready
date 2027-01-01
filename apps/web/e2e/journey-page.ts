import path from 'node:path';
import { setTimeout } from 'node:timers/promises';
import {
  errors,
  expect,
  type Browser,
  type BrowserContext,
  type BrowserContextOptions,
  type Locator,
  type Page,
  type Request,
  type TestInfo,
} from '@playwright/test';
import { startJourneyCoverage } from './journey-coverage';
import { expectLayoutToFit } from './resize-window';

const API_QUIET_FOR_MS = 500;
const TOAST_SAMPLE_EVERY_MS = 250;
const SCREENSHOT_TIMEOUT_MS = 5000;
const WIDTH_POLL_MS = 50;
const FULLY_SHOWN_TIMEOUT_MS = 5000;
const ONE_LOOK_MS = 250;
const SECOND_MS = 1000;
const ANY_UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const UUID_IN_PICTURES = '00000000-0000-0000-0000-000000000000';
const DOCUMENT_GONE = 'Execution context was destroyed';
const PAGE_MOVED_ON = [DOCUMENT_GONE, 'Element is not attached to the DOM'];

type ApiTraffic = { inFlight: Set<Request>; lastActivityAt: number };

const apiTraffic = new WeakMap<Page, ApiTraffic>();

const isApi = (request: Request) => new URL(request.url()).pathname.startsWith('/api/');

function trackApiRequests(page: Page) {
  const traffic: ApiTraffic = { inFlight: new Set(), lastActivityAt: performance.now() };
  apiTraffic.set(page, traffic);
  const settle = (request: Request) => {
    if (!traffic.inFlight.delete(request)) {
      return;
    }
    traffic.lastActivityAt = performance.now();
  };
  page.on('request', (request) => {
    if (!isApi(request)) {
      return;
    }
    traffic.inFlight.add(request);
    traffic.lastActivityAt = performance.now();
  });
  page.on('requestfinished', settle);
  page.on('requestfailed', settle);
}

function isApiQuiet(page: Page) {
  const traffic = apiTraffic.get(page);
  if (!traffic) {
    return true;
  }
  return traffic.inFlight.size === 0 && performance.now() - traffic.lastActivityAt >= API_QUIET_FOR_MS;
}

async function toastsShownNow(page: Page) {
  return page.locator('[data-sonner-toast]').evaluateAll((toasts) => toasts.length);
}

export async function mostToastsShownWhileTimePasses(page: Page, ms: number) {
  let most = 0;
  for (let passed = 0; passed < ms; passed += TOAST_SAMPLE_EVERY_MS) {
    await page.clock.runFor(TOAST_SAMPLE_EVERY_MS);
    most = Math.max(most, await toastsShownNow(page));
  }
  return most;
}

export async function fastForwardOnceApiIsIdle(page: Page, ms: number) {
  await expect.poll(() => isApiQuiet(page)).toBe(true);
  await page.clock.fastForward(ms);
}

export async function goBackOnline(page: Page) {
  await page.context().setOffline(false);
  const backOnline = page.locator('[data-sonner-toast]').filter({ hasText: 'Back online' });
  await expect
    .poll(async () => {
      await page.clock.runFor(SECOND_MS);
      return backOnline.count();
    })
    .toBeGreaterThan(0);
}

export async function openPageIn(context: BrowserContext) {
  const page = await context.newPage();
  trackApiRequests(page);
  await startJourneyCoverage(page);
  return page;
}

export async function openJourneyPage(browser: Browser, options?: BrowserContextOptions) {
  const page = await browser.newPage(options);
  trackApiRequests(page);
  await startJourneyCoverage(page);
  if (browser.browserType().name() === 'chromium') {
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  }
  await page.clock.install();
  return page;
}

const PHONE_SIZE = { width: 390, height: 844 };

export function phoneOptions(browser: Browser): BrowserContextOptions {
  const doesSupportMobileEmulation = browser.browserType().name() !== 'firefox';
  return { viewport: PHONE_SIZE, hasTouch: true, ...(doesSupportMobileEmulation && { isMobile: true }) };
}

function screenshotStem(browserName: string, testInfo: TestInfo) {
  const directory = process.env.E2E_SCREENSHOTS;
  if (!directory) {
    return undefined;
  }
  const journey = path.basename(testInfo.file, '.e2e.ts');
  const step = String(testInfo.line).padStart(4, '0');
  const slug = testInfo.title
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/g, '-')
    .replaceAll(/^-|-$/g, '');
  return `${directory}/${journey}-${step}-${browserName}-${slug}`;
}

async function skipWhenStuck(testInfo: TestInfo, takeScreenshot: () => Promise<unknown>) {
  try {
    await takeScreenshot();
  } catch (error) {
    const hasPageMovedOn = PAGE_MOVED_ON.some((reason) => String(error).includes(reason));
    if (!hasPageMovedOn && !(error instanceof errors.TimeoutError)) {
      throw error;
    }
    testInfo.annotations.push({ type: 'screenshot skipped', description: String(error) });
  }
}

function replaceUuids({ pattern, replacement }: { pattern: string; replacement: string }) {
  const uuids = new RegExp(pattern, 'g');
  const undo: (() => void)[] = [];
  const replace = (read: () => string, write: (value: string) => void) => {
    const original = read();
    const replaced = original.replaceAll(uuids, () => replacement);
    if (replaced === original) {
      return;
    }
    write(replaced);
    undo.push(() => {
      if (read() === replaced) {
        write(original);
      }
    });
  };
  const walker = document.createTreeWalker(document, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode as Text;
    replace(
      () => node.data,
      (value) => (node.data = value),
    );
  }
  for (const field of document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input, textarea')) {
    replace(
      () => field.value,
      (value) => (field.value = value),
    );
  }
  return () => {
    for (const step of undo) {
      step();
    }
  };
}

function ignoreGoneDocument(error: unknown) {
  if (!String(error).includes(DOCUMENT_GONE)) {
    throw error;
  }
}

async function withFixedUuids(page: Page, takeScreenshot: () => Promise<unknown>) {
  const replacing = page.evaluateHandle(replaceUuids, { pattern: ANY_UUID, replacement: UUID_IN_PICTURES });
  const undo = await replacing.catch(ignoreGoneDocument);
  try {
    await takeScreenshot();
  } finally {
    await undo?.evaluate((putBack) => putBack()).catch(ignoreGoneDocument);
  }
}

const readWidth = (page: Page) => page.evaluate(() => window.innerWidth);

function ignorePageMovedOn(error: unknown) {
  if (PAGE_MOVED_ON.every((reason) => !String(error).includes(reason))) {
    throw error;
  }
}

async function waitForWidth(page: Page, width: unknown) {
  const deadline = performance.now() + SCREENSHOT_TIMEOUT_MS;
  while (performance.now() < deadline && (await readWidth(page)) !== width) {
    await setTimeout(WIDTH_POLL_MS);
  }
}

async function waitForAFrame(page: Page) {
  const root = await page.locator('html').elementHandle();
  await root.waitForElementState('stable', { timeout: SCREENSHOT_TIMEOUT_MS });
}

async function waitForRestoredWindow(page: Page, width: unknown) {
  if (width === undefined) {
    return;
  }
  await waitForWidth(page, width);
  await waitForAFrame(page);
}

async function withLayoutHeld(page: Page, takeScreenshot: () => Promise<unknown>) {
  const width = await readWidth(page).catch(ignoreGoneDocument);
  const holding = page.evaluate(() => {
    document.documentElement.dataset.holdsLayout = '';
  });
  await holding.catch(ignoreGoneDocument);
  const release = async () => {
    const releasing = page.evaluate(() => {
      delete document.documentElement.dataset.holdsLayout;
    });
    await releasing.catch(ignoreGoneDocument);
  };
  try {
    await takeScreenshot();
  } finally {
    await waitForRestoredWindow(page, width).catch(ignorePageMovedOn).finally(release);
  }
}

export async function takePicture(page: Page, takeScreenshot: () => Promise<unknown>) {
  await withLayoutHeld(page, () => withFixedUuids(page, takeScreenshot));
}

type ScreenshotStepArguments = { browserName: string; testInfo: TestInfo; name?: string; viewportOnly?: boolean };

export async function screenshotStep(
  page: Page,
  { browserName, testInfo, name, viewportOnly = false }: ScreenshotStepArguments,
) {
  const stem = screenshotStem(browserName, testInfo);
  if (!stem) {
    return;
  }
  const suffix = name ? `-${name}` : '';
  await skipWhenStuck(testInfo, () =>
    takePicture(page, () =>
      page.screenshot({
        path: `${stem}${suffix}.png`,
        fullPage: !viewportOnly,
        animations: 'disabled',
        timeout: SCREENSHOT_TIMEOUT_MS,
      }),
    ),
  );
  const size = page.viewportSize();
  if (!viewportOnly && size) {
    await expectLayoutToFit(page, size);
  }
}

type ScreenshotCloseUpArguments = { name: string; browserName: string; testInfo: TestInfo };

export async function screenshotCloseUp(element: Locator, { name, browserName, testInfo }: ScreenshotCloseUpArguments) {
  const stem = screenshotStem(browserName, testInfo);
  if (!stem) {
    return;
  }
  await element.waitFor();
  const found = await element.elementHandle();
  await skipWhenStuck(testInfo, () =>
    takePicture(element.page(), () =>
      found.screenshot({
        path: `${stem}-close-up-${name}.png`,
        animations: 'disabled',
        timeout: SCREENSHOT_TIMEOUT_MS,
      }),
    ),
  );
}

export async function expectEdgeToEdgeRows(rows: Locator, { count, width }: { count: number; width: number }) {
  await expect(rows).toHaveCount(count);
  const everyRow = await rows.all();
  for (const row of everyRow) {
    await expect.poll(() => row.boundingBox()).toMatchObject({ x: 0, width });
    await expect(row.getByRole('button').locator('span span').first()).toHaveCSS('font-size', '16px');
    await expect(row.getByRole('button').locator('span span').first()).toHaveCSS('font-weight', '600');
  }
  await expect(rows.first().locator('..')).toHaveCSS('border-bottom-width', '1px');
  if (count > 1) {
    await expect(rows.first()).toHaveCSS('border-bottom-width', '1px');
  }
}

export async function expectRedOnWhite(button: Locator) {
  const { color, backgroundColor } = await button.evaluate((element) => {
    const probe = document.createElement('span');
    probe.style.color = 'var(--destructive)';
    probe.style.backgroundColor = 'var(--background)';
    element.ownerDocument.body.append(probe);
    const styles = getComputedStyle(probe);
    const colours = { color: styles.color, backgroundColor: styles.backgroundColor };
    probe.remove();
    return colours;
  });
  await expect(button).toHaveCSS('color', color);
  await expect(button).toHaveCSS('background-color', backgroundColor);
}

export async function waitForAnimations(inside: Locator) {
  await inside.evaluate((element) =>
    Promise.allSettled(
      element
        .getAnimations({ subtree: true })
        .filter((animation) => animation.effect?.getComputedTiming().iterations !== Infinity)
        .map((animation) => animation.finished),
    ),
  );
}

export async function openSection(trigger: Locator, container: Locator) {
  await trigger.click();
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');
  await waitForAnimations(container);
}

export async function expectFullyShown(locator: Locator) {
  await expect(async () => {
    await waitForAnimations(locator.page().locator('body'));
    await locator.scrollIntoViewIfNeeded();
    await expect(locator).toBeInViewport({ ratio: 0.99, timeout: ONE_LOOK_MS });
  }, `${locator.toString()} is not fully shown`).toPass({ timeout: FULLY_SHOWN_TIMEOUT_MS });
}

export function calendarOf(page: Page) {
  return page.getByRole('dialog').filter({ has: page.getByRole('grid') });
}

export function dayLabelOf(localDate: string) {
  const date = new Date(`${localDate}T12:00:00Z`);
  const part = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', ...options }).format(date);
  return new RegExp(
    `${part({ weekday: 'long' })}, ${part({ day: 'numeric' })} ${part({ month: 'long' })} ${part({ year: 'numeric' })}`,
  );
}

async function showMonthOf(calendar: Locator, localDate: string) {
  const shown = new Date(`1 ${String(await calendar.getByRole('grid').getAttribute('aria-label'))} UTC`);
  const target = new Date(`${localDate}T00:00:00Z`);
  const months = (target.getUTCFullYear() - shown.getUTCFullYear()) * 12 + target.getUTCMonth() - shown.getUTCMonth();
  const step = calendar.getByRole('button', { name: months > 0 ? /next month/i : /previous month/i });
  for (let index = 0; index < Math.abs(months); index++) {
    await step.click();
  }
}

export async function pickDate(datePicker: Locator, localDate: string) {
  const calendar = calendarOf(datePicker.page());
  await datePicker.click();
  await showMonthOf(calendar, localDate);
  await calendar.getByRole('button', { name: dayLabelOf(localDate) }).click();
  await expect(calendar).toHaveCount(0);
}

export async function pickTime(scope: Locator | Page, name: string, time: string) {
  const [hour = '', minutes = '00'] = time.split(':', 2);
  await scope.getByLabel(`${name} hour`).selectOption(hour);
  await scope.getByLabel(`${name} minutes`).selectOption(minutes);
}

export async function expectTime(scope: Locator | Page, name: string, time: string) {
  const [hour = '', minutes = '00'] = time.split(':', 2);
  await expect(scope.getByLabel(`${name} hour`)).toHaveValue(hour);
  await expect(scope.getByLabel(`${name} minutes`)).toHaveValue(minutes);
}
