import { spawn, type ChildProcess } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { createServer, type AddressInfo } from 'node:net';
import { expect, test, type Locator, type Page, type Request, type Route } from '@playwright/test';
import pg from 'pg';
import {
  fastForwardOnceApiIsIdle,
  goBackOnline,
  openJourneyPage,
  screenshotCloseUp,
  screenshotStep,
  mostToastsShownWhileTimePasses,
} from './journey-page';
import { addRole, addStaffMember, createVenue, logIn, signUpOwner, staffLinkOf, type Owner } from './seed';
import { required } from './required';
import { resizeWindow } from './resize-window';

const venueName = 'The Bell';
const timeZone = 'Europe/London';
const cantReach = "Can't reach Rota Ready. Trying again…";
const havingTrouble = 'Rota Ready is having trouble. Trying again…';
const offline = "You're offline. Rota Ready will reconnect when your connection is back.";
const slowLine = 'This is taking longer than usual.';
const quietLine = 'This page will load when Rota Ready is back.';
const minutes = (count: number) => count * 60_000;

let page: Page;
let healthChecks = 0;
let healthChecksAnswered = 0;

type BrokenApi = { url: string; process: ChildProcess };

function freePort() {
  return new Promise<number>((resolve, reject) => {
    const server = createServer();
    server.on('error', reject);
    server.listen(0, () => {
      const { port } = server.address() as AddressInfo;
      server.close(() => resolve(port));
    });
  });
}

function journeyDatabaseUrl() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error('DATABASE_URL is not set (copy .env.example to .env)');
  }
  return new URL(url);
}

async function withJourneyDatabaseServer(work: (client: pg.Client) => Promise<unknown>) {
  const client = new pg.Client({ connectionString: journeyDatabaseUrl().href });
  await client.connect();
  await work(client).finally(() => client.end());
}

async function createEmptyDatabase() {
  const name = `rota_ready_e2e_empty_${randomBytes(4).toString('hex')}`;
  await withJourneyDatabaseServer((client) => client.query(`CREATE DATABASE ${client.escapeIdentifier(name)}`));
  const url = journeyDatabaseUrl();
  url.pathname = `/${name}`;
  return { name, url: url.href };
}

async function dropDatabase(name: string) {
  await withJourneyDatabaseServer((client) =>
    client.query(`DROP DATABASE IF EXISTS ${client.escapeIdentifier(name)} WITH (FORCE)`),
  );
}

async function unreachableDatabaseUrl() {
  const url = journeyDatabaseUrl();
  url.port = String(await freePort());
  return url.href;
}

type StartApiOnArguments = { databaseUrl: string; webUrl: string };

async function startApiOn({ databaseUrl, webUrl }: StartApiOnArguments): Promise<BrokenApi> {
  const port = await freePort();
  const apiProcess = spawn('node', ['--import', 'tsx', 'src/server.ts'], {
    cwd: new URL('../../api/', import.meta.url),
    env: { ...process.env, PORT: String(port), DATABASE_URL: databaseUrl, WEB_URL: webUrl, NODE_ENV: 'test' },
    stdio: 'ignore',
  });
  const url = `http://localhost:${port}`;
  await expect
    .poll(
      () =>
        fetch(`${url}/api/health`)
          .then((response) => response.ok)
          .catch(() => false),
      { timeout: 60_000 },
    )
    .toBe(true);
  return { url, process: apiProcess };
}

function sendTo(api: BrokenApi) {
  return async (route: Route) => {
    const { pathname, search } = new URL(route.request().url());
    const response = await route.fetch({ url: `${api.url}${pathname}${search}` });
    await route.fulfill({ response });
  };
}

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

function header() {
  return page.getByRole('banner');
}

function logOutButton() {
  return header().getByRole('button', { name: 'Log out' });
}

async function expectAppHeader() {
  await expect(header().getByRole('link', { name: 'Rota Ready home' })).toBeVisible();
  await expect(header().getByRole('link', { name: 'Help' })).toBeVisible();
  await expect(logOutButton()).toBeVisible();
}

