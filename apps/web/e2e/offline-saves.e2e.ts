import { addDays, formatLocalDate } from '@rota-ready/shared';
import { expect, test, type BrowserContext, type Locator, type Page, type Request } from '@playwright/test';
import { openPageIn, screenshotCloseUp, screenshotStep } from './journey-page';
import {
  addRole,
  addShift,
  addStaffMember,
  createVenue,
  logIn,
  publishWeek,
  putVenueOnPlan,
  signUpManager,
  signUpOwner,
  staffLinkOf,
  thisWeekShownTo,
  type Owner,
} from './seed';

const venueName = 'The Plough';
const offlineLine = "You're offline. Rota Ready will reconnect when your connection is back.";
const notSavedMessage = "You're offline, so that wasn't saved.";
const phone390 = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } as const;

const zIndexOf = (locator: Locator) => locator.evaluate((element) => Number(getComputedStyle(element).zIndex));

test.describe.serial('Saving with no signal, on a phone', () => {
  let context: BrowserContext;
  let page: Page;
  let owner: Owner;
  let manager: Owner;
  let venueId: string;
  let week: string;
  let staffLink: string;
  const writesSent: Request[] = [];

  function offlineBanner() {
    return page.getByRole('alert').filter({ hasText: offlineLine }).first();
  }

  function notSavedToast(on: Page = page) {
    return on.locator('[data-sonner-toast]').filter({ hasText: notSavedMessage });
  }

  function grid() {
    return page.getByRole('table', { name: 'Rota' });
  }

  function managerAccess() {
    return page.getByRole('group', { name: manager.email }).getByLabel('Access');
  }

  async function goOffline() {
    await context.setOffline(true);
    await expect(offlineBanner()).toBeVisible();
  }

  async function comeBackOnline() {
    const reloaded = page.waitForResponse((response) => response.request().method() === 'GET' && response.ok());
    await context.setOffline(false);
    await reloaded;
    await expect(offlineBanner()).toHaveCount(0);
  }

  function expectNothingSentByItself() {
    expect(writesSent.map((request) => `${request.method()} ${request.url()}`)).toEqual([]);
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    venueId = (await createVenue(owner, { name: venueName, timeZone: 'Europe/London' })).id;
    await putVenueOnPlan(venueId, 'pro');
    manager = await signUpManager({ baseURL, venueId });
    const chef = await addRole(owner, { venueId, name: 'Chef' });
    const sam = await addStaffMember(owner, venueId, { name: 'Sam Jones', roleId: chef.id, email: 'sam@example.com' });
    context = await browser.newContext(phone390);
    page = await openPageIn(context);
    await logIn(page, owner, venueName);
    week = addDays(await thisWeekShownTo(page, venueId), 7);
    const publishedWeek = addDays(week, 7);
    await addShift(
      owner,
      { id: venueId, timeZone: 'Europe/London' },
      { staffMemberId: sam.id, date: publishedWeek, startTime: '18:00', endTime: '23:00' },
    );
    await publishWeek(owner, { venueId, weekStart: publishedWeek });
    staffLink = await staffLinkOf(owner, { venueId, staffMemberId: sam.id });
    page.on('request', (request) => {
      if (request.method() !== 'GET' && request.url().includes('/shifts')) {
        writesSent.push(request);
      }
    });
  });

  test.beforeEach(() => {
    writesSent.length = 0;
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo });
  });

  test.afterAll(async () => {
    await context.close();
    await owner.api.dispose();
    await manager.api.dispose();
  });

  test("says a Shift wasn't saved, above the open dialog, keeps it, and saves it once the signal is back", async ({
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
    writesSent.length = 0;

    await dialog.getByRole('button', { name: 'Add Shift' }).click();

    await expect(notSavedToast()).toBeVisible();
    expect(await zIndexOf(page.locator('[data-sonner-toaster]'))).toBeGreaterThan(await zIndexOf(dialog));
    await expect(notSavedToast()).toBeInViewport();
    await expect(dialog).toBeVisible();
    await expect(dialog.getByLabel('Start')).toHaveValue('09:00');
    await expect(dialog.getByLabel('End')).toHaveValue('17:00');
    await expect(grid().getByRole('button', { name: /^Edit Sam Jones's Shift/ })).toHaveCount(0);
    await screenshotCloseUp(page.locator('body'), { name: 'not-saved', browserName, testInfo });

    writesSent.length = 0;
    await comeBackOnline();
    expectNothingSentByItself();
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
  });

  test("says a Manager's access wasn't saved and puts it back", async () => {
    await page.goto(`/venues/${venueId}`);
    await expect(managerAccess()).toHaveValue('none');
    await goOffline();

    await managerAccess().selectOption('edit');

    await expect(notSavedToast()).toBeVisible();
    await expect(managerAccess()).toHaveValue('none');
    await comeBackOnline();
    await page.reload();
    await expect(managerAccess()).toHaveValue('none');
  });

  test('says a setting and a Staff Member were not saved, and keeps what was typed', async () => {
    await page.goto(`/venues/${venueId}`);
    const closeDown = page.getByLabel('Close-down Time');
    await expect(closeDown).toBeVisible();
    await closeDown.fill('45');
    await goOffline();

    await page.getByRole('button', { name: 'Save Close-down Time' }).click();

    await expect(notSavedToast()).toBeVisible();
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

    await expect(notSavedToast()).toBeVisible();
    await expect(row.getByLabel('Phone (optional)')).toHaveValue('07700 900123');
    await expect(row.getByRole('button', { name: 'Save details' })).toBeEnabled();
    await comeBackOnline();
  });

  test('tells a Staff Member who confirms one Shift from their Staff Link that it was not saved', async ({
    browser,
  }) => {
    const colleagueContext = await browser.newContext(phone390);
    const colleaguePage = await openPageIn(colleagueContext);
    await colleaguePage.goto(staffLink);
    const confirm = colleaguePage.getByRole('button', { name: /^Confirm your Shift/ });
    await expect(confirm).toBeEnabled();
    await colleagueContext.setOffline(true);

    await confirm.click();

    await expect(notSavedToast(colleaguePage)).toBeVisible();
    await expect(confirm).toBeEnabled();
    await colleagueContext.setOffline(false);
    await colleagueContext.close();
  });

  test('shows the right Shift once the signal returns, when it saved but the answer was lost', async () => {
    await page.goto(`/venues/${venueId}/rota/${week}`);
    await expect(grid()).toBeVisible();
    const day = formatLocalDate(addDays(week, 1));
    await grid()
      .getByRole('button', { name: `Add Shift for Sam Jones, ${day}` })
      .click();
    const dialog = page.getByRole('dialog', { name: 'Add a Shift' });
    await dialog.getByLabel('Start').selectOption('10:00');
    await dialog.getByLabel('End').selectOption('15:00');
    await page.route(
      (url) => url.pathname.endsWith('/shifts'),
      async (route) => {
        if (route.request().method() !== 'POST') {
          await route.fallback();
          return;
        }
        await route.fetch();
        await context.setOffline(true);
        await route.abort('connectionreset');
      },
    );

    await dialog.getByRole('button', { name: 'Add Shift' }).click();

    await expect(offlineBanner()).toBeVisible();
    await expect(notSavedToast()).toHaveCount(0);
    await page.unrouteAll({ behavior: 'ignoreErrors' });
    await comeBackOnline();
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(
      grid().getByRole('button', { name: new RegExp(`^Edit Sam Jones's Shift on ${day}, 10:00–15:00`) }),
    ).toBeVisible();
  });

  test('closes Add a Department and lists it when the signal drops right after it saved', async () => {
    await page.goto(`/venues/${venueId}`);
    await page.getByRole('button', { name: 'Add a Department' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Name of the new Department').fill('Bar');
    await page.route(
      (url) => url.pathname.endsWith('/departments'),
      async (route) => {
        if (route.request().method() !== 'POST') {
          await route.fallback();
          return;
        }
        const response = await route.fetch();
        await context.setOffline(true);
        await route.fulfill({ response });
      },
    );

    await dialog.getByRole('button', { name: 'Add Department' }).click();

    await expect(dialog).toHaveCount(0);
    await page.unrouteAll({ behavior: 'ignoreErrors' });
    await context.setOffline(false);
    await page.reload();
    await expect(page.getByRole('list', { name: 'Departments' })).toContainText('Bar');
  });

  test('asks for the Rota when Publish opens with no signal, and fails rather than waiting', async () => {
    await page.goto(`/venues/${venueId}/rota/${week}`);
    await expect(grid()).toBeVisible();
    await goOffline();
    const triedToLoad = page.waitForEvent(
      'requestfailed',
      (request) => request.method() === 'GET' && request.url().includes('/rotas/'),
    );

    await page.getByRole('button', { name: 'Publish' }).click();

    await triedToLoad;
    await expect(page.getByRole('alertdialog').getByRole('button', { name: 'Publish' })).toBeDisabled();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Cancel' }).click();
    await comeBackOnline();
  });
});
