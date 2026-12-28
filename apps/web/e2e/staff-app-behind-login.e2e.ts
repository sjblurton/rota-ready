import { createServer, request, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { openPageIn, phoneOptions } from './journey-page';
import { required } from './required';
import { addStaffMember, addRole, createVenue, signUpOwner, staffLinkOf } from './seed';

const LOGIN_COOKIE = { name: 'site_login', value: 'open' };
const INSTALL_FILES = '/api/staff-apps/';

test.use({ channel: 'chromium' });

type InstallRequest = { path: string; isLoggedIn: boolean };

async function listen(server: Server) {
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const address = server.address();
  return `http://localhost:${String(typeof address === 'object' && address?.port)}`;
}

function forward(target: string, incoming: IncomingMessage, outgoing: ServerResponse) {
  const url = new URL(incoming.url ?? '/', target);
  const forwarded = request(url, { method: incoming.method, headers: { ...incoming.headers, host: url.host } });
  forwarded.on('response', (response) => {
    outgoing.writeHead(response.statusCode ?? 502, response.headers);
    response.pipe(outgoing);
  });
  forwarded.on('error', () => outgoing.destroy());
  incoming.pipe(forwarded);
}

test.describe.serial('Installing when the site sits behind a login, as the phone link does', () => {
  let login: Server;
  let gate: Server;
  let context: BrowserContext;
  let page: Page;
  const installRequests: InstallRequest[] = [];

  test.beforeAll(async ({ browser, baseURL }) => {
    const target = required(baseURL, 'Set use.baseURL in playwright.config.ts');
    login = createServer((_incoming, outgoing) => {
      outgoing.writeHead(200, { 'content-type': 'text/html' }).end('<h1>Log in first</h1>');
    });
    const loginUrl = await listen(login);
    gate = createServer((incoming, outgoing) => {
      const path = incoming.url ?? '/';
      const isLoggedIn = (incoming.headers.cookie ?? '').includes(`${LOGIN_COOKIE.name}=${LOGIN_COOKIE.value}`);
      if (path.startsWith(INSTALL_FILES)) {
        installRequests.push({ path, isLoggedIn });
        if (!isLoggedIn) {
          outgoing.writeHead(302, { location: loginUrl }).end();
          return;
        }
      }
      forward(target, incoming, outgoing);
    });
    const gatedUrl = await listen(gate);

    const owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: 'The Red Lion', timeZone: 'Europe/London' });
    const role = await addRole(owner, { venueId: venue.id, name: 'Floor' });
    const sam = await addStaffMember(owner, venue.id, { name: 'Sam Jones', roleId: role.id });
    const staffLink = new URL(await staffLinkOf(owner, { venueId: venue.id, staffMemberId: sam.id }));
    await owner.api.dispose();

    context = await browser.newContext(phoneOptions(browser));
    await context.addCookies([{ ...LOGIN_COOKIE, url: gatedUrl }]);
    page = await openPageIn(context);
    await page.goto(`${gatedUrl}${staffLink.pathname}`);
    await expect(page.getByRole('heading', { name: 'Hi Sam' })).toBeVisible();
  });

  test.afterAll(async () => {
    await context.close();
    for (const server of [gate, login]) {
      server.closeAllConnections();
      server.close();
    }
  });

  test('loads the manifest and the icon with the login, so Chrome can still install it', async () => {
    const cdp = await context.newCDPSession(page);
    await expect.poll(async () => (await cdp.send('Page.getAppManifest')).url).toContain(INSTALL_FILES);
    const { errors, data } = await cdp.send('Page.getAppManifest');
    expect(errors).toEqual([]);
    expect(data).toContain('"name":"Red Lion"');
    const { installabilityErrors } = await cdp.send('Page.getInstallabilityErrors');
    expect(installabilityErrors.filter(({ errorId }) => errorId !== 'in-incognito')).toEqual([]);
    await expect.poll(() => installRequests.filter(({ path }) => path.endsWith('/icon')).length).toBeGreaterThan(0);
    expect(installRequests.filter(({ isLoggedIn }) => !isLoggedIn)).toEqual([]);
  });
});
