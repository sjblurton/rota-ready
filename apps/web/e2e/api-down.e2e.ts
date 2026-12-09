import { expect, test, type Page, type Request } from '@playwright/test';
import { fastForwardOnceApiIsIdle, openJourneyPage, screenshotCloseUp, screenshotStep } from './journey-page';
import { addRole, addStaffMember, createVenue, logIn, signUpOwner, staffLinkOf, type Owner } from './seed';

const venueName = 'The Bell';
const timeZone = 'Europe/London';
const cantReach = "Can't reach Rota Ready. Trying again…";
const havingTrouble = 'Rota Ready is having trouble. Trying again…';
const offline = "You're offline. Rota Ready will reconnect when your connection is back.";
const slowLine = 'This is taking longer than usual. It may be your connection, or Rota Ready waking up after a quiet spell.';
const quietLine = 'This page will load when Rota Ready is back';
const minutes = (count: number) => count * 60_000;

let page: Page;
let healthChecks = 0;
let healthChecksAnswered = 0;

function isApi(url: URL) {
  return url.pathname.startsWith('/api/');
}

function isStaffMembersList(url: URL) {
  return /^\/api\/venues\/[^/]+\/staff-members$/.test(url.pathname);
}

function banner() {
  return page.getByRole('alert').filter({ has: page.getByRole('button', { name: 'Try again now' }) });
}

function offlineBanner() {
  return page.getByRole('alert').filter({ hasText: offline });
}

function slowMessage() {
  return page.getByRole('status').filter({ hasText: slowLine }).filter({ hasNotText: 'Loading…' });
}

function loadingPage() {
  return page.getByRole('status').filter({ hasText: 'Loading…' });
}

function toast() {
  return page.locator('[data-sonner-toast]');
}

function staffTable() {
  return page.getByRole('table', { name: 'Staff' });
}

function openRow() {
  return staffTable().locator('section');
}

async function openSamsDetails() {
  if ((await openRow().count()) > 0) return;
  await staffTable()
    .getByRole('button', { name: "Sam Jones sam@example.com, edit Sam Jones's details", exact: true })
    .click();
}

async function dismissToasts() {
  await fastForwardOnceApiIsIdle(page, 10_000);
  await expect(toast()).toHaveCount(0);
}

async function cutOffApi() {
  await page.route(isApi, (route) => route.abort('connectionrefused'));
}

async function restoreApi() {
  await page.unrouteAll({ behavior: 'ignoreErrors' });
}

async function comeBackWithTryAgainNow() {
  await restoreApi();
  await page.getByRole('button', { name: 'Try again now' }).click();
  await expect(banner()).toHaveCount(0);
  await expect(toast().filter({ hasText: 'Back online' })).toBeVisible();
  await dismissToasts();
}

async function setTabVisibility(state: 'hidden' | 'visible') {
  await page.evaluate((visibility) => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => visibility });
    document.dispatchEvent(new Event('visibilitychange'));
  }, state);
}

async function setBrowserOnline(online: boolean) {
  await page.evaluate((isOnline) => {
    Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => isOnline });
    window.dispatchEvent(new Event(isOnline ? 'online' : 'offline'));
  }, online);
}

function isHealthCheck(request: Request) {
  return new URL(request.url()).pathname === '/api/health';
}

function countHealthChecks() {
  healthChecks = 0;
  healthChecksAnswered = 0;
  page.on('request', (request) => {
    if (isHealthCheck(request)) healthChecks += 1;
  });
  const countAnswered = (request: Request) => {
    if (isHealthCheck(request)) healthChecksAnswered += 1;
  };
  page.on('requestfinished', countAnswered);
  page.on('requestfailed', countAnswered);
}

function holdApiUntilAnswered(matches: (url: URL) => boolean) {
  let answer = () => {};
  const answered = new Promise<void>((resolve) => {
    answer = resolve;
  });
  return {
    answer,
    hold: () =>
      page.route(matches, async (route) => {
        await answered;
        await route.continue();
      }),
  };
}

