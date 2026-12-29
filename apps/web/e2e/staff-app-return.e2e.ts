import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { staffLinkPageSchema, type Shift } from '@rota-ready/shared';
import { openPageIn, phoneOptions } from './journey-page';
import {
  addRole,
  addShift,
  addStaffMember,
  changeShift,
  createVenue,
  firstDepartmentPath,
  publishWeek,
  signUpOwner,
  staffLinkOf,
  type Owner,
} from './seed';

const WEEK = '2030-06-03';
const IPHONE_USER_AGENT =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const STAFF_PAGE_REQUEST = /\/api\/staff-links\/[^/]+$/;

function blockStorage() {
  Object.defineProperty(globalThis, 'localStorage', {
    get: () => {
      throw new DOMException('Site data is blocked', 'SecurityError');
    },
  });
}

async function setVisibility(page: Page, state: 'hidden' | 'visible') {
  await page.evaluate((visibility) => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => visibility });
    document.dispatchEvent(new Event('visibilitychange', { bubbles: true }));
  }, state);
}

async function comeBackTo(page: Page) {
  await setVisibility(page, 'hidden');
  await setVisibility(page, 'visible');
}

function shiftCard(page: Page) {
  return page.getByRole('listitem').first();
}

test.describe.serial('A Staff Member comes back to their Shifts', () => {
  let owner: Owner;
  let venueId: string;
  let staffMemberId: string;
  let staffLink: string;
  let shift: Shift;
  let context: BrowserContext;
  let page: Page;

  async function ownerMovesTheShift(startHour: string, endHour: string) {
    shift = await changeShift(owner, {
      venueId,
      shift,
      changes: { startsAt: `${WEEK}T${startHour}:00:00.000Z`, endsAt: `${WEEK}T${endHour}:00:00.000Z` },
    });
    const path = await firstDepartmentPath(owner, venueId);
    expect((await owner.api.post(`${path}/rotas/${WEEK}/send-updates`)).ok()).toBe(true);
  }

  async function askForCoverElsewhere(isAsking: boolean) {
    const link = `/api/staff-links${new URL(staffLink).pathname.slice('/s'.length)}`;
    const { shifts } = staffLinkPageSchema.parse(await (await owner.api.get(link)).json());
    const [{ id, startsAt, endsAt, untilClose }] = shifts as [(typeof shifts)[number]];
    const answer = { asking: isAsking, ...(isAsking && { reason: '' }), shown: { startsAt, endsAt, untilClose } };
    expect((await owner.api.put(`${link}/shifts/${id}/cover-request`, { data: answer })).ok()).toBe(true);
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: 'The Red Lion', timeZone: 'Europe/London' });
    venueId = venue.id;
    const role = await addRole(owner, { venueId, name: 'Floor' });
    staffMemberId = (await addStaffMember(owner, venueId, { name: 'Sam Jones', roleId: role.id })).id;
    shift = await addShift(owner, venue, { staffMemberId, date: WEEK, startTime: '18:00', endTime: '23:00' });
    await publishWeek(owner, { venueId, weekStart: WEEK });
    staffLink = await staffLinkOf(owner, { venueId, staffMemberId });
    context = await browser.newContext(phoneOptions(browser));
    page = await openPageIn(context);
    await page.goto(staffLink);
  });

  test.afterAll(async () => {
    await context.close();
    await owner.api.dispose();
  });

  test('shows the latest Shifts on coming back, still Not seen', async () => {
    await expect(shiftCard(page)).toContainText('18:00–23:00');
    await ownerMovesTheShift('09', '14');

    await comeBackTo(page);

    await expect(shiftCard(page)).toContainText('10:00–15:00');
    await expect(shiftCard(page)).toContainText('Not seen');
  });

  test('keeps Ask for cover as it was opened, and refuses it if the Shift has moved since', async () => {
    await page.getByRole('button', { name: /^Ask for cover for your Shift/ }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Reason (optional)').fill('Family wedding');
    await ownerMovesTheShift('11', '16');

    const refetched = page.waitForResponse((response) => STAFF_PAGE_REQUEST.test(response.url()));
    await comeBackTo(page);
    await refetched;

    await expect(page.getByText('12:00–17:00', { exact: true })).toBeAttached();
    await expect(dialog).toContainText('10:00–15:00');
    await expect(dialog.getByLabel('Reason (optional)')).toHaveValue('Family wedding');
    await dialog.getByRole('button', { name: 'Ask for cover' }).click();
    await expect(page.getByText('This Shift was just updated.', { exact: false })).toBeVisible();
    await expect(dialog).toHaveCount(0);
    await expect(shiftCard(page)).not.toContainText('Asked for cover');
  });

  test('keeps Ask for cover open, reason and all, when the Shift is asked about elsewhere meanwhile', async () => {
    const trigger = page.getByRole('button', { name: /^Ask for cover for your Shift/ });
    const dialog = page.getByRole('dialog');
    await trigger.click();
    await dialog.getByRole('button', { name: 'Back' }).click();
    await expect(trigger).toBeFocused();
    await trigger.click();
    await dialog.getByLabel('Reason (optional)').fill('Family wedding');
    await askForCoverElsewhere(true);

    await comeBackTo(page);

    await expect(page.getByText("It's still your Shift.", { exact: false })).toBeAttached();
    await expect(dialog.getByLabel('Reason (optional)')).toHaveValue('Family wedding');
    await dialog.getByRole('button', { name: 'Back' }).click();
    await askForCoverElsewhere(false);
    await comeBackTo(page);
    await expect(trigger).toBeVisible();
  });

  test('keeps the new times of a Shift that moved, then started, while Ask for cover was open', async () => {
    await page.getByRole('button', { name: /^Ask for cover for your Shift/ }).click();
    await ownerMovesTheShift('13', '18');
    await comeBackTo(page);
    await expect(page.getByText('14:00–19:00', { exact: true })).toBeAttached();
    const coverRequest = /\/cover-request$/;
    await page.route(coverRequest, (route) => route.fulfill({ status: 409, json: { code: 'shift_started' } }));

    await page.getByRole('dialog').getByRole('button', { name: 'Ask for cover' }).click();

    await expect(shiftCard(page)).toContainText('This Shift has started.');
    await expect(shiftCard(page)).toContainText('14:00–19:00');
    await page.unroute(coverRequest);
    await ownerMovesTheShift('11', '16');
    await comeBackTo(page);
    await expect(shiftCard(page).getByText('12:00–17:00', { exact: true })).toBeVisible();
  });

  test('keeps an answer when the fetch that started on coming back arrives after it', async () => {
    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    let markFetched!: () => void;
    const fetchedBeforeTheAnswer = new Promise<void>((resolve) => (markFetched = resolve));
    await page.route(STAFF_PAGE_REQUEST, async (route) => {
      const response = await route.fetch();
      markFetched();
      await held;
      await route.fulfill({ response }).catch(() => undefined);
    });
    await comeBackTo(page);
    await fetchedBeforeTheAnswer;

    await page.getByRole('button', { name: /^Ask for cover for your Shift/ }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Ask for cover' }).click();
    await expect(shiftCard(page)).toContainText('Asked for cover');
    const delivered = page.waitForResponse((response) => STAFF_PAGE_REQUEST.test(response.url()));
    release();
    await delivered;

    await expect(shiftCard(page)).toContainText('Asked for cover');
    await page.unroute(STAFF_PAGE_REQUEST);
  });

  test('shows the installed app its Shifts once the Staff Link has been opened again', async () => {
    await page.evaluate(() => localStorage.clear());
    await page.goto(`/my-shifts/${staffMemberId}`);
    await expect(page.getByRole('heading', { name: 'Open your Staff Link again' })).toBeVisible();
    const browserTab = await context.newPage();
    await browserTab.goto(staffLink);
    await expect(shiftCard(browserTab)).toBeVisible();

    await comeBackTo(page);

    await expect(page.getByRole('heading', { name: 'Hi Sam' })).toBeVisible();
    await expect(shiftCard(page)).toContainText('12:00–17:00');
    await browserTab.close();
  });

  test('opens the new Staff Link in the installed app after the old one was replaced', async () => {
    const path = `/api/venues/${venueId}/staff-members/${staffMemberId}/staff-link/regenerate`;
    expect((await owner.api.post(path)).ok()).toBe(true);
    await page.reload();
    await expect(page.getByRole('heading', { name: "This link isn't valid" })).toBeVisible();
    staffLink = await staffLinkOf(owner, { venueId, staffMemberId });
    const browserTab = await context.newPage();
    await browserTab.goto(staffLink);
    await expect(shiftCard(browserTab)).toBeVisible();
    await browserTab.close();

    await comeBackTo(page);

    await expect(page.getByRole('heading', { name: 'Hi Sam' })).toBeVisible();
  });

  test('shows the Shifts on a phone that will not store anything', async ({ browser }) => {
    const blocked = await browser.newContext({ ...phoneOptions(browser), userAgent: IPHONE_USER_AGENT });
    await blocked.addInitScript(blockStorage);
    const blockedPage = await openPageIn(blocked);

    await blockedPage.goto(staffLink);

    await expect(shiftCard(blockedPage)).toContainText('12:00–17:00');
    await blockedPage.getByRole('button', { name: 'Not now' }).click();
    await expect(blockedPage.getByRole('button', { name: 'Not now' })).toHaveCount(0);
    await blockedPage.goto(`/my-shifts/${staffMemberId}`);
    await expect(blockedPage.getByRole('heading', { name: 'Open your Staff Link again' })).toBeVisible();
    await blocked.close();
  });
});

