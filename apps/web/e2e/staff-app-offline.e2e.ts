import { existsSync, readFileSync, statSync } from 'node:fs';
import { createServer, request as sendRequest, type IncomingMessage, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { stripTypeScriptTypes } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test';
import type { Shift } from '@rota-ready/shared';
import { openPageIn, phoneOptions, screenshotCloseUp, screenshotStep } from './journey-page';
import {
  addRole,
  addShift,
  addStaffMember,
  changeShift,
  createVenue,
  firstDepartmentPath,
  logIn,
  publishWeek,
  signUpOwner,
  staffLinkOf,
  type Owner,
} from './seed';

const WEEK = '2030-06-03';
const DIST = fileURLToPath(new URL('../dist/', import.meta.url));
const REMOVAL_WORKER = new URL('../service-worker/remove-staff-app-worker.ts', import.meta.url);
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
const LAST_UPDATED_EARLIER = /^Last updated (?!today).+ at \d\d:\d\d$/;
const TWO_DAYS = 2 * 24 * 60 * 60 * 1000;
const TAKEOVER_WOULD_HAVE_HAPPENED_WITHIN_MS = 2000;

type Network =
  | 'works'
  | 'gone'
  | 'hangs'
  | 'readsHang'
  | 'rotaReadyHangs'
  | 'rotaReadyFails'
  | 'newFilesHang'
  | 'fontsFail'
  | 'iconFails'
  | 'fontsHeld';

const webHost = {
  network: 'works' as Network,
  release: 'first',
  url: '',
  isHoldingAnswers: false,
  heldAnswers: [] as (() => void)[],
  failedFontRequests: 0,
  heldFonts: [] as (() => void)[],
};

function namedForThisRelease(text: string) {
  if (webHost.release === 'first') {
    return text;
  }
  return text.replaceAll(/\.css(?=")/g, () => `.release-${webHost.release}.css`);
}

function passToApi(incoming: IncomingMessage, outgoing: ServerResponse) {
  const api = sendRequest(
    {
      port: process.env.E2E_API_PORT,
      path: incoming.url,
      method: incoming.method,
      headers: incoming.headers,
    },
    (answer) => {
      outgoing.writeHead(answer.statusCode ?? 502, answer.headers);
      answer.pipe(outgoing);
    },
  );
  incoming.pipe(api);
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
  const isFile = existsSync(file) && statSync(file).isFile();
  const name = isFile ? onDisk : '/index.html';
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
  const isForRotaReady = pathname.startsWith('/api/');
  if (webHost.network === 'hangs' || (isForRotaReady && webHost.network === 'rotaReadyHangs')) {
    return;
  }
  if (webHost.network === 'newFilesHang' && pathname.includes('.release-')) {
    return;
  }
  if (isForRotaReady && webHost.network === 'rotaReadyFails') {
    outgoing.writeHead(500, { 'content-type': 'application/json' }).end('{"code":"internal"}');
    return;
  }
  if (isForRotaReady && incoming.method !== 'GET' && webHost.isHoldingAnswers) {
    webHost.heldAnswers.push(() => passToApi(incoming, outgoing));
    return;
  }
  if (isForRotaReady && incoming.method === 'GET' && webHost.network === 'readsHang') {
    return;
  }
  if (isForRotaReady) {
    passToApi(incoming, outgoing);
    return;
  }
  if (pathname === '/favicon.svg' && webHost.network === 'iconFails') {
    incoming.socket.destroy();
    return;
  }
  if (webHost.network === 'fontsHeld' && pathname.endsWith('.woff2')) {
    webHost.heldFonts.push(() => sendFile(pathname, outgoing));
    return;
  }
  if (webHost.network === 'fontsFail' && pathname.endsWith('.woff2')) {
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

async function tellThePageItIsOffline(context: BrowserContext) {
  await context.setOffline(false);
  await context.setOffline(true);
}

async function getSignal(context: BrowserContext) {
  webHost.network = 'works';
  await context.setOffline(false);
}

async function lookAgain(page: Page) {
  await setVisibility(page, 'hidden');
  await setVisibility(page, 'visible');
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

function releaseKeptFor(page: Page, scope: string) {
  return page.evaluate(
    async (path) => (await caches.keys()).filter((name) => name.includes(path)).map((name) => name.split('-').at(-1)),
    scope,
  );
}

function release(page: Page) {
  return page.evaluate(() => document.querySelector('meta[name="release"]')?.getAttribute('content'));
}

function shiftCard(page: Page) {
  return page.getByRole('listitem').first();
}

function notice(page: Page, message: RegExp) {
  return page.getByRole('status').getByText(message);
}

test.describe.serial("A Staff Member's app with a poor signal", () => {
  let server: ReturnType<typeof createServer>;
  let owner: Owner;
  let venueId: string;
  let samsId: string;
  let samsLink: string;
  let shift: Shift;
  let alexId: string;
  let alexLink: string;
  let joId: string;
  let joLink: string;
  const contexts: BrowserContext[] = [];

  async function openPhone(browser: Browser) {
    const context = await browser.newContext({
      ...phoneOptions(browser),
      baseURL: webHost.url,
      serviceWorkers: 'allow',
    });
    contexts.push(context);
    return openPageIn(context);
  }

  type OpenAppArguments = { link: string; staffMemberId: string };

  async function openApp(browser: Browser, { link, staffMemberId }: OpenAppArguments) {
    const page = await openPhone(browser);
    await page.goto(new URL(link).pathname);
    await expect.poll(() => workersReady(page)).toBe(2);
    await page.goto(`/my-shifts/${staffMemberId}`);
    await expect(shiftCard(page)).toBeVisible();
    return page;
  }

  function openSamsApp(browser: Browser) {
    return openApp(browser, { link: samsLink, staffMemberId: samsId });
  }

  function openAlexsApp(browser: Browser) {
    return openApp(browser, { link: alexLink, staffMemberId: alexId });
  }

  test.beforeAll(async ({ baseURL }) => {
    server = createServer(answer);
    await new Promise<void>((resolve) => server.listen(0, resolve));
    webHost.url = `http://localhost:${(server.address() as AddressInfo).port}`;
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: 'The Red Lion', timeZone: 'Europe/London' });
    venueId = venue.id;
    const role = await addRole(owner, { venueId, name: 'Floor' });
    samsId = (await addStaffMember(owner, venueId, { name: 'Sam Jones', roleId: role.id })).id;
    const priya = await addStaffMember(owner, venueId, { name: 'Priya Shah', roleId: role.id });
    shift = await addShift(owner, venue, { staffMemberId: samsId, date: WEEK, startTime: '18:00', endTime: '23:00' });
    await addShift(owner, venue, { staffMemberId: priya.id, date: WEEK, startTime: '07:00', endTime: '11:00' });
    alexId = (await addStaffMember(owner, venueId, { name: 'Alex Reed', roleId: role.id })).id;
    await addShift(owner, venue, { staffMemberId: alexId, date: WEEK, startTime: '12:00', endTime: '16:00' });
    joId = (await addStaffMember(owner, venueId, { name: 'Jo Park', roleId: role.id })).id;
    await addShift(owner, venue, { staffMemberId: joId, date: WEEK, startTime: '16:00', endTime: '20:00' });
    await publishWeek(owner, { venueId, weekStart: WEEK });
    joLink = await staffLinkOf(owner, { venueId, staffMemberId: joId });
    alexLink = await staffLinkOf(owner, { venueId, staffMemberId: alexId });
    samsLink = await staffLinkOf(owner, { venueId, staffMemberId: samsId });
  });

  test.afterAll(async () => {
    await Promise.all(contexts.map((context) => context.close()));
    server.closeAllConnections();
    server.close();
    await owner.api.dispose();
  });

  test.describe.serial('when the installed app is opened with no signal', () => {
    let page: Page;

    test.beforeAll(async ({ browser }) => {
      page = await openSamsApp(browser);
      await loseSignal(page.context());
      await page.reload();
      await expect(shiftCard(page)).toBeVisible();
      await tellThePageItIsOffline(page.context());
    });

    test('shows the Shifts as they last loaded', async ({ browserName }, testInfo) => {
      await expect(shiftCard(page)).toContainText('18:00–23:00');
      await screenshotStep(page, { browserName, testInfo, name: 'no-internet' });
    });

    test('says there is no internet, and when they were updated', async ({ browserName }, testInfo) => {
      await expect(notice(page, NO_INTERNET)).toBeVisible();
      await screenshotCloseUp(notice(page, NO_INTERNET), { name: 'no-internet', browserName, testInfo });
    });

    test('says it is offline once, not in the bar at the bottom too', async () => {
      await expect(page.getByText("You're offline.", { exact: false })).toBeHidden();
    });

    test("stores only Sam's own Shifts, and never the Staff Link in a cache", async () => {
      const token = new URL(samsLink).pathname.replace('/s/', '');
      const { cached, databases, localStorage } = await storedOnThePhone(page);
      expect(cached.filter((pathname) => pathname.includes(token) || pathname.startsWith('/api'))).toEqual([]);
      expect(databases).toEqual([]);
      expect(localStorage.filter(([key, value]) => key.includes(token) || value.includes(token))).toEqual([
        [`rota-ready:staff-app-token:${samsId}`, token],
      ]);
      const shifts = localStorage.find(([key]) => key === `rota-ready:staff-shifts:${samsId}`)?.[1];
      expect(shifts).toContain('"firstName":"Sam"');
      expect(shifts).not.toContain('Priya');
    });

    test.describe.serial('and Seen all is tapped', () => {
      test.beforeAll(async () => {
        await page.getByRole('button', { name: 'Seen all' }).click();
      });

      test("says it wasn't saved", async () => {
        await expect(page.getByText("You're offline, so that wasn't saved.")).toBeVisible();
      });
    });

    test.describe.serial('and the signal comes back after the Shift moved', () => {
      test.beforeAll(async () => {
        shift = await changeShift(owner, {
          venueId,
          shift,
          changes: { startsAt: `${WEEK}T09:00:00.000Z`, endsAt: `${WEEK}T14:00:00.000Z` },
        });
        const departmentPath = await firstDepartmentPath(owner, venueId);
        expect((await owner.api.post(`${departmentPath}/rotas/${WEEK}/send-updates`)).ok()).toBe(true);
        await getSignal(page.context());
      });

      test('updates by itself', async () => {
        await expect(shiftCard(page)).toContainText('10:00–15:00');
        await expect(notice(page, NO_INTERNET)).toHaveCount(0);
      });
    });
  });

  test.describe.serial('when the phone says it has a signal but nothing answers', () => {
    let page: Page;

    test.beforeAll(async ({ browser }) => {
      page = await openSamsApp(browser);
      webHost.network = 'hangs';
      await page.reload();
    });

    test.afterAll(() => {
      webHost.network = 'works';
    });

    test('shows the stored Shifts and says there is no internet', async () => {
      await expect(shiftCard(page)).toContainText('10:00–15:00');
      await expect(notice(page, NO_INTERNET)).toBeVisible({ timeout: 10_000 });
    });

    test.describe.serial('and Seen all is tapped', () => {
      test.beforeAll(async () => {
        webHost.network = 'gone';
        await page.getByRole('button', { name: 'Seen all' }).click();
      });

      test('says it may not have been saved', async () => {
        await expect(page.getByText("Couldn't reach Rota Ready, so that may not have been saved.")).toBeVisible();
      });
    });
  });

  test.describe.serial('when only Rota Ready is slow to answer', () => {
    let page: Page;

    test.beforeAll(async ({ browser }) => {
      page = await openSamsApp(browser);
      webHost.network = 'rotaReadyHangs';
      await page.reload();
    });

    test.afterAll(() => {
      webHost.network = 'works';
    });

    test("shows when the Shifts were updated, without saying there's no internet", async ({
      browserName,
    }, testInfo) => {
      await expect(notice(page, LAST_UPDATED)).toBeVisible({ timeout: 10_000 });
      await screenshotStep(page, { browserName, testInfo, name: 'slow' });
    });
  });

  test.describe.serial('when Rota Ready answers with an error, two days after the Shifts loaded', () => {
    let page: Page;
    let loadedAt: number;

    test.beforeAll(async ({ browser }) => {
      page = await openSamsApp(browser);
      webHost.network = 'rotaReadyFails';
      loadedAt = await page.evaluate(ageStoredShifts, { key: `rota-ready:staff-shifts:${samsId}`, by: TWO_DAYS });
      await page.reload();
    });

    test.afterAll(() => {
      webHost.network = 'works';
    });

    test('keeps the stored Shifts, with the day they loaded', async () => {
      await expect(notice(page, LAST_UPDATED_EARLIER)).toBeVisible({ timeout: 10_000 });
      await expect(shiftCard(page)).toContainText('10:00–15:00');
    });

    test.describe.serial('and Seen all is tapped', () => {
      test.beforeAll(async () => {
        await page.getByRole('button', { name: 'Seen all' }).click();
        await expect(page.getByRole('button', { name: 'Seen all' })).toHaveAttribute('aria-disabled', 'false');
      });

      test('still says when the Shifts loaded, not now', async () => {
        await expect(notice(page, LAST_UPDATED_EARLIER)).toBeVisible();
        expect(await page.evaluate(storedLoadedAt, `rota-ready:staff-shifts:${samsId}`)).toBe(loadedAt);
      });
    });
  });

  test.describe.serial('when the Staff Link was replaced while the phone had no signal', () => {
    let page: Page;

    test.beforeAll(async ({ browser }) => {
      page = await openSamsApp(browser);
      await loseSignal(page.context());
      await page.reload();
      await expect(shiftCard(page)).toBeVisible();
      const staffMember = `/api/venues/${venueId}/staff-members/${samsId}`;
      expect((await owner.api.post(`${staffMember}/staff-link/regenerate`)).ok()).toBe(true);
      await getSignal(page.context());
    });

    test('says the link is not valid once the phone has a signal', async () => {
      await expect(page.getByRole('heading', { name: "This link isn't valid" })).toBeVisible();
    });

    test('has wiped the stored Shifts', async () => {
      const { localStorage } = await storedOnThePhone(page);
      expect(localStorage.map(([key]) => key)).not.toContain(`rota-ready:staff-shifts:${samsId}`);
    });

    test.describe.serial('and it is opened with no signal again', () => {
      test.beforeAll(async () => {
        webHost.network = 'gone';
        await page.reload();
      });

      test.afterAll(async () => {
        webHost.network = 'works';
        samsLink = await staffLinkOf(owner, { venueId, staffMemberId: samsId });
      });

      test('says plainly that no Shifts have loaded', async ({ browserName }, testInfo) => {
        await expect(page.getByRole('heading', { name: 'No internet' })).toBeVisible();
        await expect(page.getByText("Your Shifts haven't loaded on this phone yet.", { exact: false })).toBeVisible();
        await screenshotStep(page, { browserName, testInfo, name: 'never-loaded' });
      });
    });
  });

  test.describe.serial('when Privacy is opened and left again on a Staff Link with no signal', () => {
    let page: Page;

    test.beforeAll(async ({ browser }) => {
      page = await openPhone(browser);
      await page.goto(new URL(samsLink).pathname);
      await expect.poll(() => workersReady(page)).toBe(2);
      await loseSignal(page.context());
      await page.reload();
      await expect(shiftCard(page)).toBeVisible();
      await page.getByRole('link', { name: 'Privacy' }).click();
      await expect(page).toHaveURL(/\/privacy$/);
      await page.goBack();
    });

    test.afterAll(async () => {
      await getSignal(page.context());
    });

    test('still shows the stored Shifts', async () => {
      await expect(shiftCard(page)).toContainText('10:00–15:00');
      await expect(notice(page, NO_INTERNET)).toBeVisible();
    });
  });

  test.describe.serial('when a release arrives and its files do not', () => {
    let page: Page;

    test.beforeAll(async ({ browser }) => {
      page = await openSamsApp(browser);
      webHost.release = 'weak';
      webHost.network = 'newFilesHang';
      await page.reload();
    });

    test.afterAll(() => {
      webHost.network = 'works';
      webHost.release = 'first';
    });

    test('opens the release already on the phone', async () => {
      await expect(shiftCard(page)).toBeVisible();
      expect(await release(page)).toBe('first');
    });

    test.describe.serial('and the signal gets better', () => {
      test.beforeAll(async () => {
        webHost.network = 'works';
        server.closeAllConnections();
        await page.reload();
      });

      test('opens the new release', async () => {
        await expect(shiftCard(page)).toBeVisible();
        expect(await release(page)).toBe('weak');
      });

      test('does not let the new worker take over under the open page', async () => {
        await expect.poll(() => isReleaseWaiting(page)).toBe(true);
        await page.evaluate(
          (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
          TAKEOVER_WOULD_HAVE_HAPPENED_WITHIN_MS,
        );
        expect(await isReleaseWaiting(page)).toBe(true);
      });
    });
  });

  test.describe.serial('when the worker of a new release will not install', () => {
    let page: Page;

    test.beforeAll(async ({ browser }) => {
      page = await openSamsApp(browser);
      webHost.release = 'broken';
      await page.reload();
    });

    test.afterAll(() => {
      webHost.release = 'first';
    });

    test('still opens the new release with a good signal', async () => {
      await expect(shiftCard(page)).toBeVisible();
      expect(await release(page)).toBe('broken');
      await expect.poll(() => releasesKept(page)).toEqual(expect.arrayContaining(['first', 'first']));
    });
  });

  test.describe.serial('when a new release arrives while the app is open', () => {
    let page: Page;

    test.beforeAll(async ({ browser }) => {
      page = await openSamsApp(browser);
      webHost.release = 'second';
      await page.reload();
      await expect.poll(() => isReleaseWaiting(page)).toBe(true);
    });

    test.afterAll(() => {
      webHost.release = 'first';
    });

    test('putting the app away on Privacy with no signal neither reloads it nor starts the new worker', async () => {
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

    test('reopening with no signal before it is closed shows the release the worker holds', async () => {
      await page.goto(`/my-shifts/${samsId}`);
      await expect(shiftCard(page)).toBeVisible();
      expect(await release(page)).toBe('first');
    });

    test('closing it and opening it again with no signal shows the new release', async () => {
      const context = page.context();
      await page.close();
      page = await openPageIn(context);
      await page.goto(`/my-shifts/${samsId}`);
      await expect(shiftCard(page)).toBeVisible();
      expect(await release(page)).toBe('second');
      await expect.poll(() => releaseKeptFor(page, '/my-shifts/')).toEqual(['second']);
      await getSignal(context);
    });
  });

  test.describe.serial('when a rollback to the running release fails to install', () => {
    let page: Page;

    test.beforeAll(async ({ browser }) => {
      page = await openSamsApp(browser);
      webHost.release = 'second';
      await page.reload();
      await expect.poll(() => isReleaseWaiting(page)).toBe(true);
    });

    test.afterAll(async () => {
      await getSignal(page.context());
    });

    test('a file fails while the rolled back release installs', async () => {
      webHost.release = 'first';
      webHost.failedFontRequests = 0;
      webHost.network = 'fontsFail';
      await page.reload();
      await expect.poll(() => webHost.failedFontRequests).toBeGreaterThan(0);
      await expect.poll(() => isInstalling(page)).toBe(false);
    });

    test('the app still opens with no signal', async () => {
      await loseSignal(page.context());
      await page.reload();
      await expect(shiftCard(page)).toBeVisible();
    });
  });

  test.describe.serial('when a waiting release takes over while a later one is still installing', () => {
    let page: Page;

    test.beforeAll(async ({ browser }) => {
      page = await openSamsApp(browser);
      webHost.release = 'second';
      await page.reload();
      await expect.poll(() => isReleaseWaiting(page)).toBe(true);
      webHost.heldFonts = [];
      webHost.network = 'fontsHeld';
      webHost.release = 'third';
      await page.reload();
      await expect.poll(() => webHost.heldFonts.length).toBeGreaterThan(0);
    });

    test.afterAll(async () => {
      webHost.release = 'first';
      await getSignal(page.context());
    });

    test('closing the app and opening it lets the waiting release take over', async () => {
      const context = page.context();
      await page.close();
      page = await openPageIn(context);
      await page.goto(`/my-shifts/${samsId}`);
      await expect(shiftCard(page)).toBeVisible();
      await expect.poll(() => isReleaseWaiting(page)).toBe(false);
    });

    test('the later release finishes installing', async () => {
      webHost.network = 'works';
      for (const send of webHost.heldFonts.splice(0)) {
        send();
      }
      await expect.poll(() => isReleaseWaiting(page)).toBe(true);
    });

    test('closing it again and opening it with no signal shows the later release', async () => {
      const context = page.context();
      await page.close();
      await loseSignal(context);
      page = await openPageIn(context);
      await page.goto(`/my-shifts/${samsId}`);
      await expect(shiftCard(page)).toBeVisible();
      expect(await release(page)).toBe('third');
    });
  });

  test.describe.serial("when the phone's storage for the app fails", () => {
    let page: Page;

    test.beforeAll(async ({ browser }) => {
      page = await openSamsApp(browser);
    });

    test('opening the store failing still opens the app from the network', async () => {
      for (const worker of page.context().serviceWorkers()) {
        await worker.evaluate(() => {
          caches.open = () => Promise.reject(new Error('Storage is broken'));
        });
      }
      await page.reload();
      await expect(shiftCard(page)).toBeVisible();
    });

    test('reading the store failing still opens the app from the network', async () => {
      for (const worker of page.context().serviceWorkers()) {
        await worker.evaluate(() => {
          Reflect.deleteProperty(caches, 'open');
          Cache.prototype.match = () => Promise.reject(new Error('Storage is broken'));
        });
      }
      await page.reload();
      await expect(shiftCard(page)).toBeVisible();
    });
  });

  test.describe.serial('when the worker is removed by a release', () => {
    let page: Page;

    test.beforeAll(async ({ browser }) => {
      page = await openSamsApp(browser);
      webHost.release = 'removal';
      await page.reload();
    });

    test.afterAll(() => {
      webHost.release = 'first';
    });

    test('leaves no worker and no stored files, and still shows the Shifts', async () => {
      await expect.poll(() => workersReady(page)).toBe(0);
      await expect.poll(() => cacheNames(page)).toEqual([]);
      await expect(shiftCard(page)).toBeVisible();
    });
  });

  test.describe.serial('when an app left open is looked at two days later and nothing answers', () => {
    let page: Page;

    test.beforeAll(async ({ browser }) => {
      page = await openAlexsApp(browser);
      await page.clock.install();
      await page.reload();
      await expect(shiftCard(page)).toBeVisible();
      webHost.network = 'hangs';
      await setVisibility(page, 'hidden');
      await page.clock.fastForward('48:00:00');
      await setVisibility(page, 'visible');
    });

    test.afterAll(() => {
      webHost.network = 'works';
    });

    test('says which day the Shifts loaded, and that there is no internet', async () => {
      await expect(notice(page, /^No internet\. Last updated (?!today)/)).toBeVisible({ timeout: 15_000 });
    });

    test.describe.serial('and the signal comes back', () => {
      test.beforeAll(() => {
        webHost.network = 'works';
      });

      test('brings them up to date by itself', async () => {
        await expect(page.getByRole('status').filter({ hasText: 'Last updated' })).toHaveCount(0, { timeout: 15_000 });
      });
    });
  });

  test.describe.serial('when the phone is still in the hand the morning after it lost signal', () => {
    let page: Page;

    test.beforeAll(async ({ browser }) => {
      page = await openAlexsApp(browser);
      await page.clock.install();
      await page.reload();
      await expect(shiftCard(page)).toBeVisible();
      await loseSignal(page.context());
      await expect(notice(page, NO_INTERNET)).toBeVisible();
      await page.clock.fastForward('24:00:00');
    });

    test.afterAll(async () => {
      await getSignal(page.context());
    });

    test('no longer calls the day they loaded today', async () => {
      await expect(notice(page, /^No internet\. Last updated (?!today)/)).toBeVisible();
    });
  });

  test.describe.serial('when the signal comes back but Rota Ready answers with an error', () => {
    let page: Page;

    test.beforeAll(async ({ browser }) => {
      page = await openAlexsApp(browser);
      await loseSignal(page.context());
      await expect(notice(page, NO_INTERNET)).toBeVisible();
    });

    test.afterAll(() => {
      webHost.network = 'works';
    });

    test('getting the signal back keeps saying when the Shifts loaded, with Try again', async () => {
      webHost.network = 'rotaReadyFails';
      await page.context().setOffline(false);
      await expect(page.getByRole('status').getByRole('button', { name: 'Try again' })).toBeVisible();
      await expect(notice(page, LAST_UPDATED)).toBeVisible();
    });
  });

  test.describe.serial('when the Shifts are slow again after the web app could not be reached', () => {
    let page: Page;

    test.beforeAll(async ({ browser }) => {
      page = await openAlexsApp(browser);
      webHost.network = 'hangs';
      await page.reload();
      await expect(notice(page, NO_INTERNET)).toBeVisible({ timeout: 15_000 });
      webHost.network = 'iconFails';
      await lookAgain(page);
      await expect(page.getByRole('status').filter({ hasText: 'Last updated' })).toHaveCount(0, { timeout: 15_000 });
    });

    test.afterAll(() => {
      webHost.network = 'works';
    });

    test("looking again says when they were updated, without first saying there's no internet", async () => {
      webHost.network = 'hangs';
      await lookAgain(page);
      await expect(page.getByRole('status').filter({ hasText: 'Last updated' })).toHaveText(/^Last updated/);
    });
  });

  test.describe.serial('when Rota Ready answers with an error and then recovers', () => {
    let page: Page;

    test.beforeAll(async ({ browser }) => {
      page = await openAlexsApp(browser);
      webHost.network = 'rotaReadyFails';
      await page.reload();
      await expect(notice(page, LAST_UPDATED)).toBeVisible({ timeout: 10_000 });
      webHost.network = 'works';
      await page.getByRole('status').getByRole('button', { name: 'Try again' }).click();
    });

    test.afterAll(() => {
      webHost.network = 'works';
    });

    test('is brought up to date by Try again, with the focus on the greeting', async () => {
      await expect(page.getByRole('status').filter({ hasText: 'Last updated' })).toHaveCount(0);
      await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
    });
  });

  test.describe.serial('when the Shifts cannot be read back after Seen all', () => {
    let page: Page;

    test.beforeAll(async ({ browser }) => {
      page = await openAlexsApp(browser);
      webHost.network = 'readsHang';
      await page.reload();
      await expect(notice(page, LAST_UPDATED)).toBeVisible({ timeout: 10_000 });
      await page.getByRole('button', { name: 'Seen all' }).click();
      await expect(page.getByText(/Reload the page to see/)).toBeVisible({ timeout: 20_000 });
    });

    test.afterAll(() => {
      webHost.network = 'works';
    });

    test('still says when they were last updated', async () => {
      await expect(notice(page, LAST_UPDATED)).toBeVisible();
    });

    test.describe.serial('and another answer is given', () => {
      test.beforeAll(async () => {
        await page.getByRole('button', { name: /^Ask for cover for your Shift/ }).click();
        await page.getByRole('dialog').getByRole('button', { name: 'Ask for cover' }).click();
        await expect(page.getByRole('button', { name: /^I can work it/ })).toBeVisible();
      });

      test('clears what Seen all said', async () => {
        await expect(page.getByText(/Reload the page to see/)).toHaveCount(0);
      });
    });
  });

  test.describe.serial('when a link is replaced while Seen all is still being sent', () => {
    let page: Page;

    test.beforeAll(async ({ browser }) => {
      const staffMember = `/api/venues/${venueId}/staff-members/${joId}`;
      page = await openApp(browser, { link: joLink, staffMemberId: joId });
      webHost.isHoldingAnswers = true;
      await page.getByRole('button', { name: 'Seen all' }).click();
      await expect.poll(() => webHost.heldAnswers.length).toBe(1);
      expect((await owner.api.post(`${staffMember}/staff-link/regenerate`)).ok()).toBe(true);
      await lookAgain(page);
      await expect(page.getByRole('heading', { name: "This link isn't valid" })).toBeVisible();
      const failed = page.waitForResponse((response) => response.url().endsWith('/confirm-shifts'));
      webHost.isHoldingAnswers = false;
      for (const send of webHost.heldAnswers.splice(0)) {
        send();
      }
      await (await failed).finished();
      await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 500)));
    });

    test.afterAll(async () => {
      joLink = await staffLinkOf(owner, { venueId, staffMemberId: joId });
    });

    test('leaves none of its Shifts on the phone', async () => {
      const { localStorage } = await storedOnThePhone(page);
      expect(localStorage.map(([key]) => key)).not.toContain(`rota-ready:staff-shifts:${joId}`);
    });
  });

  test.describe.serial("when an Owner opens the Rota on a phone that has opened Sam's Staff Link", () => {
    let page: Page;

    test.beforeAll(async ({ browser }) => {
      page = await openSamsApp(browser);
      await logIn(page, owner, 'The Red Lion');
      await page.goto(`/venues/${venueId}/rota/${WEEK}`);
      await expect(page.getByText('Priya Shah').first()).toBeVisible();
    });

    test('serves the Rota from the network, under no worker', async () => {
      expect(await page.evaluate(() => navigator.serviceWorker.controller)).toBeNull();
    });

    test('stores nothing of the Rota', async () => {
      const { cached, databases, localStorage } = await storedOnThePhone(page);
      expect(cached.filter((pathname) => pathname.startsWith('/api') || pathname.startsWith('/venues'))).toEqual([]);
      expect(databases).toEqual([]);
      expect(localStorage.filter(([, value]) => value.includes('Priya'))).toEqual([]);
    });
  });

  test.describe.serial('when an Owner opens the Rota on their own phone', () => {
    let page: Page;

    test.beforeAll(async ({ browser }) => {
      page = await openPhone(browser);
      await logIn(page, owner, 'The Red Lion');
      await page.goto(`/venues/${venueId}/rota/${WEEK}`);
      await expect(page.getByText('Priya Shah').first()).toBeVisible();
    });

    test('has no worker, no Cache Storage, no IndexedDB and nothing of the Rota in localStorage', async () => {
      const { cached, databases, localStorage, registrations } = await storedOnThePhone(page);
      expect({ cached, databases, registrations }).toEqual({ cached: [], databases: [], registrations: [] });
      expect(localStorage.filter(([, value]) => /Priya|Sam Jones|startsAt/.test(value))).toEqual([]);
    });
  });
});
