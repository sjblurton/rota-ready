import { existsSync, readFileSync, statSync } from 'node:fs';
import { createServer, request as sendRequest, type IncomingMessage, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test';
import { addDays } from '@rota-ready/shared';
import { openPageIn, phoneOptions, screenshotStep } from './journey-page';
import {
  addRole,
  addShift,
  addStaffMember,
  createVenue,
  publishWeek,
  signUpOwner,
  staffLinkOf,
  type Owner,
} from './seed';

const DIST = fileURLToPath(new URL('../dist/', import.meta.url));
const CONTENT_TYPES: Record<string, string> = {
  '.css': 'text/css',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.js': 'text/javascript',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
};
const NO_INTERNET = /^No internet\. Last updated today at \d\d:\d\d$/;
const LAST_UPDATED = /^Last updated today at \d\d:\d\d$/;
const TWO_DAYS = 2 * 24 * 60 * 60 * 1000;

type Network = 'works' | 'gone' | 'hangs' | 'readsHang' | 'rotaReadyHangs' | 'rotaReadyFails' | 'iconFails';

const webHost = { network: 'works' as Network, url: '' };

const timeZone = 'Europe/London';
const FIRST_WEEK = '2030-06-03';

let server: ReturnType<typeof createServer>;
let owner: Owner;
let venueId: string;
let roleId: string;
let weeksUsed = 0;
const contexts: BrowserContext[] = [];

test.beforeAll(async ({ baseURL }) => {
  server = createServer(answer);
  await new Promise<void>((resolve) => server.listen(0, resolve));
  webHost.url = `http://localhost:${(server.address() as AddressInfo).port}`;
  owner = await signUpOwner(baseURL);
  venueId = (await createVenue(owner, { name: 'The Red Lion', timeZone })).id;
  roleId = (await addRole(owner, { venueId, name: 'Floor' })).id;
});

test.afterAll(async () => {
  await Promise.all(contexts.map((context) => context.close()));
  server.closeAllConnections();
  server.close();
  await owner.api.dispose();
});

test.describe.serial('when only Rota Ready is slow to answer', () => {
  let page: Page;

  test.beforeAll(async ({ browser }) => {
    page = await openApp(browser, await newStaffMember());
    webHost.network = 'rotaReadyHangs';
  });

  test("reopening it says when the Shifts were updated, not that there's no internet", async ({
    browserName,
  }, testInfo) => {
    await page.reload();
    await expect(page.getByRole('status').getByText(LAST_UPDATED)).toBeVisible({ timeout: 10_000 });
    await screenshotStep(page, { browserName, testInfo, name: 'slow' });
  });
});

test.describe.serial('when Rota Ready answers with an error, two days after the Shifts loaded', () => {
  let staffMember: StaffMember;
  let page: Page;
  let loadedAt: number;
  const earlier = /^Last updated (?!today).+ at \d\d:\d\d$/;

  test.beforeAll(async ({ browser }) => {
    staffMember = await newStaffMember();
    page = await openApp(browser, staffMember);
    webHost.network = 'rotaReadyFails';
    loadedAt = await page.evaluate(ageStoredShifts, { key: `rota-ready:staff-shifts:${staffMember.id}`, by: TWO_DAYS });
  });

  test('reopening it keeps the stored Shifts, with the day they loaded', async () => {
    await page.reload();
    await expect(page.getByRole('status').getByText(earlier)).toBeVisible({ timeout: 10_000 });
    await expect(page.getByRole('listitem').first()).toContainText('18:00–23:00');
  });

  test('Seen all leaves the time the Shifts loaded as it was', async () => {
    const seenAll = page.getByRole('button', { name: 'Seen all' });
    await seenAll.click();
    await expect(seenAll).toHaveAttribute('aria-disabled', 'false');
    await expect(page.getByRole('status').getByText(earlier)).toBeVisible();
    expect(await page.evaluate(storedLoadedAt, `rota-ready:staff-shifts:${staffMember.id}`)).toBe(loadedAt);
  });
});

test.describe.serial('when Rota Ready answers with an error and then recovers', () => {
  let page: Page;

  test.beforeAll(async ({ browser }) => {
    page = await openApp(browser, await newStaffMember());
    webHost.network = 'rotaReadyFails';
  });

  test('reopening it says when the Shifts were updated', async () => {
    await page.reload();
    await expect(page.getByRole('status').getByText(LAST_UPDATED)).toBeVisible({ timeout: 10_000 });
  });

  test('Try again brings them up to date, with the focus on the greeting', async () => {
    webHost.network = 'works';
    await page.getByRole('status').getByRole('button', { name: 'Try again' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Last updated' })).toHaveCount(0);
    await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
  });
});

test.describe.serial('when the signal comes back but Rota Ready answers with an error', () => {
  let page: Page;

  test.beforeAll(async ({ browser }) => {
    page = await openApp(browser, await newStaffMember());
    await loseSignal(page.context());
    await expect(page.getByRole('status').getByText(NO_INTERNET)).toBeVisible();
  });

  test('getting the signal back keeps saying when the Shifts loaded, with Try again', async () => {
    webHost.network = 'rotaReadyFails';
    await page.context().setOffline(false);
    await expect(page.getByRole('status').getByRole('button', { name: 'Try again' })).toBeVisible();
    await expect(page.getByRole('status').getByText(LAST_UPDATED)).toBeVisible();
  });
});

test.describe.serial('when the Shifts are slow again after the web app could not be reached', () => {
  let page: Page;

  test.beforeAll(async ({ browser }) => {
    page = await openApp(browser, await newStaffMember());
    webHost.network = 'hangs';
    await page.reload();
    await expect(page.getByRole('status').getByText(NO_INTERNET)).toBeVisible({ timeout: 15_000 });
    webHost.network = 'iconFails';
    await lookAgain(page);
    await expect(page.getByRole('status').filter({ hasText: 'Last updated' })).toHaveCount(0, { timeout: 15_000 });
  });

  test("looking again says when they were updated, without first saying there's no internet", async () => {
    webHost.network = 'hangs';
    await lookAgain(page);
    await expect(page.getByRole('status').filter({ hasText: 'Last updated' })).toHaveText(/^Last updated/);
  });
});

test.describe.serial('when an app left open is looked at two days later and nothing answers', () => {
  let page: Page;

  test.beforeAll(async ({ browser }) => {
    page = await openApp(browser, await newStaffMember());
    await page.clock.install();
    await page.reload();
    await expect(page.getByRole('listitem').first()).toBeVisible();
    webHost.network = 'hangs';
    await setVisibility(page, 'hidden');
    await page.clock.fastForward('48:00:00');
  });

  test('looking at it says which day the Shifts loaded, and that there is no internet', async () => {
    await setVisibility(page, 'visible');
    await expect(page.getByRole('status').getByText(/^No internet\. Last updated (?!today)/)).toBeVisible({
      timeout: 15_000,
    });
  });

  test('getting an answer again brings them up to date by itself', async () => {
    webHost.network = 'works';
    await expect(page.getByRole('status').filter({ hasText: 'Last updated' })).toHaveCount(0, { timeout: 15_000 });
  });
});

test.describe.serial('when the phone is still in the hand the morning after it lost signal', () => {
  let page: Page;

  test.beforeAll(async ({ browser }) => {
    page = await openApp(browser, await newStaffMember());
    await page.clock.install();
    await page.reload();
    await expect(page.getByRole('listitem').first()).toBeVisible();
    await loseSignal(page.context());
    await expect(page.getByRole('status').getByText(NO_INTERNET)).toBeVisible();
  });

  test('a day passing stops it calling the day they loaded today', async () => {
    await page.clock.fastForward('24:00:00');
    await expect(page.getByRole('status').getByText(/^No internet\. Last updated (?!today)/)).toBeVisible();
  });
});

test.describe.serial('when the Shifts cannot be read back after Seen all', () => {
  let page: Page;

  test.beforeAll(async ({ browser }) => {
    page = await openApp(browser, await newStaffMember());
    webHost.network = 'readsHang';
    await page.reload();
    await expect(page.getByRole('status').getByText(LAST_UPDATED)).toBeVisible({ timeout: 10_000 });
  });

  test('Seen all says to reload, and still says when they were last updated', async () => {
    await page.getByRole('button', { name: 'Seen all' }).click();
    await expect(page.getByText(/Reload the page to see/)).toBeVisible({ timeout: 20_000 });
    await expect(page.getByRole('status').getByText(LAST_UPDATED)).toBeVisible();
  });

  test('asking for cover clears what Seen all said', async () => {
    await page.getByRole('button', { name: /^Ask for cover for your Shift/ }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Ask for cover' }).click();
    await expect(page.getByRole('button', { name: /^I can work it/ })).toBeVisible();
    await expect(page.getByText(/Reload the page to see/)).toHaveCount(0);
  });

  test('taking the request back does not bring it back', async () => {
    await page.getByRole('button', { name: /^I can work it/ }).click();
    await expect(page.getByRole('button', { name: /^Ask for cover for your Shift/ })).toBeVisible();
    await expect(page.getByText(/Reload the page to see/)).toHaveCount(0);
  });
});

test.describe.serial('when the browser dates the page from before the phone slept', () => {
  let page: Page;

  test.beforeAll(async ({ browser }) => {
    page = await openApp(browser, await newStaffMember());
    await page.addInitScript(() => Object.defineProperty(performance, 'timeOrigin', { get: () => 0 }));
    webHost.network = 'rotaReadyHangs';
  });

  test('reopening it still says when the Shifts were updated', async () => {
    await page.reload();
    await expect(page.getByRole('status').getByText(LAST_UPDATED)).toBeVisible({ timeout: 10_000 });
  });
});

type StaffMember = Awaited<ReturnType<typeof newStaffMember>>;

async function newStaffMember() {
  weeksUsed += 1;
  const week = addDays(FIRST_WEEK, 7 * weeksUsed);
  const venue = { id: venueId, timeZone };
  const { id } = await addStaffMember(owner, venueId, { name: `Sam Jones ${weeksUsed}`, roleId });
  await addShift(owner, venue, { staffMemberId: id, date: week, startTime: '18:00', endTime: '23:00' });
  await publishWeek(owner, { venueId, weekStart: week });
  const link = await staffLinkOf(owner, { venueId, staffMemberId: id });
  return { id, link };
}

async function openPhone(browser: Browser) {
  webHost.network = 'works';
  const context = await browser.newContext({
    ...phoneOptions(browser),
    baseURL: webHost.url,
    serviceWorkers: 'allow',
  });
  contexts.push(context);
  return openPageIn(context);
}

async function openApp(browser: Browser, { id, link }: StaffMember) {
  const page = await openPhone(browser);
  await page.goto(new URL(link).pathname);
  await expect.poll(() => workersReady(page)).toBe(2);
  await page.goto(`/my-shifts/${id}`);
  await expect(page.getByRole('listitem').first()).toBeVisible();
  return page;
}

function passToApi(incoming: IncomingMessage, outgoing: ServerResponse) {
  const api = sendRequest(
    { port: process.env.E2E_API_PORT, path: incoming.url, method: incoming.method, headers: incoming.headers },
    (answer) => {
      outgoing.writeHead(answer.statusCode ?? 502, answer.headers);
      answer.pipe(outgoing);
    },
  );
  incoming.pipe(api);
}

function sendFile(pathname: string, outgoing: ServerResponse) {
  const file = path.join(DIST, pathname);
  const name = existsSync(file) && statSync(file).isFile() ? pathname : '/index.html';
  const type = CONTENT_TYPES[path.extname(name)] ?? 'application/octet-stream';
  outgoing.writeHead(200, { 'content-type': type, 'cache-control': 'no-cache' });
  outgoing.end(readFileSync(path.join(DIST, name)));
}

function answer(incoming: IncomingMessage, outgoing: ServerResponse) {
  const { pathname } = new URL(incoming.url ?? '/', 'http://localhost');
  const isForRotaReady = pathname.startsWith('/api/');
  if (webHost.network === 'gone' || (pathname === '/favicon.svg' && webHost.network === 'iconFails')) {
    incoming.socket.destroy();
    return;
  }
  if (webHost.network === 'hangs' || (isForRotaReady && webHost.network === 'rotaReadyHangs')) {
    return;
  }
  if (isForRotaReady && webHost.network === 'rotaReadyFails') {
    outgoing.writeHead(500, { 'content-type': 'application/json' }).end('{"code":"internal"}');
    return;
  }
  if (isForRotaReady && incoming.method === 'GET' && webHost.network === 'readsHang') {
    return;
  }
  if (isForRotaReady) {
    passToApi(incoming, outgoing);
    return;
  }
  sendFile(pathname, outgoing);
}

async function loseSignal(context: BrowserContext) {
  webHost.network = 'gone';
  await context.setOffline(true);
}

async function setVisibility(page: Page, state: 'hidden' | 'visible') {
  await page.evaluate((visibility) => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => visibility });
    document.dispatchEvent(new Event('visibilitychange', { bubbles: true }));
  }, state);
}

async function lookAgain(page: Page) {
  await setVisibility(page, 'hidden');
  await setVisibility(page, 'visible');
}

function workersReady(page: Page) {
  return page.evaluate(async () => {
    const registrations = await navigator.serviceWorker.getRegistrations();
    return registrations.filter((registration) => registration.active?.state === 'activated').length;
  });
}

type AgeStoredShiftsArguments = { key: string; by: number };

function ageStoredShifts({ key, by }: AgeStoredShiftsArguments) {
  const stored = JSON.parse(localStorage.getItem(key) ?? 'null') as { loadedAt: number };
  stored.loadedAt -= by;
  localStorage.setItem(key, JSON.stringify(stored));
  return stored.loadedAt;
}

function storedLoadedAt(key: string) {
  return (JSON.parse(localStorage.getItem(key) ?? 'null') as { loadedAt: number }).loadedAt;
}
