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
  logIn,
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

const webHost = {
  network: 'works' as 'works' | 'gone',
  url: '',
  isHoldingAnswers: false,
  heldAnswers: [] as (() => void)[],
};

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

test.describe.serial('when the Staff Link was replaced while the phone had no signal', () => {
  let staffMember: StaffMember;
  let page: Page;

  test.beforeAll(async ({ browser }) => {
    staffMember = await newStaffMember();
    page = await openApp(browser, staffMember);
    await loseSignal(page.context());
    await page.reload();
    await expect(page.getByRole('listitem').first()).toBeVisible();
    await tellThePageItIsOffline(page.context());
    await replaceStaffLink(staffMember);
  });

  test('getting the signal back says the link is not valid', async () => {
    await getSignal(page.context());
    await expect(page.getByRole('heading', { name: "This link isn't valid" })).toBeVisible();
  });

  test('reloading finds the stored Shifts wiped', async () => {
    await page.reload();
    await expect(page.getByRole('heading', { name: "This link isn't valid" })).toBeVisible();
    const { localStorage } = await storedOnThePhone(page);
    expect(localStorage.map(([key]) => key)).not.toContain(`rota-ready:staff-shifts:${staffMember.id}`);
  });

  test('opening it with no signal again says plainly that no Shifts have loaded', async ({ browserName }, testInfo) => {
    webHost.network = 'gone';
    await page.reload();
    await expect(page.getByRole('heading', { name: 'No internet' })).toBeVisible();
    await expect(page.getByText("Your Shifts haven't loaded on this phone yet.", { exact: false })).toBeVisible();
    await screenshotStep(page, { browserName, testInfo, name: 'never-loaded' });
  });
});

test.describe.serial('when a link is replaced while Seen all is still being sent', () => {
  let staffMember: StaffMember;
  let page: Page;

  test.beforeAll(async ({ browser }) => {
    staffMember = await newStaffMember();
    page = await openApp(browser, staffMember);
    webHost.isHoldingAnswers = true;
    await page.getByRole('button', { name: 'Seen all' }).click();
    await expect.poll(() => webHost.heldAnswers.length).toBe(1);
    await replaceStaffLink(staffMember);
  });

  test('looking again says the link is not valid', async () => {
    await lookAgain(page);
    await expect(page.getByRole('heading', { name: "This link isn't valid" })).toBeVisible();
  });

  test('the answer arriving leaves none of its Shifts on the phone', async () => {
    const answered = page.waitForResponse((response) => response.url().endsWith('/confirm-shifts'));
    webHost.isHoldingAnswers = false;
    for (const send of webHost.heldAnswers.splice(0)) {
      send();
    }
    await (await answered).finished();
    await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 500)));
    const { localStorage } = await storedOnThePhone(page);
    expect(localStorage.map(([key]) => key)).not.toContain(`rota-ready:staff-shifts:${staffMember.id}`);
  });
});

test.describe.serial('when an Owner opens the Rota on a phone that has opened a Staff Link', () => {
  let week: string;
  let page: Page;

  test.beforeAll(async ({ browser }) => {
    const staffMember = await newStaffMember();
    week = staffMember.week;
    page = await openApp(browser, staffMember);
    await logIn(page, owner, 'The Red Lion');
  });

  test('the Rota comes from the network, under no worker', async () => {
    await page.goto(`/venues/${venueId}/rota/${week}`);
    await expect(page.getByText('Priya Shah').first()).toBeVisible();
    expect(await page.evaluate(() => navigator.serviceWorker.controller)).toBeNull();
  });

  test('reloading the Rota stores nothing of it', async () => {
    await page.reload();
    await expect(page.getByText('Priya Shah').first()).toBeVisible();
    const { cached, databases, localStorage } = await storedOnThePhone(page);
    expect(cached.filter((pathname) => pathname.startsWith('/api') || pathname.startsWith('/venues'))).toEqual([]);
    expect(databases).toEqual([]);
    expect(localStorage.filter(([, value]) => value.includes('Priya'))).toEqual([]);
  });
});

test.describe.serial('when an Owner opens the Rota on their own phone', () => {
  let week: string;
  let page: Page;

  test.beforeAll(async ({ browser }) => {
    week = (await newStaffMember()).week;
    page = await openPhone(browser);
    await logIn(page, owner, 'The Red Lion');
  });

  test('the Rota leaves no worker, cache, database or anything of it in storage', async () => {
    await page.goto(`/venues/${venueId}/rota/${week}`);
    await expect(page.getByText('Priya Shah').first()).toBeVisible();
    const { cached, databases, localStorage, registrations } = await storedOnThePhone(page);
    expect({ cached, databases, registrations }).toEqual({ cached: [], databases: [], registrations: [] });
    expect(localStorage.filter(([, value]) => /Priya|Sam Jones|startsAt/.test(value))).toEqual([]);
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

async function replaceStaffLink({ id }: StaffMember) {
  const regenerate = `/api/venues/${venueId}/staff-members/${id}/staff-link/regenerate`;
  expect((await owner.api.post(regenerate)).ok()).toBe(true);
}

async function openPhone(browser: Browser) {
  webHost.network = 'works';
  webHost.isHoldingAnswers = false;
  webHost.heldAnswers = [];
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
  if (!pathname.startsWith('/api/')) {
    sendFile(pathname, outgoing);
    return;
  }
  if (incoming.method !== 'GET' && webHost.isHoldingAnswers) {
    webHost.heldAnswers.push(() => passToApi(incoming, outgoing));
    return;
  }
  passToApi(incoming, outgoing);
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
