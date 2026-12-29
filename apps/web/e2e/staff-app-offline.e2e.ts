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

type Network = 'works' | 'gone' | 'hangs' | 'rotaReadyHangs' | 'rotaReadyFails';

const webHost = { network: 'works' as Network, release: 'first', url: '' };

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
  const worker = readFileSync(path.join(DIST, 'sw.js'), 'utf8');
  return worker.replace(
    /const VERSION = "([^"]+)"/,
    (_, version: string) => `const VERSION = "${version}-${webHost.release}"`,
  );
}

function pageOfThisRelease() {
  const html = readFileSync(path.join(DIST, 'index.html'), 'utf8');
  return html.replace('<head>', () => `<head><meta name="release" content="${webHost.release}">`);
}

function sendFile(pathname: string, outgoing: ServerResponse) {
  const file = path.join(DIST, pathname);
  const isFile = existsSync(file) && statSync(file).isFile();
  const name = isFile ? pathname : '/index.html';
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
  if (isForRotaReady && webHost.network === 'rotaReadyFails') {
    outgoing.writeHead(500, { 'content-type': 'application/json' }).end('{"code":"internal"}');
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

function release(page: Page) {
  return page.evaluate(() => document.querySelector('meta[name="release"]')?.getAttribute('content'));
}

function shiftCard(page: Page) {
  return page.getByRole('listitem').first();
}

function notice(page: Page, message: RegExp) {
  return page.getByRole('status').filter({ hasText: message });
}

test.describe.serial("A Staff Member's app with a poor signal", () => {
  let server: ReturnType<typeof createServer>;
  let owner: Owner;
  let venueId: string;
  let samsId: string;
  let samsLink: string;
  let shift: Shift;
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

  async function openSamsApp(browser: Browser) {
    const page = await openPhone(browser);
    await page.goto(new URL(samsLink).pathname);
    await expect.poll(() => workersReady(page)).toBe(2);
    await page.goto(`/my-shifts/${samsId}`);
    await expect(shiftCard(page)).toBeVisible();
    return page;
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
    await publishWeek(owner, { venueId, weekStart: WEEK });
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

    test.describe.serial('when the phone says it has a signal but nothing answers', () => {
      test.beforeAll(async () => {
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
    });

    test.describe.serial('when only Rota Ready is slow to answer', () => {
      test.beforeAll(async () => {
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

    test.describe.serial('when Rota Ready answers with an error', () => {
      test.beforeAll(async () => {
        webHost.network = 'rotaReadyFails';
        await page.reload();
      });

      test.afterAll(() => {
        webHost.network = 'works';
      });

      test('keeps the stored Shifts', async () => {
        await expect(notice(page, LAST_UPDATED)).toBeVisible({ timeout: 10_000 });
        await expect(shiftCard(page)).toContainText('10:00–15:00');
        const { localStorage } = await storedOnThePhone(page);
        expect(localStorage.map(([key]) => key)).toContain(`rota-ready:staff-shifts:${samsId}`);
      });
    });

    test.describe.serial('when the Staff Link was replaced while the phone had no signal', () => {
      test.beforeAll(async () => {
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
          await loseSignal(page.context());
          await page.reload();
        });

        test.afterAll(async () => {
          await getSignal(page.context());
          samsLink = await staffLinkOf(owner, { venueId, staffMemberId: samsId });
        });

        test('says plainly that no Shifts have loaded', async ({ browserName }, testInfo) => {
          await expect(page.getByRole('heading', { name: 'No internet' })).toBeVisible();
          await expect(page.getByText("Your Shifts haven't loaded on this phone yet.", { exact: false })).toBeVisible();
          await screenshotStep(page, { browserName, testInfo, name: 'never-loaded' });
        });
      });
    });
  });

  test.describe.serial('when a new release arrives while Ask for cover is half typed', () => {
    let page: Page;
    let cachesBefore: string[];

    test.beforeAll(async ({ browser }) => {
      page = await openSamsApp(browser);
      cachesBefore = await cacheNames(page);
      await page.getByRole('button', { name: /^Ask for cover for your Shift/ }).click();
      await page.getByRole('dialog').getByLabel('Reason (optional)').fill('Family wed');
      webHost.release = 'second';
      await setVisibility(page, 'hidden');
      await setVisibility(page, 'visible');
      await expect
        .poll(async () => (await cacheNames(page)).filter((name) => name.endsWith('-second')))
        .toHaveLength(2);
      await setVisibility(page, 'hidden');
    });

    test('keeps what was typed, on the old page', async () => {
      await expect(page.getByRole('dialog').getByLabel('Reason (optional)')).toHaveValue('Family wed');
      expect(await release(page)).toBe('first');
    });

    test('replaces the stored files of the old release', async () => {
      await expect.poll(async () => (await cacheNames(page)).filter((name) => cachesBefore.includes(name))).toEqual([]);
    });

    test.describe.serial('and the app is put away after the dialog is closed', () => {
      test.beforeAll(async () => {
        await setVisibility(page, 'visible');
        await page.getByRole('dialog').getByRole('button', { name: 'Back' }).click();
        await expect(page.getByRole('dialog')).toHaveCount(0);
        const reloaded = page.waitForEvent('load');
        await setVisibility(page, 'hidden');
        await reloaded;
      });

      test('shows the new release when it is next looked at', async () => {
        await expect(shiftCard(page)).toBeVisible();
        expect(await release(page)).toBe('second');
      });
    });

    test.describe.serial('when another release arrives while the app is closed', () => {
      test.beforeAll(async () => {
        const context = page.context();
        await page.close();
        webHost.release = 'third';
        page = await openPageIn(context);
        await page.goto(`/my-shifts/${samsId}`);
        await expect.poll(() => releasesKept(page)).toEqual(['third', 'third']);
        await loseSignal(context);
        await page.reload();
      });

      test.afterAll(async () => {
        await getSignal(page.context());
      });

      test('opens on the new release, also with no signal', async () => {
        await expect(shiftCard(page)).toBeVisible();
        expect(await release(page)).toBe('third');
      });
    });

    test.describe.serial('when the worker is removed by a release', () => {
      test.beforeAll(async () => {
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
