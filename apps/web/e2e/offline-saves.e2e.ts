import { addDays, formatLocalDate } from '@rota-ready/shared';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { openPageIn, screenshotCloseUp, screenshotStep } from './journey-page';
import {
  addRole,
  addStaffMember,
  createVenue,
  logIn,
  putVenueOnPlan,
  signUpManager,
  signUpOwner,
  thisWeekShownTo,
  type Owner,
} from './seed';

const venueName = 'The Plough';
const offlineLine = "You're offline. Rota Ready will reconnect when your connection is back.";
const phone390 = { width: 390, height: 844 };

test.describe.serial('Saving with no signal, on a phone', () => {
  let context: BrowserContext;
  let page: Page;
  let owner: Owner;
  let manager: Owner;
  let venueId: string;
  let week: string;
  let isOnlineAndMaySend = true;

  function offlineBanner() {
    return page.getByRole('alert').filter({ hasText: offlineLine }).first();
  }

  function grid() {
    return page.getByRole('table', { name: 'Rota' });
  }

  async function goOffline() {
    await context.setOffline(true);
    await expect(offlineBanner()).toBeVisible();
  }

  async function comeBackOnline() {
    await context.setOffline(false);
    await expect(offlineBanner()).toHaveCount(0);
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    venueId = (await createVenue(owner, { name: venueName, timeZone: 'Europe/London' })).id;
    await putVenueOnPlan(venueId, 'pro');
    manager = await signUpManager({ baseURL, venueId });
    const chef = await addRole(owner, { venueId, name: 'Chef' });
    await addStaffMember(owner, venueId, { name: 'Sam Jones', roleId: chef.id, email: 'sam@example.com' });
    context = await browser.newContext({ viewport: phone390, hasTouch: true, isMobile: true });
    page = await openPageIn(context);
    page.on('request', (request) => {
      if (request.method() !== 'GET' && request.url().includes('/shifts') && !isOnlineAndMaySend) {
        throw new Error(`Sent ${request.method()} ${request.url()} by itself`);
      }
    });
    await logIn(page, owner, venueName);
    week = addDays(await thisWeekShownTo(page, venueId), 7);
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo });
  });

  test.afterAll(async () => {
    await context.close();
    await owner.api.dispose();
    await manager.api.dispose();
  });

  test("says a Shift wasn't saved, keeps the dialog, and saves it once the signal is back", async ({
    browserName,
  }, testInfo) => {
    await page.goto(`/venues/${venueId}/rota/${week}`);
    await expect(grid()).toBeVisible();
    const day = formatLocalDate(week);
    await grid()
      .getByRole('button', { name: `Add Shift for Sam Jones, ${day}` })
      .click();
    const dialog = page.getByRole('dialog', { name: 'Add a Shift' });
    await dialog.getByLabel('Start').selectOption('09:00');
    await dialog.getByLabel('End').selectOption('17:00');
    await goOffline();

    await dialog.getByRole('button', { name: 'Add Shift' }).click();

    await expect(dialog).toBeVisible();
    await expect(dialog.getByLabel('Start')).toHaveValue('09:00');
    await expect(dialog.getByLabel('End')).toHaveValue('17:00');
    await expect(grid().getByRole('button', { name: /^Edit Sam Jones's Shift/ })).toHaveCount(0);
    await screenshotCloseUp(offlineBanner(), { name: 'offline', browserName, testInfo });

    isOnlineAndMaySend = false;
    await comeBackOnline();
    await page.waitForTimeout(500);
    isOnlineAndMaySend = true;
    await page.reload();
    await expect(grid()).toBeVisible();
    await expect(grid().getByRole('button', { name: /^Edit Sam Jones's Shift/ })).toHaveCount(0);
    await grid()
      .getByRole('button', { name: `Add Shift for Sam Jones, ${day}` })
      .click();
    await dialog.getByLabel('Start').selectOption('09:00');
    await dialog.getByLabel('End').selectOption('17:00');

    await dialog.getByRole('button', { name: 'Add Shift' }).click();
    await expect(dialog).toHaveCount(0);
    await expect(
      grid().getByRole('button', { name: new RegExp(`^Edit Sam Jones's Shift on ${day}, 09:00–17:00`) }),
    ).toBeVisible();
    await page.reload();
    await expect(
      grid().getByRole('button', { name: new RegExp(`^Edit Sam Jones's Shift on ${day}, 09:00–17:00`) }),
    ).toBeVisible();
  });

  test("puts a Manager's access back while offline", async () => {
    await page.goto(`/venues/${venueId}`);
    const access = page.getByRole('group', { name: manager.email }).getByLabel('Access');
    await expect(access).toHaveValue('none');
    await goOffline();

    await access.selectOption('edit');

    await expect(access).toHaveValue('none');
    await comeBackOnline();
    await page.reload();
    await expect(page.getByRole('group', { name: manager.email }).getByLabel('Access')).toHaveValue('none');
  });

  test('keeps what was typed in a setting and in a Staff Member while offline', async () => {
    await page.goto(`/venues/${venueId}`);
    const closeDown = page.getByLabel('Close-down Time');
    await expect(closeDown).toBeVisible();
    await closeDown.fill('45');
    await goOffline();

    await page.getByRole('button', { name: 'Save Close-down Time' }).click();

    await expect(closeDown).toHaveValue('45');
    await comeBackOnline();

    await page.goto(`/venues/${venueId}/staff`);
    await page
      .getByRole('table', { name: 'Staff' })
      .getByRole('button', { name: "Sam Jones sam@example.com, edit Sam Jones's details", exact: true })
      .click();
    const row = page.getByRole('table', { name: 'Staff' }).locator('section');
    await row.getByLabel('Phone (optional)').fill('07700 900123');
    await goOffline();

    await row.getByRole('button', { name: 'Save details' }).click();

    await expect(row.getByLabel('Phone (optional)')).toHaveValue('07700 900123');
    await expect(row.getByRole('button', { name: 'Save details' })).toBeEnabled();
    await comeBackOnline();
  });
});
