import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test';
import { openPageIn, phoneOptions, screenshotCloseUp, screenshotStep } from './journey-page';
import { addShift, addStaffMember, addRole, createVenue, publishWeek, signUpOwner, staffLinkOf } from './seed';

const WEEK = '2030-06-03';
const IPHONE_USER_AGENT =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';

function installButton(page: Page) {
  return page.getByRole('button', { name: 'Install my Shifts' });
}

function manifestLink(page: Page) {
  return page.locator('link[rel="manifest"]');
}

function tokenOf(staffLink: string) {
  return new URL(staffLink).pathname.replace('/s/', '');
}

async function staffLinkAt(baseURL: string | undefined, venueName: string) {
  const owner = await signUpOwner(baseURL);
  const venue = await createVenue(owner, { name: venueName, timeZone: 'Europe/London' });
  const role = await addRole(owner, { venueId: venue.id, name: 'Floor' });
  const sam = await addStaffMember(owner, venue.id, { name: 'Sam Jones', roleId: role.id });
  await addShift(owner, venue, { staffMemberId: sam.id, date: WEEK, startTime: '18:00', endTime: '23:00' });
  await publishWeek(owner, { venueId: venue.id, weekStart: WEEK });
  const staffLink = await staffLinkOf(owner, { venueId: venue.id, staffMemberId: sam.id });
  await owner.api.dispose();
  return staffLink;
}

const ANDROID_USER_AGENT =
  'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36';

function guideOn(page: Page) {
  return page.getByRole('dialog', { name: 'Install my Shifts' });
}

function installCard(page: Page) {
  return page.getByRole('region', { name: 'Your Shifts, one tap away' });
}

function finishInstall(page: Page) {
  return page.evaluate(() => {
    dispatchEvent(new Event('appinstalled'));
  });
}

function offerInstall(page: Page) {
  return page.evaluate(() => {
    const event = new Event('beforeinstallprompt', { cancelable: true });
    Object.assign(event, {
      prompt: () => {
        document.body.dataset.installPrompted = 'yes';
        return Promise.resolve();
      },
    });
    dispatchEvent(event);
  });
}