test.describe.serial('When the API is down', () => {
  let owner: Owner;
  let venueId: string;
  let chefId: string;
  let staffLink: string;

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    venueId = (await createVenue(owner, { name: venueName, timeZone })).id;
    chefId = (await addRole(owner, venueId, 'Chef')).id;
    const sam = await addStaffMember(owner, venueId, { name: 'Sam Jones', roleId: chefId, email: 'sam@example.com' });
    staffLink = await staffLinkOf(owner, venueId, sam.id);
    page = await openJourneyPage(browser);
    countHealthChecks();
    await logIn(page, owner, venueName);
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, browserName, testInfo);
  });

  test('makes no health checks, not even after 15 quiet minutes, while the API is fine', async () => {
    await page.getByRole('tab', { name: 'Staff' }).click();
    await expect(staffTable()).toContainText('Sam Jones');
    await page.clock.fastForward(minutes(15));
    expect(healthChecks).toBe(0);
    await expect(page.getByText(/API ok/)).toHaveCount(0);
  });

  test("shows the banner and the usual toast, and keeps what was typed, when a save can't reach the API", async ({
    browserName,
  }, testInfo) => {
    await openSamsDetails();
    await openRow().getByLabel('Phone (optional)').fill('07700 900123');
    await cutOffApi();
    await openRow().getByRole('button', { name: 'Save details' }).click();
    await expect(toast()).toHaveText('Something went wrong. Please try again.');
    await expect(banner()).toContainText(cantReach);
    await expect(openRow().getByLabel('Phone (optional)')).toHaveValue('07700 900123');
    await expect(openRow().getByRole('button', { name: 'Save details' })).toBeEnabled();
    await screenshotCloseUp(banner(), 'cant-reach', browserName, testInfo);
  });

  test('checks the API after 5, 10 and 20 seconds, then every 30 seconds', async () => {
    const before = healthChecksAnswered;
    await page.clock.fastForward(5_000);
    await expect.poll(() => healthChecksAnswered - before).toBe(1);
    await page.clock.fastForward(10_000);
    await expect.poll(() => healthChecksAnswered - before).toBe(2);
    await page.clock.fastForward(20_000);
    await expect.poll(() => healthChecksAnswered - before).toBe(3);
    await page.clock.fastForward(30_000);
    await expect.poll(() => healthChecksAnswered - before).toBe(4);
    await page.clock.fastForward(30_000);
    await expect.poll(() => healthChecksAnswered - before).toBe(5);
  });

  test('stops checking while the tab is hidden, and checks straight away on coming back to it', async () => {
    const before = healthChecksAnswered;
    await setTabVisibility('hidden');
    await page.clock.fastForward(60_000);
    expect(healthChecksAnswered).toBe(before);
    await setTabVisibility('visible');
    await expect.poll(() => healthChecksAnswered - before).toBe(1);
  });

  test('checks straight away on Try again now, and starts the gaps again at 5 seconds', async () => {
    const before = healthChecksAnswered;
    await page.getByRole('button', { name: 'Try again now' }).click();
    await expect.poll(() => healthChecksAnswered - before).toBe(1);
    await expect(banner()).toContainText(cantReach);
    await page.clock.fastForward(5_000);
    await expect.poll(() => healthChecksAnswered - before).toBe(2);
  });

  test('hides the banner, reloads the data and says Back online when the API comes back', async () => {
    await addStaffMember(owner, venueId, { name: 'Alex Smith', roleId: chefId, email: 'alex@example.com' });
    await restoreApi();
    await page.clock.fastForward(10_000);
    await expect(banner()).toHaveCount(0);
    await expect(toast().filter({ hasText: 'Back online' })).toBeVisible();
    await expect(staffTable()).toContainText('Alex Smith');
    await dismissToasts();
  });

  test('shows a quiet line, not an error, on a page loaded during a 504, and fills it in when the API is back', async ({
    browserName,
  }, testInfo) => {
    await page.route(isApi, (route) => route.fulfill({ status: 504, body: '' }));
    await page.reload();
    await expect(page.getByText(quietLine)).toBeVisible();
    await expect(banner()).toContainText(cantReach);
    await expect(page.getByRole('button', { name: 'Try again', exact: true })).toHaveCount(0);
    await screenshotCloseUp(page.locator('body'), 'page-loaded-while-down', browserName, testInfo);
    await comeBackWithTryAgainNow();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(venueName);
    await expect(staffTable()).toContainText('Sam Jones');
  });

  test('says Rota Ready is having trouble when a save gets a 500 and the database is down', async ({
    browserName,
  }, testInfo) => {
    await page.route(isApi, (route) => {
      const request = route.request();
      if (new URL(request.url()).pathname === '/api/health') return route.fulfill({ json: { api: 'ok', db: 'down' } });
      if (request.method() === 'PATCH') return route.fulfill({ status: 500, json: { code: 'internal_error' } });
      return route.continue();
    });
    await openSamsDetails();
    await openRow().getByLabel('Phone (optional)').fill('07700 900456');
    await openRow().getByRole('button', { name: 'Save details' }).click();
    await expect(banner()).toContainText(havingTrouble);
    await expect(toast()).toHaveText('Something went wrong. Please try again.');
    await screenshotCloseUp(banner(), 'having-trouble', browserName, testInfo);
    await comeBackWithTryAgainNow();
  });

  test('shows only the toast when a save gets a 500 while the database is fine', async () => {
    await page.route(isApi, (route) =>
      route.request().method() === 'PATCH'
        ? route.fulfill({ status: 500, json: { code: 'internal_error' } })
        : route.continue(),
    );
    await openSamsDetails();
    await openRow().getByRole('button', { name: 'Save details' }).click();
    await expect(toast()).toHaveText('Something went wrong on our side. Please try again.');
    await expect(banner()).toHaveCount(0);
    await restoreApi();
    await dismissToasts();
  });

  test('says it is taking longer than usual on the loading page, not in a banner, while a page waits over 5 seconds', async ({
    browserName,
  }, testInfo) => {
    const { answer, hold } = holdApiUntilAnswered(isApi);
    await hold();
    const requested = page.waitForRequest((request) => isApi(new URL(request.url())));
    await page.reload();
    await requested;
    await expect(loadingPage()).toBeVisible();
    await expect(loadingPage()).not.toContainText(slowLine);
    await page.clock.fastForward(5_000);
    await expect(loadingPage()).toContainText(slowLine);
    await expect(slowMessage()).toHaveCount(0);
    await screenshotCloseUp(loadingPage(), 'slow-loading-page', browserName, testInfo);
    answer();
    await expect(staffTable()).toContainText('Sam Jones');
    await expect(loadingPage()).toHaveCount(0);
    await expect(slowMessage()).toHaveCount(0);
    await restoreApi();
  });

  test('keeps the loading page saying it is taking longer than usual while one slow request follows another, with no banner when the page arrives', async () => {
    const me = holdApiUntilAnswered((url) => url.pathname === '/api/me');
    const venue = holdApiUntilAnswered((url) => isApi(url) && url.pathname !== '/api/me');
    await me.hold();
    await venue.hold();
    const meRequested = page.waitForRequest((request) => new URL(request.url()).pathname === '/api/me');
    const venueRequested = page.waitForRequest((request) => isStaffMembersList(new URL(request.url())));
    await page.reload();
    await meRequested;
    await expect(loadingPage()).toBeVisible();
    await page.clock.fastForward(5_000);
    await expect(loadingPage()).toContainText(slowLine);
    me.answer();
    await venueRequested;
    await page.clock.fastForward(3_000);
    await expect(loadingPage()).toContainText(slowLine);
    await expect(slowMessage()).toHaveCount(0);
    venue.answer();
    await expect(staffTable()).toContainText('Sam Jones');
    await expect(slowMessage()).toHaveCount(0, { timeout: 100 });
    await restoreApi();
  });

  test('says it is taking longer than usual while a save waits, and shows no banner when it answers', async () => {
    const { answer, hold } = holdApiUntilAnswered((url) => isApi(url) && !isStaffMembersList(url));
    await openSamsDetails();
    await openRow().getByLabel('Phone (optional)').fill('07700 900321');
    await hold();
    await openRow().getByRole('button', { name: 'Save details' }).click();
    await page.clock.fastForward(5_000);
    await expect(slowMessage()).toBeVisible();
    await page.clock.fastForward(60_000);
    await expect(banner()).toHaveCount(0);
    answer();
    await page.clock.fastForward(1_000);
    await expect(slowMessage()).toBeVisible();
    await page.clock.fastForward(1_000);
    await expect(slowMessage()).toHaveCount(0);
    await expect(banner()).toHaveCount(0);
    await restoreApi();
    await dismissToasts();
  });

  test('gives up on a request after 90 seconds with no answer, and shows the banner', async () => {
    await page.route(isStaffMembersList, () => {});
    const requested = page.waitForRequest((request) => isStaffMembersList(new URL(request.url())));
    await page.reload();
    await requested;
    await expect(loadingPage()).toBeVisible();
    await page.clock.fastForward(88_000);
    await expect(loadingPage()).toContainText(slowLine);
    await expect(banner()).toHaveCount(0);
    await page.clock.fastForward(2_000);
    await expect(banner()).toContainText(cantReach);
    await expect(slowMessage()).toHaveCount(0);
    await comeBackWithTryAgainNow();
    await expect(staffTable()).toContainText('Sam Jones');
  });

  test('waits up to 90 seconds for a health check, so one check can see the API wake up', async () => {
    await cutOffApi();
    await page.reload();
    await expect(banner()).toContainText(cantReach);
    await restoreApi();
    const { answer, hold } = holdApiUntilAnswered((url) => url.pathname === '/api/health');
    await hold();
    await page.clock.fastForward(5_000);
    await page.clock.fastForward(60_000);
    await expect(banner()).toContainText(cantReach);
    answer();
    await expect(banner()).toHaveCount(0);
    await expect(toast().filter({ hasText: 'Back online' })).toBeVisible();
    await restoreApi();
    await dismissToasts();
  });

  test('hides the banner and says Back online as soon as any request gets an answer, without waiting for a health check', async () => {
    await openSamsDetails();
    await cutOffApi();
    await openRow().getByRole('button', { name: 'Save details' }).click();
    await expect(banner()).toContainText(cantReach);
    await dismissToasts();
    await restoreApi();
    await page.route((url) => url.pathname === '/api/health', (route) => route.abort('connectionrefused'));
    await openSamsDetails();
    await openRow().getByRole('button', { name: 'Save details' }).click();
    await expect(banner()).toHaveCount(0);
    await expect(toast().filter({ hasText: 'Back online' })).toBeVisible();
    await restoreApi();
    await dismissToasts();
  });

  test('says the browser is offline, with no Try again now, as soon as it goes offline, and checks when it is back online', async ({
    browserName,
  }, testInfo) => {
    await page.context().setOffline(true);
    await expect(offlineBanner()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Try again now' })).toHaveCount(0);
    await screenshotCloseUp(offlineBanner(), 'offline', browserName, testInfo);
    await page.context().setOffline(false);
    await expect(offlineBanner()).toHaveCount(0);
    await expect(toast().filter({ hasText: 'Back online' })).toBeVisible();
    await dismissToasts();
  });

  test('keeps the offline banner while the browser says it is offline, even when a request could get an answer', async () => {
    await setBrowserOnline(false);
    await expect(offlineBanner()).toBeVisible();
    const before = healthChecksAnswered;
    await page.clock.fastForward(5_000);
    await page.clock.fastForward(10_000);
    await expect(offlineBanner()).toBeVisible();
    expect(healthChecksAnswered - before).toBe(0);
    await setBrowserOnline(true);
    await expect(offlineBanner()).toHaveCount(0);
    await expect(toast().filter({ hasText: 'Back online' })).toBeVisible();
    await dismissToasts();
  });

  test('shows the banner and the quiet line on a Staff Link page loaded while the API is down', async () => {
    await cutOffApi();
    await page.goto(staffLink);
    await expect(banner()).toContainText(cantReach);
    await expect(page.getByText(quietLine)).toBeVisible();
    await comeBackWithTryAgainNow();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Hi Sam');
  });
});
