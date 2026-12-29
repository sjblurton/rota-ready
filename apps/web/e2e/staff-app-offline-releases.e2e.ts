import { existsSync, readFileSync, statSync } from 'node:fs';
import { createServer, request as sendRequest, type IncomingMessage, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { stripTypeScriptTypes } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test';
import { addDays } from '@rota-ready/shared';
import { openPageIn, phoneOptions } from './journey-page';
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
const REMOVAL_WORKER = new URL('../service-worker/remove-staff-app-worker.ts', import.meta.url);
const TAKEOVER_WOULD_HAVE_HAPPENED_WITHIN_MS = 2000;

type Network = 'works' | 'gone' | 'newFilesHang' | 'fontsFail' | 'fontsHeld';

const webHost = {
  network: 'works' as Network,
  release: 'first',
  url: '',
  failedFontRequests: 0,
  heldFonts: [] as (() => void)[],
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

test.describe.serial('when a release arrives and its files do not', () => {
  let page: Page;

  test.beforeAll(async ({ browser }) => {
    page = await openApp(browser, await newStaffMember());
    webHost.release = 'weak';
    webHost.network = 'newFilesHang';
  });

  test('reopening it shows the release already on the phone', async () => {
    await page.reload();
    await expect(page.getByRole('listitem').first()).toBeVisible();
    expect(await release(page)).toBe('first');
  });

  test('reopening it with a better signal shows the new release', async () => {
    webHost.network = 'works';
    server.closeAllConnections();
    await page.reload();
    await expect(page.getByRole('listitem').first()).toBeVisible();
    expect(await release(page)).toBe('weak');
  });

  test('leaving it open does not let the new worker take over under it', async () => {
    await expect.poll(() => isReleaseWaiting(page)).toBe(true);
    await page.evaluate(
      (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
      TAKEOVER_WOULD_HAVE_HAPPENED_WITHIN_MS,
    );
    expect(await isReleaseWaiting(page)).toBe(true);
  });
});

test.describe.serial('when the worker of a new release will not install', () => {
  let page: Page;

  test.beforeAll(async ({ browser }) => {
    page = await openApp(browser, await newStaffMember());
    webHost.release = 'broken';
  });

  test('reopening it with a good signal shows the new release', async () => {
    await page.reload();
    await expect(page.getByRole('listitem').first()).toBeVisible();
    expect(await release(page)).toBe('broken');
    await expect.poll(() => releasesKept(page)).toEqual(expect.arrayContaining(['first', 'first']));
  });
});

test.describe.serial('when a new release arrives while the app is open', () => {
  let staffMember: StaffMember;
  let page: Page;

  test.beforeAll(async ({ browser }) => {
    staffMember = await newStaffMember();
    page = await openApp(browser, staffMember);
    webHost.release = 'second';
    await page.reload();
    await expect.poll(() => isReleaseWaiting(page)).toBe(true);
  });

  test('putting it away on Privacy with no signal neither reloads it nor starts the new worker', async () => {
    await page.getByRole('link', { name: 'Privacy' }).click();
    await expect(page).toHaveURL(/\/privacy$/);
    await loseSignal(page.context());
    await setVisibility(page, 'hidden');
    await page.evaluate(
      (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
      TAKEOVER_WOULD_HAVE_HAPPENED_WITHIN_MS,
    );
    expect(await isReleaseWaiting(page)).toBe(true);
    await expect(page).toHaveURL(/\/privacy$/);
  });

  test('reopening it before it is closed shows the release the worker holds', async () => {
    await page.goto(`/my-shifts/${staffMember.id}`);
    await expect(page.getByRole('listitem').first()).toBeVisible();
    expect(await release(page)).toBe('first');
  });

  test('closing and opening it shows the new release', async () => {
    const context = page.context();
    await page.close();
    page = await openPageIn(context);
    await page.goto(`/my-shifts/${staffMember.id}`);
    await expect(page.getByRole('listitem').first()).toBeVisible();
    expect(await release(page)).toBe('second');
    await expect.poll(() => releaseKeptFor(page, '/my-shifts/')).toEqual(['second']);
  });
});

test.describe.serial('when a rollback to the running release fails to install', () => {
  let page: Page;

  test.beforeAll(async ({ browser }) => {
    page = await openApp(browser, await newStaffMember());
    webHost.release = 'second';
    await page.reload();
    await expect.poll(() => isReleaseWaiting(page)).toBe(true);
    webHost.release = 'first';
    webHost.failedFontRequests = 0;
    webHost.network = 'fontsFail';
  });

  test('reopening it has a file fail while the rolled back release installs', async () => {
    await page.reload();
    await expect.poll(() => webHost.failedFontRequests).toBeGreaterThan(0);
    await expect.poll(() => isInstalling(page)).toBe(false);
  });

  test('reopening it with no signal still works', async () => {
    await loseSignal(page.context());
    await page.reload();
    await expect(page.getByRole('listitem').first()).toBeVisible();
  });
});

test.describe.serial('when a waiting release takes over while a later one is still installing', () => {
  let staffMember: StaffMember;
  let page: Page;

  test.beforeAll(async ({ browser }) => {
    staffMember = await newStaffMember();
    page = await openApp(browser, staffMember);
    webHost.release = 'second';
    await page.reload();
    await expect.poll(() => isReleaseWaiting(page)).toBe(true);
    webHost.network = 'fontsHeld';
    webHost.release = 'third';
    await page.reload();
    await expect.poll(() => webHost.heldFonts.length).toBeGreaterThan(0);
  });

  test('closing and opening it lets the waiting release take over', async () => {
    const context = page.context();
    await page.close();
    page = await openPageIn(context);
    await page.goto(`/my-shifts/${staffMember.id}`);
    await expect(page.getByRole('listitem').first()).toBeVisible();
    await expect.poll(() => isReleaseWaiting(page)).toBe(false);
  });

  test('the signal getting better lets the later release finish installing', async () => {
    webHost.network = 'works';
    for (const send of webHost.heldFonts.splice(0)) {
      send();
    }
    await expect.poll(() => isReleaseWaiting(page)).toBe(true);
  });

  test('closing and opening it with no signal shows the later release', async () => {
    const context = page.context();
    await page.close();
    await loseSignal(context);
    page = await openPageIn(context);
    await page.goto(`/my-shifts/${staffMember.id}`);
    await expect(page.getByRole('listitem').first()).toBeVisible();
    expect(await release(page)).toBe('third');
  });
});

test.describe.serial("when the phone's storage for the app fails", () => {
  let page: Page;

  test.beforeAll(async ({ browser }) => {
    page = await openApp(browser, await newStaffMember());
  });

  test('reopening it when the store will not open still works from the network', async () => {
    for (const worker of page.context().serviceWorkers()) {
      await worker.evaluate(() => {
        caches.open = () => Promise.reject(new Error('Storage is broken'));
      });
    }
    await page.reload();
    await expect(page.getByRole('listitem').first()).toBeVisible();
  });

  test('reopening it when the store cannot be read still works from the network', async () => {
    for (const worker of page.context().serviceWorkers()) {
      await worker.evaluate(() => {
        Reflect.deleteProperty(caches, 'open');
        Cache.prototype.match = () => Promise.reject(new Error('Storage is broken'));
      });
    }
    await page.reload();
    await expect(page.getByRole('listitem').first()).toBeVisible();
  });
});

test.describe.serial('when the worker is removed by a release', () => {
  let page: Page;

  test.beforeAll(async ({ browser }) => {
    page = await openApp(browser, await newStaffMember());
    webHost.release = 'removal';
  });

  test('reopening it leaves no worker and no stored files, and still shows the Shifts', async () => {
    await page.reload();
    await expect.poll(() => workersReady(page)).toBe(0);
    await expect.poll(() => cacheNames(page)).toEqual([]);
    await expect(page.getByRole('listitem').first()).toBeVisible();
  });
});

type StaffMember = Awaited<ReturnType<typeof newStaffMember>>;

async function newStaffMember() {
  weeksUsed += 1;
  const week = addDays(FIRST_WEEK, 7 * weeksUsed);
  const venue = { id: venueId, timeZone };
  const { id } = await addStaffMember(owner, venueId, { name: `Sam Jones ${weeksUsed}`, roleId });
  const shift = await addShift(owner, venue, { staffMemberId: id, date: week, startTime: '18:00', endTime: '23:00' });
  await publishWeek(owner, { venueId, weekStart: week });
  const link = await staffLinkOf(owner, { venueId, staffMemberId: id });
  return { id, link, shift, week };
}

async function openPhone(browser: Browser) {
  webHost.network = 'works';
  webHost.release = 'first';
  webHost.heldFonts = [];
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

function namedForThisRelease(text: string) {
  if (webHost.release === 'first') {
    return text;
  }
  return text.replaceAll(/\.css(?=")/g, () => `.release-${webHost.release}.css`);
}

function workerOfThisRelease() {
  if (webHost.release === 'removal') {
    return `const removal = self;\n${stripTypeScriptTypes(readFileSync(REMOVAL_WORKER, 'utf8'))}`;
  }
  const worker = namedForThisRelease(readFileSync(path.join(DIST, 'sw.js'), 'utf8'));
  const versioned = worker.replace(
    /const VERSION = "([^"]+)"/,
    (_, version: string) => `const VERSION = "${version}-${webHost.release}"`,
  );
  if (webHost.release === 'broken') {
    return versioned.replace('const FILES = [', () => 'const FILES = ["/assets/missing.js",');
  }
  return versioned;
}

function pageOfThisRelease() {
  const html = namedForThisRelease(readFileSync(path.join(DIST, 'index.html'), 'utf8'));
  return html.replace('<head>', () => `<head><meta name="release" content="${webHost.release}">`);
}

function sendFile(pathname: string, outgoing: ServerResponse) {
  const onDisk = pathname.replace(/\.release-[a-z]+(?=\.css$)/, '');
  const file = path.join(DIST, onDisk);
  const name = existsSync(file) && statSync(file).isFile() ? onDisk : '/index.html';
  const type = CONTENT_TYPES[path.extname(name)] ?? 'application/octet-stream';
  outgoing.writeHead(200, { 'content-type': type, 'cache-control': 'no-cache' });
  if (name === '/index.html') {
    outgoing.end(pageOfThisRelease());
    return;
  }
  outgoing.end(name === '/sw.js' ? workerOfThisRelease() : readFileSync(path.join(DIST, name)));
}

function answer(incoming: IncomingMessage, outgoing: ServerResponse) {
  const { pathname } = new URL(incoming.url ?? '/', 'http://localhost');
  if (webHost.network === 'gone') {
    incoming.socket.destroy();
    return;
  }
  if (webHost.network === 'newFilesHang' && pathname.includes('.release-')) {
    return;
  }
  if (pathname.startsWith('/api/')) {
    passToApi(incoming, outgoing);
    return;
  }
  const isFont = pathname.endsWith('.woff2');
  if (isFont && webHost.network === 'fontsHeld') {
    webHost.heldFonts.push(() => sendFile(pathname, outgoing));
    return;
  }
  if (isFont && webHost.network === 'fontsFail') {
    webHost.failedFontRequests += 1;
    outgoing.writeHead(500).end();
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

function workersReady(page: Page) {
  return page.evaluate(async () => {
    const registrations = await navigator.serviceWorker.getRegistrations();
    return registrations.filter((registration) => registration.active?.state === 'activated').length;
  });
}

function cacheNames(page: Page) {
  return page.evaluate(() => caches.keys());
}

async function releasesKept(page: Page) {
  const names = await cacheNames(page);
  return names.map((name) => name.slice(name.lastIndexOf('-') + 1));
}

function releaseKeptFor(page: Page, scope: string) {
  return page.evaluate(
    async (path) => (await caches.keys()).filter((name) => name.includes(path)).map((name) => name.split('-').at(-1)),
    scope,
  );
}

function isReleaseWaiting(page: Page) {
  return page.evaluate(async () => {
    const registration = await navigator.serviceWorker.getRegistration('/my-shifts/');
    return registration?.waiting?.state === 'installed';
  });
}

function isInstalling(page: Page) {
  return page.evaluate(async () => {
    const registration = await navigator.serviceWorker.getRegistration();
    return registration?.installing !== null;
  });
}

function release(page: Page) {
  return page.evaluate(() => document.querySelector('meta[name="release"]')?.getAttribute('content'));
}