test.describe.serial('A Staff Member installs their Shifts from their Staff Link', () => {
  let redLion: string;
  let oldMill: string;
  const contexts: BrowserContext[] = [];

  async function openPhone(browser: Browser, userAgent?: string) {
    const context = await browser.newContext({ ...phoneOptions(browser), ...(userAgent && { userAgent }) });
    contexts.push(context);
    return openPageIn(context);
  }

  test.beforeAll(async ({ baseURL }) => {
    redLion = await staffLinkAt(baseURL, 'The Red Lion');
    oldMill = await staffLinkAt(baseURL, 'The Old Mill');
  });

  test.afterAll(async () => {
    await Promise.all(contexts.map((context) => context.close()));
  });

  test.describe.serial('on an iPhone', () => {
    let page: Page;

    test.beforeAll(async ({ browser }) => {
      page = await openPhone(browser, IPHONE_USER_AGENT);
      await page.goto(redLion);
    });

    test('offers Install my Shifts in a card above the Shifts', async ({ browserName }, testInfo) => {
      const card = page.getByRole('region', { name: 'Your Shifts, one tap away' });
      await expect(card).toContainText('as The Red Lion.');
      const cardBox = await card.boundingBox();
      const shiftsBox = await page.getByRole('heading', { name: 'Your upcoming Shifts' }).boundingBox();
      expect((cardBox?.y ?? 0) + (cardBox?.height ?? 0)).toBeLessThanOrEqual(shiftsBox?.y ?? 0);
      await screenshotStep(page, { browserName, testInfo, name: 'card', viewportOnly: true });
      await screenshotCloseUp(card, { name: 'card', browserName, testInfo });
    });

    test('gives the Home Screen the Venue name and icon, with no manifest to hold the Staff Link', async () => {
      await expect(page.locator('meta[name="apple-mobile-web-app-title"]')).toHaveAttribute('content', 'The Red Lion');
      await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveAttribute('href', /^data:image\/png/);
      await expect(manifestLink(page)).toHaveCount(0);
    });

    test('shows how to add it: Share, then Add to Home Screen', async ({ browserName }, testInfo) => {
      await installButton(page).click();
      const guide = page.getByRole('dialog', { name: 'Install my Shifts' });
      await expect(guide.getByRole('listitem')).toContainText(['Tap Share', 'Add to Home Screen']);
      await screenshotStep(page, { browserName, testInfo, name: 'guide' });
      await guide.getByRole('button', { name: 'Back' }).click();
      await expect(guide).toHaveCount(0);
    });

    test('shrinks to a link at the bottom after Not now, and stays that way', async ({ browserName }, testInfo) => {
      await page.getByRole('button', { name: 'Not now' }).click();
      await expect(page.getByRole('region', { name: 'Your Shifts, one tap away' })).toHaveCount(0);
      await page.reload();
      await expect(installButton(page)).toBeVisible();
      await expect(page.getByRole('button', { name: 'Not now' })).toHaveCount(0);
      await screenshotStep(page, { browserName, testInfo, name: 'link' });
      await installButton(page).click();
      await expect(page.getByRole('dialog', { name: 'Install my Shifts' })).toBeVisible();
    });
  });

  test('offers nothing on a computer until the browser can install it', async ({ browser }) => {
    const computer = await openPhone(browser);
    await computer.goto(redLion);
    await expect(computer.getByRole('heading', { name: 'Hi Sam' })).toBeVisible();
    await expect(installButton(computer)).toHaveCount(0);
  });

  test.describe.serial('on an Android phone', () => {
    let page: Page;
    const requested: string[] = [];

    async function manifestOf(shown: Page) {
      const href = (await manifestLink(shown).getAttribute('href')) ?? '';
      const response = await shown.request.get(href);
      return (await response.json()) as { name: string; start_url: string; icons: { src: string }[] };
    }

    test.beforeAll(async ({ browser }) => {
      page = await openPhone(browser, ANDROID_USER_AGENT);
      page.on('request', (request) => {
        requested.push(request.url());
      });
      await page.goto(redLion);
    });

    test('offers the card before the browser offers an install', async ({ browserName }, testInfo) => {
      await expect(installCard(page)).toBeVisible();
      await expect(manifestLink(page)).toHaveAttribute('href', /\/api\/staff-apps\/.+\/manifest$/);
      await screenshotStep(page, { browserName, testInfo, name: 'android-card', viewportOnly: true });
    });

    test("shows how to add it from the browser's menu", async ({ browserName }, testInfo) => {
      await installButton(page).click();
      await expect(guideOn(page).getByRole('listitem')).toContainText(["browser's menu", 'Add to Home screen']);
      await screenshotStep(page, { browserName, testInfo, name: 'android-guide' });
    });

    test('keeps the guide open when the browser offers an install meanwhile', async () => {
      await offerInstall(page);
      await expect(guideOn(page)).toBeVisible();
      await guideOn(page).getByRole('button', { name: 'Back' }).click();
      await expect(guideOn(page)).toHaveCount(0);
    });

    test('gives the browser a manifest it can install, which never holds the Staff Link', async () => {
      const cdp = await page.context().newCDPSession(page);
      await expect.poll(async () => (await cdp.send('Page.getAppManifest')).url).toContain('/api/staff-apps/');
      const { errors } = await cdp.send('Page.getAppManifest');
      const { installabilityErrors } = await cdp.send('Page.getInstallabilityErrors');
      expect(errors).toEqual([]);
      expect(installabilityErrors.filter(({ errorId }) => errorId !== 'in-incognito')).toEqual([]);
      const manifest = await manifestOf(page);
      expect(JSON.stringify(manifest)).not.toContain(tokenOf(redLion));
      const icon = await page.request.get(manifest.icons[0]?.src ?? '');
      expect(icon.headers()['content-type']).toContain('image/svg+xml');
      const installFiles = requested.filter((url) => url.includes('/api/staff-apps/'));
      expect(installFiles.length).toBeGreaterThan(0);
      expect(installFiles.filter((url) => url.includes(tokenOf(redLion)))).toEqual([]);
    });

    test('asks the browser to install it when Install my Shifts is tapped', async () => {
      await offerInstall(page);
      await installButton(page).click();
      await expect(page.locator('body')).toHaveAttribute('data-install-prompted', 'yes');
      await expect(guideOn(page)).toHaveCount(0);
    });

    test("keeps the card, now with the guide, when the browser's question is closed", async () => {
      await expect(installCard(page)).toBeVisible();
      await installButton(page).click();
      await expect(guideOn(page)).toBeVisible();
      await guideOn(page).getByRole('button', { name: 'Back' }).click();
    });

    test('stops offering once installed, also after a reload', async () => {
      await finishInstall(page);
      await expect(installButton(page)).toHaveCount(0);
      await page.reload();
      await expect(page.getByRole('heading', { name: 'Hi Sam' })).toBeVisible();
      await expect(installButton(page)).toHaveCount(0);
    });

    test('offers it again when the browser does, as after the app is removed', async () => {
      await offerInstall(page);
      await expect(installCard(page)).toBeVisible();
    });

    test('opens the installed app on those Shifts, with no login', async ({ browserName }, testInfo) => {
      const { start_url } = await manifestOf(page);
      await page.goto(start_url);
      await expect(page).toHaveURL(new RegExp(`${start_url}$`));
      await expect(page.getByText('This is your Staff Link for The Red Lion.', { exact: false })).toBeVisible();
      await expect(page.getByRole('listitem').filter({ hasText: '18:00' })).toBeVisible();
      await screenshotStep(page, { browserName, testInfo, name: 'installed' });
    });

    test('keeps a second Staff Link on the same phone as its own app', async () => {
      const first = (await manifestOf(page)).start_url;
      await page.goto(oldMill);
      await expect(page.getByText('This is your Staff Link for The Old Mill.', { exact: false })).toBeVisible();
      const second = (await manifestOf(page)).start_url;
      expect(second).not.toBe(first);
      await page.goto(first);
      await expect(page.getByText('This is your Staff Link for The Red Lion.', { exact: false })).toBeVisible();
    });

    test('asks for the Staff Link again if the phone has forgotten it', async () => {
      await page.evaluate(() => localStorage.clear());
      await page.reload();
      await expect(page.getByRole('heading', { name: 'Open your Staff Link again' })).toBeVisible();
    });
  });
});