test.describe.serial('when the installed app cannot get the Shifts and has none stored', () => {
  let owner: Owner;
  let context: BrowserContext;
  let page: Page;

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: 'The Red Lion', timeZone: 'Europe/London' });
    const role = await addRole(owner, { venueId: venue.id, name: 'Floor' });
    const { id } = await addStaffMember(owner, venue.id, { name: 'Sam Jones', roleId: role.id });
    await addShift(owner, venue, { staffMemberId: id, date: WEEK, startTime: '18:00', endTime: '23:00' });
    await publishWeek(owner, { venueId: venue.id, weekStart: WEEK });
    context = await browser.newContext(phoneOptions(browser));
    page = await openPageIn(context);
    await page.goto(await staffLinkOf(owner, { venueId: venue.id, staffMemberId: id }));
    await expect(page.getByRole('listitem').first()).toBeVisible();
    await page.goto(`/my-shifts/${id}`);
    await expect(page.getByRole('heading', { name: 'Hi Sam' })).toBeVisible();
    await page.evaluate(forgetStoredShifts);
    await page.route(STAFF_PAGE_REQUEST, (route) => route.fulfill({ status: 500, json: {} }));
  });

  test.afterAll(async () => {
    await context.close();
    await owner.api.dispose();
  });

  test('reopening it offers Try again', async () => {
    await page.reload();
    await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible({ timeout: 20_000 });
  });

  test('Try again loads the Shifts', async () => {
    await page.unroute(STAFF_PAGE_REQUEST);
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(page.getByRole('heading', { name: 'Hi Sam' })).toBeVisible();
  });
});

function forgetStoredShifts() {
  for (const key of Object.keys(localStorage)) {
    if (key.startsWith('rota-ready:staff-shifts:')) {
      localStorage.removeItem(key);
    }
  }
}
