import { existsSync, readFileSync, statSync } from 'node:fs';
import { createServer, request as sendRequest, type IncomingMessage, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test';
import { addDays } from '@rota-ready/shared';
import { openPageIn, phoneOptions, screenshotCloseUp, screenshotStep } from './journey-page';
import {
  addRole,
  addShift,
  addStaffMember,
  changeShift,
  createVenue,
  firstDepartmentPath,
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

const webHost = { network: 'works' as 'works' | 'gone' | 'hangs', url: '' };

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

test.describe.serial('when the installed app is opened with no signal', () => {
  let staffMember: StaffMember;
  let page: Page;

  test.beforeAll(async ({ browser }) => {
    staffMember = await newStaffMember();
    page = await openApp(browser, staffMember);
  });

  test('reopening it shows the Shifts as they last loaded', async ({ browserName }, testInfo) => {
    await loseSignal(page.context());
    await page.reload();
    await expect(page.getByRole('listitem').first()).toContainText('18:00–23:00');
    await tellThePageItIsOffline(page.context());
    await screenshotStep(page, { browserName, testInfo, name: 'no-internet' });
  });

  test('reloading says there is no internet and when they were updated, once', async ({ browserName }, testInfo) => {
    await page.reload();
    await tellThePageItIsOffline(page.context());
    const message = page.getByRole('status').getByText(NO_INTERNET);
    await expect(message).toBeVisible();
    await expect(page.getByText("You're offline.", { exact: false })).toBeHidden();
    await screenshotCloseUp(message, { name: 'no-internet', browserName, testInfo });
  });

  test("Seen all says it wasn't saved", async () => {
    await page.getByRole('button', { name: 'Seen all' }).click();
    await expect(page.getByText("You're offline, so that wasn't saved.")).toBeVisible();
  });

  test('closing and opening it keeps only their own Shifts, and no Staff Link in a cache', async () => {
    const context = page.context();
    await page.close();
    page = await openPageIn(context);
    await page.goto(`/my-shifts/${staffMember.id}`);
    await expect(page.getByRole('listitem').first()).toBeVisible();
    const token = new URL(staffMember.link).pathname.replace('/s/', '');
    const { cached, databases, localStorage } = await storedOnThePhone(page);
    expect(cached.filter((pathname) => pathname.includes(token) || pathname.startsWith('/api'))).toEqual([]);
    expect(databases).toEqual([]);
    expect(localStorage.filter(([key, value]) => key.includes(token) || value.includes(token))).toEqual([
      [`rota-ready:staff-app-token:${staffMember.id}`, token],
    ]);
    const shifts = localStorage.find(([key]) => key === `rota-ready:staff-shifts:${staffMember.id}`)?.[1];
    expect(shifts).toContain('"firstName":"Sam"');
    expect(shifts).not.toContain('Priya');
  });
});

test.describe.serial('when a Shift moves while the phone has no signal', () => {
  let staffMember: StaffMember;
  let page: Page;

  test.beforeAll(async ({ browser }) => {
    staffMember = await newStaffMember();
    page = await openApp(browser, staffMember);
    await loseSignal(page.context());
    await page.reload();
    await tellThePageItIsOffline(page.context());
  });

  test('getting the signal back updates it by itself', async () => {
    const { shift, week } = staffMember;
    await changeShift(owner, {
      venueId,
      shift,
      changes: { startsAt: `${week}T09:00:00.000Z`, endsAt: `${week}T14:00:00.000Z` },
    });
    const departmentPath = await firstDepartmentPath(owner, venueId);
    expect((await owner.api.post(`${departmentPath}/rotas/${week}/send-updates`)).ok()).toBe(true);
    await getSignal(page.context());
    await expect(page.getByRole('listitem').first()).toContainText('10:00–15:00');
    await expect(page.getByRole('status').getByText(NO_INTERNET)).toHaveCount(0);
  });
});

test.describe.serial('when Privacy is opened on a Staff Link with no signal', () => {
  let page: Page;

  test.beforeAll(async ({ browser }) => {
    const { link } = await newStaffMember();
    page = await openPhone(browser);
    await page.goto(new URL(link).pathname);
    await expect.poll(() => workersReady(page)).toBe(2);
    await loseSignal(page.context());
    await page.reload();
    await expect(page.getByRole('listitem').first()).toBeVisible();
  });

  test('Privacy opens', async () => {
    await page.getByRole('link', { name: 'Privacy' }).click();
    await expect(page).toHaveURL(/\/privacy$/);
  });

  test('going back still shows the stored Shifts', async () => {
    await page.goBack();
    await expect(page.getByRole('listitem').first()).toContainText('18:00–23:00');
    await expect(page.getByRole('status').getByText(NO_INTERNET)).toBeVisible();
  });
});

test.describe.serial('when the phone says it has a signal but nothing answers', () => {
  let page: Page;

  test.beforeAll(async ({ browser }) => {
    page = await openApp(browser, await newStaffMember());
    webHost.network = 'hangs';
  });

  test('reopening it shows the stored Shifts and says there is no internet', async () => {
    await page.reload();
    await expect(page.getByRole('listitem').first()).toContainText('18:00–23:00');
    await expect(page.getByRole('status').getByText(NO_INTERNET)).toBeVisible({ timeout: 10_000 });
  });

  test('Seen all says it may not have been saved', async () => {
    webHost.network = 'gone';
    await page.getByRole('button', { name: 'Seen all' }).click();
    await expect(page.getByText("Couldn't reach Rota Ready, so that may not have been saved.")).toBeVisible();
  });
});

type StaffMember = Awaited<ReturnType<typeof newStaffMember>>;

async function newStaffMember() {
  weeksUsed += 1;
  const week = addDays(FIRST_WEEK, 7 * weeksUsed);
  const venue = { id: venueId, timeZone };
  const { id } = await addStaffMember(owner, venueId, { name: `Sam Jones ${weeksUsed}`, roleId });
  const shift = await addShift(owner, venue, { staffMemberId: id, date: week, startTime: '18:00', endTime: '23:00' });
  const priya = await addStaffMember(owner, venueId, { name: 'Priya Shah', roleId });
  await addShift(owner, venue, { staffMemberId: priya.id, date: week, startTime: '07:00', endTime: '11:00' });
  await publishWeek(owner, { venueId, weekStart: week });
  const link = await staffLinkOf(owner, { venueId, staffMemberId: id });
  return { id, link, shift, week };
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
  if (webHost.network === 'gone') {
    incoming.socket.destroy();
    return;
  }
  if (webHost.network === 'hangs') {
    return;
  }
  if (pathname.startsWith('/api/')) {
    passToApi(incoming, outgoing);
    return;
  }
  sendFile(pathname, outgoing);
}

async function tellThePageItIsOffline(context: BrowserContext) {
  await context.setOffline(false);
  await context.setOffline(true);
}

async function loseSignal(context: BrowserContext) {
  webHost.network = 'gone';
  await context.setOffline(true);
}

async function getSignal(context: BrowserContext) {
  webHost.network = 'works';
  await context.setOffline(false);
}

function workersReady(page: Page) {
  return page.evaluate(async () => {
    const registrations = await navigator.serviceWorker.getRegistrations();
    return registrations.filter((registration) => registration.active?.state === 'activated').length;
  });
}

function storedOnThePhone(page: Page) {
  return page.evaluate(async () => {
    const names = await caches.keys();
    const kept = await Promise.all(names.map(async (name) => (await caches.open(name)).keys()));
    return {
      cached: kept.flat().map((request) => new URL(request.url).pathname),
      databases: (await indexedDB.databases()).map((database) => database.name),
      localStorage: Object.entries(localStorage as unknown as Record<string, string>),
      registrations: (await navigator.serviceWorker.getRegistrations()).map((registration) => registration.scope),
    };
  });
}
