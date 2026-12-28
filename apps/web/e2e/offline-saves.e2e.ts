import { addDays, departmentListSchema, formatLocalDate, type Shift } from '@rota-ready/shared';
import { expect, test, type BrowserContext, type Locator, type Page, type Request } from '@playwright/test';
import { openPageIn, screenshotCloseUp, screenshotStep, pickTime, expectTime } from './journey-page';
import {
  addRole,
  addShiftNeed,
  setOpeningHours,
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
  let publishedWeek: string;
  let publishedShift: Shift;
  let chefId: string;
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

  async function openSettingsPart(name: string) {
    await page.goto(`/venues/${venueId}`);
    await page
      .getByRole('list', { name: 'Settings' })
      .getByRole('button', { name: new RegExp(`^${name}`) })
      .click();
  }

  function managerAccess() {
    return page.getByRole('dialog', { name: manager.email }).getByLabel('Access');
  }

  async function openManagerPage() {
    await openSettingsPart('Managers');
    await page.getByRole('button', { name: manager.email }).click();
  }

  async function letThePageReactToFailedRequests() {
    await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 500)));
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
    await putVenueOnPlan(venueId, 'preview');
    manager = await signUpManager({ baseURL, venueId });
    const chef = await addRole(owner, { venueId, name: 'Chef' });
    chefId = chef.id;
    await setOpeningHours(owner, venueId, { weekdays: [1], periods: [{ opensAt: '12:00', closesAt: '22:00' }] });
    await addShiftNeed(owner, venueId, {
      roleId: chef.id,
      weekday: 1,
      startTime: '12:00',
      endTime: '14:00',
      headcount: 1,
    });
    const sam = await addStaffMember(owner, venueId, { name: 'Sam Jones', roleId: chef.id, email: 'sam@example.com' });
    context = await browser.newContext(phone390);
    page = await openPageIn(context);
    await logIn(page, owner, venueName);
    week = addDays(await thisWeekShownTo(page, venueId), 7);
    publishedWeek = addDays(week, 7);
    publishedShift = await addShift(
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
    await pickTime(dialog, 'Start', '09:00');
    await pickTime(dialog, 'End', '17:00');
    await goOffline();
    writesSent.length = 0;

    await dialog.getByRole('button', { name: 'Add Shift' }).click();

    await expect(notSavedToast()).toBeVisible();
    expect(await zIndexOf(page.locator('[data-sonner-toaster]'))).toBeGreaterThan(await zIndexOf(dialog));
    await expect(notSavedToast()).toBeInViewport();
    await expect(dialog).toBeVisible();
    await expect(page.getByRole('alert').filter({ hasText: offlineLine })).toHaveCount(1);
    await expectTime(dialog, 'Start', '09:00');
    await expectTime(dialog, 'End', '17:00');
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
    await pickTime(dialog, 'Start', '09:00');
    await pickTime(dialog, 'End', '17:00');

    await dialog.getByRole('button', { name: 'Add Shift' }).click();

    await expect(dialog).toHaveCount(0);
    await expect(
      grid().getByRole('button', { name: new RegExp(`^Edit Sam Jones's Shift on ${day}, 09:00–17:00`) }),
    ).toBeVisible();
  });

  test('still says it is offline over Publish, which is a question in a dialog of its own', async () => {
    await page.goto(`/venues/${venueId}/rota/${week}`);
    await page.getByRole('button', { name: 'Publish' }).click();
    const publish = page.getByRole('alertdialog');
    await expect(publish).toBeVisible();

    await goOffline();

    await expect(publish.getByRole('alert').filter({ hasText: offlineLine })).toBeVisible();
    await expect(page.getByRole('alert').filter({ hasText: offlineLine })).toHaveCount(1);
    await expect(page.getByText(offlineLine).filter({ visible: true })).toHaveCount(1);
    await page.keyboard.press('Escape');
    await expect(publish).toHaveCount(0);
    await comeBackOnline();
  });

  test('says once that it is offline, in a question asked over an open dialog, and in the dialog once it closes', async () => {
    const offlineMessages = page.getByRole('alert').filter({ hasText: offlineLine });
    const shownMessages = page.getByText(offlineLine).filter({ visible: true });
    await page.goto(`/venues/${venueId}/rota/${publishedWeek}`);
    await grid()
      .getByRole('button', { name: /^Edit Sam Jones's Shift/ })
      .click();
    const dialog = page.getByRole('dialog', { name: 'Edit Shift' });
    await dialog.getByRole('button', { name: 'Delete Shift' }).click();
    const question = page.getByRole('alertdialog');
    await expect(question).toBeVisible();

    await goOffline();

    await expect(question.getByRole('alert')).toContainText(offlineLine);
    await expect(offlineMessages).toHaveCount(1);
    await expect(shownMessages).toHaveCount(1);

    await question.getByRole('button', { name: 'Cancel' }).click();

    await expect(question).toHaveCount(0);
    await expect(dialog.getByRole('alert').filter({ hasText: offlineLine })).toBeVisible();
    await expect(offlineMessages).toHaveCount(1);
    await expect(shownMessages).toHaveCount(1);
    await comeBackOnline();
  });

  test("says a Manager's access wasn't saved and puts it back", async () => {
    await openManagerPage();
    await expect(managerAccess()).toHaveValue('none');
    await goOffline();

    await managerAccess().selectOption('edit');

    await expect(notSavedToast()).toBeVisible();
    await expect(managerAccess()).toHaveValue('none');
    await comeBackOnline();
    await page.reload();
    await openManagerPage();
    await expect(managerAccess()).toHaveValue('none');
  });

  test('says a setting and a Staff Member were not saved, and keeps what was typed', async () => {
    await openSettingsPart('Opening Hours');
    await page.getByRole('button', { name: /^Close-down Time/ }).click();
    const closeDown = page.getByRole('dialog', { name: 'Close-down Time' }).getByLabel('Minutes after closing');
    await expect(closeDown).toBeVisible();
    await closeDown.fill('45');
    await goOffline();

    await page.getByRole('dialog', { name: 'Close-down Time' }).getByRole('button', { name: 'Save' }).click();

    await expect(notSavedToast()).toBeVisible();
    await expect(closeDown).toHaveValue('45');
    await comeBackOnline();

    await page.goto(`/venues/${venueId}`);
    await page.getByRole('tab', { name: 'Staff' }).click();
    await page
      .getByRole('list', { name: 'Staff' })
      .getByRole('button', { name: /Sam Jones/ })
      .click();
    await page
      .getByRole('dialog', { name: 'Sam Jones' })
      .getByRole('button', { name: /^Details/ })
      .click();
    const row = page.getByRole('dialog', { name: 'Details' });
    await row.getByLabel('Phone (optional)').fill('07700 900123');
    await goOffline();

    await row.getByRole('button', { name: 'Save' }).click();

    await expect(notSavedToast()).toBeVisible();
    await expect(row.getByLabel('Phone (optional)')).toHaveValue('07700 900123');
    await expect(row.getByRole('button', { name: 'Save' })).toBeEnabled();
    await comeBackOnline();
  });

  test('tells a Staff Member who taps Seen all on their Staff Link that it was not saved', async ({ browser }) => {
    const colleagueContext = await browser.newContext(phone390);
    const colleaguePage = await openPageIn(colleagueContext);
    await colleaguePage.goto(staffLink);
    const confirm = colleaguePage.getByRole('button', { name: 'Seen all' });
    await expect(confirm).toBeVisible();
    await colleagueContext.setOffline(true);

    await confirm.click();

    await expect(notSavedToast(colleaguePage)).toBeVisible();
    await expect(confirm).toHaveAttribute('aria-disabled', 'false');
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
    await pickTime(dialog, 'Start', '10:00');
    await pickTime(dialog, 'End', '15:00');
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

    const answerLost = page.waitForEvent('requestfailed', (request) => request.method() === 'POST');
    await dialog.getByRole('button', { name: 'Add Shift' }).click();

    await answerLost;
    await letThePageReactToFailedRequests();
    await expect(offlineBanner()).toBeVisible();
    expect(await page.locator('[data-sonner-toast]').allInnerTexts()).not.toContain(notSavedMessage);
    await page.unrouteAll({ behavior: 'ignoreErrors' });
    await comeBackOnline();
    await dialog.getByRole('button', { name: 'Back' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Discard changes' }).click();
    await expect(
      grid().getByRole('button', { name: new RegExp(`^Edit Sam Jones's Shift on ${day}, 10:00–15:00`) }),
    ).toBeVisible();
  });

  test('closes Add a Department and lists it when the signal drops right after it saved', async () => {
    await openSettingsPart('Departments');
    await page.getByRole('button', { name: 'Add a Department' }).click();
    const dialog = page.getByRole('dialog', { name: 'Add a Department' });
    await dialog.getByLabel(`What should ${venueName}'s current Rota be called?`).fill('Kitchen');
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
        await page.waitForFunction(() => !navigator.onLine);
        await route.fulfill({ response });
      },
    );

    await dialog.getByRole('button', { name: 'Add Department' }).click();

    await expect(dialog).toHaveCount(0);
    await page.unrouteAll({ behavior: 'ignoreErrors' });
    await comeBackOnline();
    await expect(page.getByRole('list', { name: 'Departments' })).toContainText('Bar');
    await page.getByRole('button', { name: 'Back' }).click();
    await page
      .getByRole('list', { name: 'Settings' })
      .getByRole('button', { name: /^Opening Hours/ })
      .click();
    await page.getByRole('dialog', { name: 'Opening Hours' }).getByLabel('Department').selectOption({ label: 'Bar' });
    await expect(page.getByRole('button', { name: /^Monday/ })).toBeVisible();
    await expect(page.getByText(/Something went wrong|Can't reach/)).toHaveCount(0);
  });

  test('loads a new Department again when its tab opens, after its Opening Hours answered with an error', async () => {
    await openSettingsPart('Departments');
    await page.getByRole('button', { name: 'Add a Department' }).click();
    const dialog = page.getByRole('dialog', { name: 'Add a Department' });
    await dialog.getByLabel('Name of the new Department').fill('Terrace');
    await page.route(
      (url) => url.pathname.endsWith('/opening-hours'),
      (route) => route.fulfill({ status: 500, json: { code: 'internal_error' } }),
    );

    await dialog.getByRole('button', { name: 'Add Department' }).click();

    await expect(dialog).toHaveCount(0);
    await page.unrouteAll({ behavior: 'ignoreErrors' });
    await page.getByRole('button', { name: 'Back' }).click();
    await page
      .getByRole('list', { name: 'Settings' })
      .getByRole('button', { name: /^Opening Hours/ })
      .click();
    const department = page.getByRole('dialog', { name: 'Opening Hours' }).getByLabel('Department');
    await department.selectOption({ label: 'Terrace' });
    await expect(department.locator('option:checked')).toHaveText('Terrace');
    await expect(page.getByRole('button', { name: /^Monday/ })).toBeVisible();
  });

  test('asks for the Rota when Publish opens with no signal, and fails rather than waiting', async () => {
    await page.goto(`/venues/${venueId}/rota/${week}`);
    await expect(grid()).toBeVisible();
    await goOffline();
    const failedLoads: Request[] = [];
    page.on('requestfailed', (request) => {
      if (request.method() === 'GET' && request.url().includes('/rotas/')) {
        failedLoads.push(request);
      }
    });

    await page.getByRole('button', { name: 'Publish' }).click();

    await expect.poll(() => failedLoads.length, { timeout: 20_000 }).toBeGreaterThanOrEqual(4);
    await expect(page.getByRole('alertdialog').getByRole('button', { name: 'Publish' })).toBeDisabled();
    await comeBackOnline();
    await expect(page.getByRole('alertdialog').getByRole('button', { name: 'Publish' })).toBeEnabled();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Back' }).click();
  });

  test('does not say the Role was not saved when the signal drops between the Role and its row', async () => {
    await page.goto(`/venues/${venueId}/rota/${week}`);
    await expect(grid()).toBeVisible();
    await grid()
      .getByRole('button', { name: `Add Shift for Sam Jones, ${formatLocalDate(addDays(week, 2))}` })
      .click();
    await page
      .getByRole('dialog', { name: 'Add a Shift' })
      .getByLabel('Role', { exact: true })
      .selectOption('New Role…');
    const dialog = page.getByRole('dialog', { name: /^New Role/ });
    await dialog.getByLabel('Name').fill('Sous');
    await page.route(
      (url) => url.pathname.endsWith('/roles'),
      async (route) => {
        if (route.request().method() !== 'POST') {
          await route.fallback();
          return;
        }
        const response = await route.fetch();
        await context.setOffline(true);
        await page.waitForFunction(() => !navigator.onLine);
        await route.fulfill({ response });
      },
    );

    const rowRequestFailed = page.waitForEvent('requestfailed', (request) => request.url().endsWith('/rows'));
    await dialog.getByRole('button', { name: 'Add Role' }).click();

    await rowRequestFailed;
    await letThePageReactToFailedRequests();
    await expect(offlineBanner()).toBeVisible();
    expect(await page.locator('[data-sonner-toast]').allInnerTexts()).not.toContain(notSavedMessage);
    await page.unrouteAll({ behavior: 'ignoreErrors' });
    await comeBackOnline();
  });

  test('shows the error, and still closes, when only the Shift Needs reload fails after Opening Hours saved', async () => {
    await openSettingsPart('Opening Hours');
    await page.getByRole('button', { name: /^Monday/ }).click();
    const dialog = page.getByRole('dialog', { name: /^Monday, / });
    await page.route(
      (url) => url.pathname.endsWith('/shift-needs'),
      (route) => route.fulfill({ status: 500, json: { code: 'internal_error' } }),
    );

    await dialog.getByRole('button', { name: 'Save' }).click();

    await expect(
      page.locator('[data-sonner-toast]').filter({ hasText: 'Something went wrong on our side' }),
    ).toBeVisible();
    await expect(dialog).toHaveCount(0);
    await page.unrouteAll({ behavior: 'ignoreErrors' });
  });

  test('keeps Ask for cover open with its reason, and says why it was not saved, when the Shift changed and the signal drops', async ({
    browser,
  }) => {
    const [department] = departmentListSchema.parse(
      await (await owner.api.get(`/api/venues/${venueId}/departments`)).json(),
    );
    const departmentPath = `/api/venues/${venueId}/departments/${department?.id ?? ''}`;
    const colleagueContext = await browser.newContext(phone390);
    const colleaguePage = await openPageIn(colleagueContext);
    await colleaguePage.goto(staffLink);
    const ask = colleaguePage.getByRole('button', { name: /^Ask for cover for your Shift/ });
    await expect(ask).toBeVisible();
    const patched = await owner.api.patch(`${departmentPath}/rotas/${publishedWeek}/shifts/${publishedShift.id}`, {
      data: {
        staffMemberId: publishedShift.staffMemberId,
        roleId: chefId,
        notes: '',
        startsAt: new Date(Date.parse(publishedShift.startsAt) + 3_600_000).toISOString(),
        endsAt: new Date(Date.parse(publishedShift.endsAt) + 3_600_000).toISOString(),
      },
    });
    expect(patched.ok()).toBe(true);
    expect((await owner.api.post(`${departmentPath}/rotas/${publishedWeek}/send-updates`)).ok()).toBe(true);
    await ask.click();
    const dialog = colleaguePage.getByRole('dialog');
    await dialog.getByLabel('Reason (optional)').fill('Family wedding');
    await colleaguePage.route(/\/shifts\/[^/]+\/cover-request$/, async (route) => {
      const response = await route.fetch();
      await colleagueContext.setOffline(true);
      await route.fulfill({ response });
    });

    await dialog.getByRole('button', { name: 'Ask for cover' }).click();

    await expect(
      colleaguePage
        .locator('[data-sonner-toast]')
        .filter({ hasText: "That Shift changed, so your answer wasn't saved." }),
    ).toBeVisible();
    await expect(dialog).toBeVisible();
    await expect(dialog.getByLabel('Reason (optional)')).toHaveValue('Family wedding');
    await colleagueContext.close();
  });
});
