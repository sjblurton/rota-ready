import { basename } from 'node:path';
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

const API_QUIET_FOR_MS = 500;
const SCREENSHOT_TIMEOUT_MS = 5_000;

type ApiTraffic = { inFlight: Set<Request>; lastActivityAt: number };

const apiTraffic = new WeakMap<Page, ApiTraffic>();

function trackApiRequests(page: Page) {
  const traffic: ApiTraffic = { inFlight: new Set(), lastActivityAt: performance.now() };
  apiTraffic.set(page, traffic);
  const isApi = (request: Request) => new URL(request.url()).pathname.startsWith('/api/');
  const settle = (request: Request) => {
    if (!traffic.inFlight.delete(request)) return;
    traffic.lastActivityAt = performance.now();
  };
  page.on('request', (request) => {
    if (!isApi(request)) return;
    traffic.inFlight.add(request);
    traffic.lastActivityAt = performance.now();
  });
  page.on('requestfinished', settle);
  page.on('requestfailed', settle);
}

function isApiQuiet(page: Page) {
  const traffic = apiTraffic.get(page);
  if (!traffic) return true;
  return traffic.inFlight.size === 0 && performance.now() - traffic.lastActivityAt >= API_QUIET_FOR_MS;
}

export async function toastsShownNow(page: Page) {
  return page.locator('[data-sonner-toast]').evaluateAll((toasts) => toasts.length);
}

export async function fastForwardOnceApiIsIdle(page: Page, ms: number) {
  await expect.poll(() => isApiQuiet(page)).toBe(true);
  await page.clock.fastForward(ms);
}

export async function openPageIn(context: BrowserContext) {
  const page = await context.newPage();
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
  const supportsMobileEmulation = browser.browserType().name() !== 'firefox';
  return { viewport: PHONE_SIZE, hasTouch: true, ...(supportsMobileEmulation ? { isMobile: true } : {}) };
}

function screenshotStem(browserName: string, testInfo: TestInfo) {
  const dir = process.env.E2E_SCREENSHOTS;
  if (!dir) return undefined;
  const journey = basename(testInfo.file, '.e2e.ts');
  const step = String(testInfo.line).padStart(4, '0');
  const slug = testInfo.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return `${dir}/${journey}-${step}-${browserName}-${slug}`;
}

async function skipWhenStuck(testInfo: TestInfo, takeScreenshot: () => Promise<unknown>) {
  try {
    await takeScreenshot();
  } catch (error) {
    if (!(error instanceof errors.TimeoutError)) throw error;
    testInfo.annotations.push({ type: 'screenshot skipped', description: error.message });
  }
}

type ScreenshotStepArgs = { browserName: string; testInfo: TestInfo; name?: string };

export async function screenshotStep(page: Page, { browserName, testInfo, name }: ScreenshotStepArgs) {
  const stem = screenshotStem(browserName, testInfo);
  if (!stem) return;
  const suffix = name ? `-${name}` : '';
  await skipWhenStuck(testInfo, () =>
    page.screenshot({ path: `${stem}${suffix}.png`, fullPage: true, timeout: SCREENSHOT_TIMEOUT_MS }),
  );
}

type ScreenshotCloseUpArgs = { name: string; browserName: string; testInfo: TestInfo };

export async function screenshotCloseUp(element: Locator, { name, browserName, testInfo }: ScreenshotCloseUpArgs) {
  const stem = screenshotStem(browserName, testInfo);
  if (!stem) return;
  await element.screenshot({ path: `${stem}-close-up-${name}.png` });
}

async function waitForAnimations(inside: Locator) {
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
  for (let i = 0; i < Math.abs(months); i++) await step.click();
}

export async function pickDate(datePicker: Locator, localDate: string) {
  const calendar = calendarOf(datePicker.page());
  await datePicker.click();
  await showMonthOf(calendar, localDate);
  await calendar.getByRole('button', { name: dayLabelOf(localDate) }).click();
  await expect(calendar).toHaveCount(0);
}