function menuButton() {
  return header().getByRole('button', { name: 'Menu' });
}

async function expectAt(button: Locator, box: { x: number; y: number }) {
  await button.click({ trial: true });
  expect(await button.boundingBox()).toMatchObject({ x: box.x, y: box.y });
}

async function failToAddOnPhone() {
  await page.getByRole('button', { name: 'Add a staff member' }).click();
  const form = page.getByRole('dialog', { name: 'Add a staff member' });
  await form.getByLabel('Name', { exact: true }).fill('Kit Morgan');
  await form.getByRole('checkbox', { name: /Chef/ }).check();
  await cutOffApi();
  await form.getByRole('button', { name: 'Add', exact: true }).click();
  const inForm = form.getByRole('alert').filter({ hasText: cantReach });
  await expect(inForm).toBeInViewport({ ratio: 1 });
  await inForm.getByRole('button', { name: 'Try again now' }).click({ trial: true });
  await expect(form.getByLabel('Name', { exact: true })).toHaveValue('Kit Morgan');
  await form.getByRole('button', { name: 'Back' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Discard changes' }).click();
  await expect(form).toBeHidden();
  await expect(banner()).toContainText(cantReach);
}

async function failToSave() {
  if ((await staffTable().count()) === 0) {
    await failToAddOnPhone();
    return;
  }
  await openSamsDetails();
  await cutOffApi();
  await openRow().getByRole('button', { name: 'Save details' }).click();
  await expect(banner()).toContainText(cantReach);
}

function toast() {
  return page.locator('[data-sonner-toast]');
}

async function expectNoToastForASecond() {
  expect(await mostToastsShownWhileTimePasses(page, 1000)).toBe(0);
}

function staffTable() {
  return page.getByRole('table', { name: 'Staff' });
}

function openRow() {
  return staffTable().locator('section');
}

async function openSamsDetails() {
  if ((await openRow().count()) > 0) {
    return;
  }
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

async function setBrowserOnline(isOnline: boolean) {
  await page.evaluate((isOnline) => {
    Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => isOnline });
    dispatchEvent(new Event(isOnline ? 'online' : 'offline'));
  }, isOnline);
}

function isHealthCheck(request: Request) {
  return new URL(request.url()).pathname === '/api/health';
}

function countHealthChecks() {
  healthChecks = 0;
  healthChecksAnswered = 0;
  page.on('request', (request) => {
    if (isHealthCheck(request)) {
      healthChecks += 1;
    }
  });
  const countAnswered = (request: Request) => {
    if (isHealthCheck(request)) {
      healthChecksAnswered += 1;
    }
  };
  page.on('requestfinished', countAnswered);
  page.on('requestfailed', countAnswered);
}

function holdApiUntilAnswered(doesMatch: (url: URL) => boolean) {
  const { promise: answered, resolve: answer }: PromiseWithResolvers<void> = Promise.withResolvers();
  return {
    answer,
    hold: () =>
      page.route(doesMatch, async (route) => {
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
  let emptyDatabase: { name: string; url: string };
  let apiWithDatabaseDown: BrokenApi;
  let apiWithNoTables: BrokenApi;

  test.beforeAll(async ({ browser, baseURL }) => {
    if (!baseURL) {
      throw new Error('baseURL is not set');
    }
    emptyDatabase = await createEmptyDatabase();
    [apiWithDatabaseDown, apiWithNoTables] = await Promise.all([
      unreachableDatabaseUrl().then((databaseUrl) => startApiOn({ databaseUrl, webUrl: baseURL })),
      startApiOn({ databaseUrl: emptyDatabase.url, webUrl: baseURL }),
    ]);
    owner = await signUpOwner(baseURL);
    venueId = (await createVenue(owner, { name: venueName, timeZone })).id;
    chefId = (await addRole(owner, { venueId, name: 'Chef' })).id;
    const sam = await addStaffMember(owner, venueId, { name: 'Sam Jones', roleId: chefId, email: 'sam@example.com' });
    staffLink = await staffLinkOf(owner, { venueId, staffMemberId: sam.id });
    page = await openJourneyPage(browser);
    countHealthChecks();
    await logIn(page, owner, venueName);
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo });
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
    apiWithDatabaseDown.process.kill();
    apiWithNoTables.process.kill();
    await dropDatabase(emptyDatabase.name);
  });

  test('makes no health checks, not even after 15 quiet minutes, while the API is fine', async () => {
    await page.getByRole('tab', { name: 'Staff' }).click();
    await expect(staffTable()).toContainText('Sam Jones');
    await page.clock.fastForward(minutes(15));
    expect(healthChecks).toBe(0);
    await expect(page.getByText(/API ok/)).toHaveCount(0);
  });

  test('keeps Log out where it is, and clickable, while the banner shows and goes, on a phone and a desktop', async ({
    browserName,
  }, testInfo) => {
    const desktop = required(page.viewportSize(), 'The journey page has no viewport size');
    for (const { viewport, wayOut } of [
      { viewport: { width: 390, height: 844 }, wayOut: menuButton() },
      { viewport: desktop, wayOut: logOutButton() },
    ]) {
      await resizeWindow(page, viewport);
      await expect(staffTable()).toHaveCount(viewport.width < 1024 ? 0 : 1);
      const before = required(await wayOut.boundingBox(), 'The header has no way to log out');
      await failToSave();
      await expectAt(wayOut, before);
      await screenshotCloseUp(page.locator('body'), { name: `banner-${viewport.width}px`, browserName, testInfo });
      await comeBackWithTryAgainNow();
      await expectAt(wayOut, before);
    }
  });

  test("shows the banner and no error toast, and keeps what was typed, when a save can't reach the API", async ({
    browserName,
  }, testInfo) => {
    await openSamsDetails();
    await openRow().getByLabel('Phone (optional)').fill('07700 900123');
    await cutOffApi();
    await openRow().getByRole('button', { name: 'Save details' }).click();
    await expect(banner()).toContainText(cantReach);
    await expect(openRow().getByRole('button', { name: 'Save details' })).toBeEnabled();
    await expectNoToastForASecond();
    await expect(openRow().getByLabel('Phone (optional)')).toHaveValue('07700 900123');
    await screenshotCloseUp(banner(), { name: 'cant-reach', browserName, testInfo });
  });

  test('checks the API after 5, 10 and 20 seconds, then every 30 seconds', async () => {
    const before = healthChecksAnswered;
    await page.clock.fastForward(5000);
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
    await page.clock.fastForward(5000);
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

  test("shows the header and a quiet line, not an error, on a page loaded while the API can't be reached, and fills it in when the API is back", async ({
    browserName,
  }, testInfo) => {
    await cutOffApi();
    await page.reload();
    await expect(page.getByText(quietLine)).toBeVisible();
    await expect(banner()).toContainText(cantReach);
    await expectAppHeader();
    await expect(page.getByRole('button', { name: 'Try again', exact: true })).toHaveCount(0);
    await screenshotCloseUp(page.locator('body'), { name: 'page-loaded-while-down', browserName, testInfo });
    await comeBackWithTryAgainNow();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(venueName);
    await expect(staffTable()).toContainText('Sam Jones');
  });

  test('says Rota Ready is having trouble, with no error toast, when a save gets a 500 and the database is down', async ({
    browserName,
  }, testInfo) => {
    const toDatabaseDown = sendTo(apiWithDatabaseDown);
    await page.route(isApi, (route) => {
      const request = route.request();
      const isHealth = new URL(request.url()).pathname === '/api/health';
      return isHealth || request.method() === 'PATCH' ? toDatabaseDown(route) : route.continue();
    });
    await openSamsDetails();
    await openRow().getByLabel('Phone (optional)').fill('07700 900456');
    await openRow().getByRole('button', { name: 'Save details' }).click();
    await expect(banner()).toContainText(havingTrouble);
    await expect(openRow().getByRole('button', { name: 'Save details' })).toBeEnabled();
    await expectNoToastForASecond();
    await screenshotCloseUp(banner(), { name: 'having-trouble', browserName, testInfo });
    await comeBackWithTryAgainNow();
  });

  test('shows only the toast when a save gets a 500 while the database is fine', async () => {
    const toNoTables = sendTo(apiWithNoTables);
    await page.route(isApi, (route) => (route.request().method() === 'PATCH' ? toNoTables(route) : route.continue()));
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
    await page.clock.fastForward(5000);
    await expect(loadingPage()).toContainText(slowLine);
    await expect(slowMessage()).toHaveCount(0);
    await screenshotCloseUp(loadingPage(), { name: 'slow-loading-page', browserName, testInfo });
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
    await page.clock.fastForward(5000);
    await expect(loadingPage()).toContainText(slowLine);
    me.answer();
    await venueRequested;
    await page.clock.fastForward(3000);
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
    await page.clock.fastForward(5000);
    await expect(slowMessage()).toBeVisible();
    await page.clock.fastForward(60_000);
    await expect(banner()).toHaveCount(0);
    answer();
    await page.clock.fastForward(1000);
    await expect(slowMessage()).toBeVisible();
    await page.clock.fastForward(1000);
    await expect(slowMessage()).toHaveCount(0);
    await expect(banner()).toHaveCount(0);
    await restoreApi();
    await dismissToasts();
  });

  test('gives up on a request after 90 seconds with no answer, and shows the banner', async () => {
    await page.route(isStaffMembersList, () => {});
    const requested = page.waitForRequest((request) => isStaffMembersList(new URL(request.url())));
    await page.reload();
    const unanswered = await requested;
    await expect(loadingPage()).toBeVisible();
    await page.clock.fastForward(60_000);
    await expect(loadingPage()).toContainText(slowLine);
    await expect(banner()).toHaveCount(0);
    await cutOffApi();
    const givenUp = page.waitForEvent('requestfailed', (request) => request === unanswered);
    await page.clock.fastForward(30_000);
    await givenUp;
    await expect(banner()).toContainText(cantReach);
    await expect(slowMessage()).toHaveCount(0);
    await restoreApi();
    await page.clock.fastForward(30_000);
    await expect(banner()).toHaveCount(0);
    await expect(staffTable()).toContainText('Sam Jones');
    await dismissToasts();
  });

  test('waits up to 90 seconds for a health check, so one check can see the API wake up', async () => {
    await cutOffApi();
    await page.reload();
    await expect(banner()).toContainText(cantReach);
    const { answer, hold } = holdApiUntilAnswered((url) => url.pathname === '/api/health');
    let healthChecksStarted = 0;
    page.on('request', (request) => {
      if (new URL(request.url()).pathname === '/api/health') {
        healthChecksStarted += 1;
      }
    });
    const healthAnswered = page.waitForResponse((response) => new URL(response.url()).pathname === '/api/health');
    await hold();
    await page.clock.fastForward(5000);
    await page.clock.fastForward(60_000);
    await expect(banner()).toContainText(cantReach);
    await page.unroute(isApi);
    answer();
    await healthAnswered;
    expect(healthChecksStarted).toBe(1);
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
    await page.route(
      (url) => url.pathname === '/api/health',
      (route) => route.abort('connectionrefused'),
    );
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
    await screenshotCloseUp(offlineBanner(), { name: 'offline', browserName, testInfo });
    await goBackOnline(page);
    await expect(offlineBanner()).toHaveCount(0);
    await expect(toast().filter({ hasText: 'Back online' })).toBeVisible();
    await dismissToasts();
  });

  test('keeps the offline banner while the browser says it is offline, even when a request could get an answer', async () => {
    await setBrowserOnline(false);
    await expect(offlineBanner()).toBeVisible();
    const before = healthChecksAnswered;
    await page.clock.fastForward(5000);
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
