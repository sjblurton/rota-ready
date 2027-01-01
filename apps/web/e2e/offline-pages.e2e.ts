import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { openPageIn, screenshotStep } from './journey-page';
import { startGif } from './record-gif';
import { addRole, addStaffMember, createVenue, logIn, signUpOwner, type Owner } from './seed';

const venueName = 'The Swan';
const offlinePageLine = "This page can't load while you're offline.";
const offlineBannerLine = "You're offline. Rota Ready will reconnect when your connection is back.";
const phone = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } as const;
const computer = { viewport: { width: 1280, height: 800 } } as const;

let owner: Owner;
let context: BrowserContext;
let page: Page;
let gif: Awaited<ReturnType<typeof startGif>>;

test.beforeAll(async ({ baseURL }) => {
  owner = await signUpOwner(baseURL);
  const venue = await createVenue(owner, { name: venueName, timeZone: 'Europe/London' });
  const chef = await addRole(owner, { venueId: venue.id, name: 'Chef' });
  await addStaffMember(owner, venue.id, { name: 'Sam Jones', roleId: chef.id });
});

test.afterEach(async ({ browserName }, testInfo) => {
  await screenshotStep(page, { browserName, testInfo });
});

for (const { device, options, tab, opened } of [
  { device: 'phone', options: phone, tab: 'Settings', opened: 'list' },
  { device: 'computer', options: computer, tab: 'Staff', opened: 'table' },
] as const) {
  test.describe.serial(`when a ${device} goes offline before ${tab} has loaded`, () => {
    test.beforeAll(async ({ browser }) => {
      context = await browser.newContext(options);
      await context.addInitScript(ignoreTheConnectionComingBack);
      page = await openPageIn(context);
      await logIn(page, owner, venueName);
      await page.getByRole('tab', { name: 'Rota' }).click();
      await expect(page).toHaveURL(/\/rota\//);
      await page.reload();
      await expect(page.getByRole('table', { name: 'Rota' })).toBeVisible();
      await context.setOffline(true);
      await expect(page.getByRole('alert').filter({ hasText: offlineBannerLine })).toBeVisible();
      gif = await startGif(page.locator('#root'), { name: `offline-${device}` });
    });

    test.afterAll(async () => {
      await gif.stop();
      await context.close();
    });

    test(`${tab} says it can't load`, async () => {
      await gif.press(page.getByRole('tab', { name: tab }));

      await expect(page.getByText(offlinePageLine)).toBeVisible();
    });

    test('the header stays with the message', async () => {
      await expect(page.getByRole('heading', { level: 1, name: venueName })).toBeVisible();
    });

    test('the tabs stay with the message', async () => {
      await expect(page.getByRole('tab', { name: 'Rota' })).toBeVisible();
    });

    test(`Try again opens ${tab} once the connection is back`, async () => {
      await context.setOffline(false);

      await gif.press(page.getByRole('button', { name: 'Try again' }));

      await expect(page.getByRole(opened, { name: tab })).toBeVisible();
    });
  });
}

function ignoreTheConnectionComingBack() {
  addEventListener('online', (event) => event.stopImmediatePropagation(), { capture: true });
}
