import path from 'node:path';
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
const TOAST_SAMPLE_EVERY_MS = 250;
const SCREENSHOT_TIMEOUT_MS = 5000;
const SECOND_MS = 1000;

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
    if (!(error instanceof errors.TimeoutError)) {
      throw error;
    }
    testInfo.annotations.push({ type: 'screenshot skipped', description: error.message });
  }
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
    page.screenshot({ path: `${stem}${suffix}.png`, fullPage: !viewportOnly, timeout: SCREENSHOT_TIMEOUT_MS }),
  );
}

type ScreenshotCloseUpArguments = { name: string; browserName: string; testInfo: TestInfo };

export async function screenshotCloseUp(element: Locator, { name, browserName, testInfo }: ScreenshotCloseUpArguments) {
  const stem = screenshotStem(browserName, testInfo);
  if (!stem) {
    return;
  }
  await element.screenshot({ path: `${stem}-close-up-${name}.png` });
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
