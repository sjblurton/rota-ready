import { expect, test, type Locator, type Page } from '@playwright/test';
import {
  addDays,
  formatDayOfMonth,
  formatShortWeekday,
  formatWeekRange,
  staffLinkPageSchema,
  staffLinkSchema,
} from '@rota-ready/shared';
import { openJourneyPage, phoneOptions, screenshotCloseUp, screenshotStep } from './journey-page';
import { resizeWindow } from './resize-window';
import {
  addClosedSpecialDay,
  addDepartment,
  addRole,
  addRoleToDepartment,
  addShift,
  addStaffMember,
  createVenue,
  publishWeek,
  setStaffMemberRoles,
  signUpOwner,
  staffLinkOf,
  type Owner,
} from './seed';

const ROTA_REQUEST = /\/rotas\/\d{4}-\d{2}-\d{2}$/;
const ROTA_OR_HEALTH_REQUEST = /\/api\/health$|\/rotas\/\d{4}-\d{2}-\d{2}$/;
const venueName = 'The Red Lion';
const timeZone = 'Europe/London';

type Kit = Awaited<ReturnType<typeof createKitInKitchenAndBar>>;

let sharedKit: Promise<Kit> | undefined;

test.afterAll(async () => {
  const kit = await sharedKit;
  await kit?.owner.api.dispose();
});

test.describe.serial('when a Staff Member opens the whole Rota on a phone', () => {
  let page: Page;
  let owner: Owner;
  let weekStart: string;

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone });
    const chef = await addRole(owner, { venueId: venue.id, name: 'Chef' });
    const porter = await addRole(owner, { venueId: venue.id, name: 'Kitchen Porter' });
    await addDepartment(owner, venue.id, { name: 'Bar', currentDepartmentName: 'Kitchen' });
    const sam = await addStaffMember(owner, venue.id, { name: 'Sam Reed', roleId: chef.id });
    const dan = await addStaffMember(owner, venue.id, { name: 'Dan Price', roleId: porter.id });
    const ana = await addStaffMember(owner, venue.id, {
      name: 'Alexandra Montgomery-Fairweather',
      roleId: chef.id,
    });
    await setStaffMemberRoles(owner, {
      venueId: venue.id,
      staffMemberId: ana.id,
      roles: { roleIds: [chef.id, porter.id], usualRoleId: chef.id },
    });
    await addStaffMember(owner, venue.id, { name: 'Ivy Cole', roleId: chef.id });
    weekStart = await thisWeekOnStaffLink(owner, { venueId: venue.id, staffMemberId: sam.id });
    await addClosedSpecialDay(owner, { venueId: venue.id, date: addDays(weekStart, 6) });
    const shifts = [
      { staffMemberId: sam.id, day: 1, startTime: '11:00', endTime: '17:00' },
      { staffMemberId: sam.id, day: 4, startTime: '17:00', endTime: '23:00' },
      { staffMemberId: dan.id, day: 2, startTime: '12:00', endTime: '20:00' },
      { staffMemberId: ana.id, day: 3, startTime: '11:00', endTime: '15:00' },
      { staffMemberId: ana.id, day: 3, startTime: '18:00', endTime: '23:00' },
      { staffMemberId: ana.id, day: 5, startTime: '09:00', endTime: '17:00', roleId: porter.id },
    ];
    for (const { day, ...shift } of shifts) {
      await addShift(owner, venue, { ...shift, date: addDays(weekStart, day) });
    }
    await publishWeek(owner, { venueId: venue.id, weekStart, departmentName: 'Kitchen' });
    page = await openJourneyPage(browser, phoneOptions(browser));
    await page.goto(await staffLinkOf(owner, { venueId: venue.id, staffMemberId: sam.id }));
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo });
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test("See the whole Rota shows a colleague's Shift", async ({ browserName }, testInfo) => {
    await page.getByRole('link', { name: 'See the whole Rota' }).click();
    await expect(
      page.getByRole('table', { name: 'Rota' }).getByRole('rowgroup').filter({ hasText: 'Dan Price' }),
    ).toContainText('12:00–20:00');
    await screenshotCloseUp(page.getByRole('table', { name: 'Rota' }), { name: 'whole-rota', browserName, testInfo });
  });

  test('their own row comes first', async () => {
    await expect(page.getByRole('table', { name: 'Rota' }).getByRole('rowgroup').nth(1)).toContainText('Sam Reed');
  });

  test('their own row is marked You', async () => {
    await expect(
      page.getByRole('table', { name: 'Rota' }).getByRole('rowgroup').filter({ hasText: 'Sam Reed' }),
    ).toContainText('You');
  });

  test("a person's Role is in their row", async () => {
    await expect(
      page.getByRole('table', { name: 'Rota' }).getByRole('rowgroup').filter({ hasText: 'Sam Reed' }),
    ).toContainText('Chef');
  });

  test("a Shift in another Role is named under that person's row", async () => {
    const day = formatShortWeekday(addDays(weekStart, 5));
    await expect(
      page.getByRole('table', { name: 'Rota' }).getByRole('rowgroup').filter({ hasText: 'Alexandra' }),
    ).toContainText(`${day}: Kitchen Porter`);
  });

  test('the closed day is named', async () => {
    const sunday = addDays(weekStart, 6);
    const day = `${formatShortWeekday(sunday)} ${formatDayOfMonth(sunday)}`;
    await expect(page.getByRole('main')).toContainText(`${day}: closed`);
  });

  test("the closed day's note is above the grid", async () => {
    const note = await page.getByText(': closed').boundingBox();
    const grid = await page.getByRole('table', { name: 'Rota' }).boundingBox();
    expect(note?.y).toBeLessThan(grid?.y ?? 0);
  });

  test('somebody in one Department has no Department choice', async () => {
    await expect(page.getByRole('combobox', { name: 'Department' })).toHaveCount(0);
  });

  test('the whole Rota fits a 360 px phone', async () => {
    await resizeWindow(page, { width: 360, height: 800 });
    await expect
      .poll(async () => (await page.getByRole('table', { name: 'Rota' }).boundingBox())?.width)
      .toBeLessThanOrEqual(360);
  });

  test('the back arrow goes to My Shifts', async () => {
    await page.getByRole('button', { name: 'Back to my Shifts' }).click();
    await expect(page.getByRole('heading', { name: 'Hi Sam' })).toBeVisible();
  });

  test('the whole Rota opens again', async () => {
    await page.getByRole('link', { name: 'See the whole Rota' }).click();
    await expect(page.getByRole('table', { name: 'Rota' })).toBeVisible();
  });

  test("the phone's Back goes to My Shifts from the whole Rota", async () => {
    await page.goBack();
    await expect(page.getByRole('heading', { name: 'Hi Sam' })).toBeVisible();
  });
});

test.describe.serial('when somebody who works in Kitchen and Bar moves around the whole Rota', () => {
  let page: Page;
  let weekStart: string;
  let nextArrowAt: { x: number; y: number } | null;

  test.beforeAll(async ({ browser, baseURL }) => {
    const kit = await kitUnchanged(baseURL);
    ({ weekStart } = kit);
    page = await openJourneyPage(browser, phoneOptions(browser));
    await page.goto(kit.staffLink);
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo });
  });

  test.afterAll(async () => {
    await page.close();
  });

  test('the whole Rota opens with a Department choice', async ({ browserName }, testInfo) => {
    await page.getByRole('link', { name: 'See the whole Rota' }).click();
    await expect(page.getByRole('combobox', { name: 'Department' })).toHaveValue(/./);
    await screenshotCloseUp(page.getByRole('main'), { name: 'two-departments', browserName, testInfo });
  });

  test("this Week's Previous Week arrow is off", async () => {
    await expect(page.getByRole('button', { name: 'Previous Week' })).toBeDisabled();
  });

  test('Next Week shows a later Published Week', async () => {
    await page.getByRole('button', { name: 'Next Week' }).click();
    await expect(page.getByRole('table', { name: 'Rota' })).toContainText('11:00–17:00');
  });

  test('choosing Bar shows its Shifts for the same Week', async () => {
    await page.getByRole('combobox', { name: 'Department' }).selectOption({ label: 'Bar' });
    await expect(page.getByRole('table', { name: 'Rota' })).toContainText('18:00–23:00');
  });

  test('the Week heading stays the same after choosing Bar', async () => {
    await expect(page.getByRole('heading', { level: 2 })).toHaveText(
      rangeOf({ weekStart: addDays(weekStart, 7), today: weekStart }),
    );
  });

  test('Previous Week goes back to this one', async () => {
    await page.getByRole('button', { name: 'Previous Week' }).click();
    await expect(page.getByRole('heading', { level: 2 })).toHaveText(
      rangeOf({ weekStart: weekStart, today: weekStart }),
    );
  });

  test('Bar stays chosen after changing Week', async () => {
    await expect(page.getByRole('combobox', { name: 'Department' }).locator('option:checked')).toHaveText('Bar');
  });

  test('Next Week goes forward again', async () => {
    await page.getByRole('button', { name: 'Next Week' }).click();
    await expect(page.getByRole('table', { name: 'Rota' })).toContainText('18:00–23:00');
  });

  test('a later Week that is not Published says so', async () => {
    nextArrowAt = await page.getByRole('button', { name: 'Next Week' }).boundingBox();
    await page.getByRole('button', { name: 'Next Week' }).click();
    await expect(page.getByRole('main')).toContainText("isn't published yet.");
  });

  test("the Next Week arrow doesn't move when the message appears", async () => {
    expect(await page.getByRole('button', { name: 'Next Week' }).boundingBox()).toEqual(nextArrowAt);
  });

  test('reloading keeps the Week', async () => {
    await page.reload();
    await expect(page.getByRole('heading', { level: 2 })).toHaveText(
      rangeOf({ weekStart: addDays(weekStart, 14), today: weekStart }),
    );
  });

  test("the phone's Back goes to My Shifts after changing Week and Department", async () => {
    await page.goBack();
    await expect(page.getByRole('heading', { name: 'Hi Kit' })).toBeVisible();
  });
});

test.describe.serial('when the next Week is slow to load', () => {
  let page: Page;
  let weekStart: string;
  let sendReply: () => void;
  let pageLoads = 0;

  test.beforeAll(async ({ browser, baseURL }) => {
    const kit = await kitUnchanged(baseURL);
    ({ weekStart } = kit);
    page = await openJourneyPage(browser, phoneOptions(browser));
    await page.goto(`${kit.staffLink}?rota=true`);
    await expect(page.getByRole('table', { name: 'Rota' })).toBeVisible();
    sendReply = await holdBackRotaReplies(page);
    page.on('request', (request) => {
      pageLoads += /\/api\/staff-links\/[^/]+$/.test(request.url()) ? 1 : 0;
    });
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo });
  });

  test.afterAll(async () => {
    await page.close();
  });

  test('Next Week shows loading below the Week heading', async () => {
    await page.getByRole('button', { name: 'Next Week' }).click();
    const loading = page.getByRole('main').getByRole('status');
    await expect(loading).toContainText('Loading');
    expect(await topOf(loading)).toBeGreaterThanOrEqual(await weekHeadingBottom(page));
  });

  test('both Week arrows stay on screen', async () => {
    await expect(page.getByRole('button', { name: 'Previous Week' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Next Week' })).toBeVisible();
  });

  test("this Week's Rota isn't shown under the next Week's heading", async () => {
    await expect(page.getByRole('table', { name: 'Rota' })).toHaveCount(0);
  });

  test('two quick taps on Next Week move two Weeks on', async () => {
    await page.getByRole('button', { name: 'Next Week' }).evaluate((button: HTMLElement) => {
      button.click();
      button.click();
    });
    await expect(page.getByRole('heading', { level: 2 })).toHaveText(
      rangeOf({ weekStart: addDays(weekStart, 21), today: weekStart }),
    );
  });

  test('the reply shows that Week', async () => {
    sendReply();
    await expect(page.getByRole('main')).toContainText("isn't published yet.");
  });

  test("changing Week doesn't load the Staff Link again", () => {
    expect(pageLoads).toBe(0);
  });
});

test.describe.serial("when another Department's Rota is slow to load", () => {
  let page: Page;

  test.beforeAll(async ({ browser, baseURL }) => {
    const kit = await kitUnchanged(baseURL);
    page = await openJourneyPage(browser, phoneOptions(browser));
    await page.goto(`${kit.staffLink}?rota=true`);
    await expect(page.getByRole('table', { name: 'Rota' })).toBeVisible();
    await holdBackRotaReplies(page);
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo });
  });

  test.afterAll(async () => {
    await page.unrouteAll({ behavior: 'ignoreErrors' });
    await page.close();
  });

  test('the Department dropdown shows the choice straight away', async () => {
    await page.getByRole('combobox', { name: 'Department' }).selectOption({ label: 'Bar' });
    await expect(page.getByRole('combobox', { name: 'Department' }).locator('option:checked')).toHaveText('Bar');
  });

  test("Kitchen's Rota isn't shown under Bar", async () => {
    await expect(page.getByRole('table', { name: 'Rota' })).toHaveCount(0);
  });
});

test.describe.serial("when the next Week's Rota fails to load", () => {
  let page: Page;
  let weekStart: string;
  let stopFailing: () => Promise<void>;

  test.beforeAll(async ({ browser, baseURL }) => {
    const kit = await kitUnchanged(baseURL);
    ({ weekStart } = kit);
    page = await openJourneyPage(browser, phoneOptions(browser));
    await page.goto(`${kit.staffLink}?rota=true`);
    await expect(page.getByRole('table', { name: 'Rota' })).toBeVisible();
    await page.route(ROTA_REQUEST, (route) => route.fulfill({ status: 500, json: {} }));
    stopFailing = () => page.unroute(ROTA_REQUEST);
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo });
  });

  test.afterAll(async () => {
    await page.close();
  });

  test('Next Week says below the Week heading that the Rota did not load', async () => {
    await page.getByRole('button', { name: 'Next Week' }).click();
    const failure = page.getByRole('main').getByRole('alert');
    await expect(failure).toContainText("The Rota didn't load", { timeout: 15_000 });
    expect(await topOf(failure)).toBeGreaterThanOrEqual(await weekHeadingBottom(page));
  });

  test('both Week arrows stay on screen', async () => {
    await expect(page.getByRole('button', { name: 'Previous Week' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Next Week' })).toBeVisible();
  });

  test('the Department choice stays on screen', async () => {
    await expect(page.getByRole('combobox', { name: 'Department' })).toBeVisible();
  });

  test('Previous Week shows the Week already loaded', async () => {
    await page.getByRole('button', { name: 'Previous Week' }).click();
    await expect(page.getByRole('table', { name: 'Rota' })).toContainText('09:00–15:00');
  });

  test('Next Week fails again', async () => {
    await page.getByRole('button', { name: 'Next Week' }).click();
    await expect(page.getByRole('main').getByRole('alert')).toContainText("The Rota didn't load", { timeout: 15_000 });
  });

  test('Try again shows the Rota once it loads', async () => {
    await stopFailing();
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(page.getByRole('table', { name: 'Rota' })).toContainText('11:00–17:00');
  });

  test('Try again keeps the Week', async () => {
    const nextWeek = rangeOf({ weekStart: addDays(weekStart, 7), today: weekStart });
    await expect(page.getByRole('heading', { level: 2, name: nextWeek })).toBeVisible();
  });
});

test.describe.serial('when the phone goes offline before the next Week has loaded', () => {
  let page: Page;

  test.beforeAll(async ({ browser, baseURL }) => {
    const kit = await kitUnchanged(baseURL);
    page = await openJourneyPage(browser, phoneOptions(browser));
    await page.goto(`${kit.staffLink}?rota=true`);
    await expect(page.getByRole('table', { name: 'Rota' })).toBeVisible();
    await page.context().setOffline(true);
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo });
  });

  test.afterAll(async () => {
    await page.close();
  });

  test("Next Week says the page can't load", async () => {
    await page.getByRole('button', { name: 'Next Week' }).click();
    await expect(page.getByText("This page can't load while you're offline.")).toBeVisible();
  });

  test('Try again keeps the week arrows on the page', async () => {
    const failed = page.waitForEvent('requestfailed', (request) => request.url().includes('/api/staff-links/'));
    await page.getByRole('button', { name: 'Try again' }).click();
    await failed;
    await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 500)));

    await expect(page.getByRole('button', { name: 'Next Week' })).toBeVisible();
  });
});

test.describe.serial("when Rota Ready can't be reached for the next Week", () => {
  let page: Page;
  let weekStart: string;
  let comeBack: () => Promise<void>;

  test.beforeAll(async ({ browser, baseURL }) => {
    const kit = await kitUnchanged(baseURL);
    ({ weekStart } = kit);
    page = await openJourneyPage(browser, phoneOptions(browser));
    await page.goto(`${kit.staffLink}?rota=true`);
    await expect(page.getByRole('table', { name: 'Rota' })).toBeVisible();
    await page.route(ROTA_OR_HEALTH_REQUEST, (route) => route.abort());
    comeBack = () => page.unroute(ROTA_OR_HEALTH_REQUEST);
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo });
  });

  test.afterAll(async () => {
    await page.close();
  });

  test('Next Week says below the Week heading that the page will load later', async () => {
    await page.getByRole('button', { name: 'Next Week' }).click();
    const waiting = page.getByText('This page will load when Rota Ready is back.');
    await expect(waiting).toBeVisible({ timeout: 15_000 });
    expect(await topOf(waiting)).toBeGreaterThanOrEqual(await weekHeadingBottom(page));
  });

  test('there is no Try again to press', async () => {
    await expect(page.getByRole('main').getByRole('button', { name: 'Try again' })).toHaveCount(0);
  });

  test('the Rota loads by itself once Rota Ready is back', async () => {
    await comeBack();
    await expect(page.getByRole('table', { name: 'Rota' })).toContainText('11:00–17:00', { timeout: 25_000 });
  });

  test('the Week is kept when the Rota loads', async () => {
    await expect(page.getByRole('heading', { level: 2 })).toHaveText(
      rangeOf({ weekStart: addDays(weekStart, 7), today: weekStart }),
    );
  });
});

test.describe.serial('when a Department is taken off them while the whole Rota is open', () => {
  let page: Page;
  let kit: Kit;
  let rotaRequests = 0;

  test.beforeAll(async ({ browser, baseURL }) => {
    kit = await createKitInKitchenAndBar(baseURL);
    page = await openJourneyPage(browser, phoneOptions(browser));
    page.on('request', (request) => {
      rotaRequests += ROTA_REQUEST.test(request.url()) ? 1 : 0;
    });
    await page.goto(`${kit.staffLink}?rota=true`);
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo });
  });

  test.afterAll(async () => {
    await page.close();
    await kit.owner.api.dispose();
  });

  test('opening the whole Rota asks for it once', async () => {
    await expect(page.getByRole('table', { name: 'Rota' })).toBeVisible();
    expect(rotaRequests).toBe(1);
  });

  test('choosing the Department taken off them shows the one they still have', async () => {
    await kit.takeBarOff();
    const refused = page.waitForResponse((response) => ROTA_REQUEST.test(response.url()) && response.status() === 404);
    await page.getByRole('combobox', { name: 'Department' }).selectOption({ label: 'Bar' });
    await refused;
    await expect(page.getByRole('table', { name: 'Rota' })).toContainText('09:00–15:00');
  });

  test('the Department they lost is no longer offered', async () => {
    await expect(page.getByRole('combobox', { name: 'Department' })).toHaveCount(0);
  });
});

test.describe.serial('when the Owner makes a new Staff Link while the whole Rota is open', () => {
  let page: Page;
  let kit: Kit;

  test.beforeAll(async ({ browser, baseURL }) => {
    kit = await createKitInKitchenAndBar(baseURL);
    page = await openJourneyPage(browser, phoneOptions(browser));
    await page.goto(`${kit.staffLink}?rota=true`);
    await expect(page.getByRole('table', { name: 'Rota' })).toBeVisible();
    await kit.makeNewLink();
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo });
  });

  test.afterAll(async () => {
    await page.close();
    await kit.owner.api.dispose();
  });

  test('Next Week says the link is invalid', async () => {
    await page.getByRole('button', { name: 'Next Week' }).click();
    await expect(page.getByRole('heading', { name: "This link isn't valid" })).toBeVisible();
  });
});

test.describe.serial("when this Week isn't Published", () => {
  let page: Page;
  let owner: Owner;

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone });
    const chef = await addRole(owner, { venueId: venue.id, name: 'Chef' });
    const sam = await addStaffMember(owner, venue.id, { name: 'Sam Reed', roleId: chef.id });
    page = await openJourneyPage(browser, phoneOptions(browser));
    await page.goto(`${await staffLinkOf(owner, { venueId: venue.id, staffMemberId: sam.id })}?rota=true`);
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo });
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test('the whole Rota says so', async () => {
    await expect(page.getByRole('main')).toContainText("isn't published yet.");
  });

  test('the back arrow goes to My Shifts from a page opened on the whole Rota', async () => {
    await page.getByRole('button', { name: 'Back to my Shifts' }).click();
    await expect(page.getByRole('heading', { name: 'Hi Sam' })).toBeVisible();
  });
});

async function createKitInKitchenAndBar(baseURL: string | undefined) {
  const owner = await signUpOwner(baseURL);
  const venue = await createVenue(owner, { name: venueName, timeZone });
  const chef = await addRole(owner, { venueId: venue.id, name: 'Chef' });
  await addDepartment(owner, venue.id, { name: 'Bar', currentDepartmentName: 'Kitchen' });
  const bartender = await addRoleToDepartment(owner, { venueId: venue.id, name: 'Bartender', departmentName: 'Bar' });
  const kit = await addStaffMember(owner, venue.id, { name: 'Kit Morgan', roleId: chef.id });
  await setStaffMemberRoles(owner, {
    venueId: venue.id,
    staffMemberId: kit.id,
    roles: { roleIds: [chef.id, bartender.id], usualRoleId: chef.id },
  });
  const weekStart = await thisWeekOnStaffLink(owner, { venueId: venue.id, staffMemberId: kit.id });
  const nextWeek = addDays(weekStart, 7);
  const shifts = [
    { departmentName: 'Kitchen', roleId: chef.id, date: addDays(weekStart, 1), startTime: '09:00', endTime: '15:00' },
    {
      departmentName: 'Bar',
      roleId: bartender.id,
      date: addDays(weekStart, 2),
      startTime: '12:00',
      endTime: '16:00',
    },
    { departmentName: 'Kitchen', roleId: chef.id, date: addDays(nextWeek, 1), startTime: '11:00', endTime: '17:00' },
    { departmentName: 'Bar', roleId: bartender.id, date: addDays(nextWeek, 2), startTime: '18:00', endTime: '23:00' },
  ];
  for (const shift of shifts) {
    await addShift(owner, venue, { ...shift, staffMemberId: kit.id });
  }
  for (const departmentName of ['Kitchen', 'Bar']) {
    await publishWeek(owner, { venueId: venue.id, weekStart, departmentName });
    await publishWeek(owner, { venueId: venue.id, weekStart: nextWeek, departmentName });
  }
  const staffLink = await staffLinkOf(owner, { venueId: venue.id, staffMemberId: kit.id });
  const staffLinkPath = `/api/venues/${venue.id}/staff-members/${kit.id}/staff-link`;

  async function takeBarOff() {
    await setStaffMemberRoles(owner, {
      venueId: venue.id,
      staffMemberId: kit.id,
      roles: { roleIds: [chef.id], usualRoleId: chef.id },
    });
  }

  async function makeNewLink() {
    const made = await owner.api.post(`${staffLinkPath}/regenerate`);
    expect(made.ok()).toBe(true);
  }

  return { owner, weekStart, staffLink, takeBarOff, makeNewLink };
}

function kitUnchanged(baseURL: string | undefined) {
  sharedKit ??= createKitInKitchenAndBar(baseURL);
  return sharedKit;
}

async function topOf(message: Locator) {
  const box = await message.boundingBox();
  return box?.y ?? 0;
}

async function weekHeadingBottom(page: Page) {
  const box = await page.getByRole('heading', { level: 2 }).first().boundingBox();
  return box ? box.y + box.height : Infinity;
}

async function holdBackRotaReplies(page: Page) {
  const held = Promise.withResolvers<undefined>();
  await page.route(ROTA_REQUEST, async (route) => {
    await held.promise;
    await route.continue();
  });
  return () => held.resolve(undefined);
}

type RangeOfArguments = { weekStart: string; today: string };

function rangeOf({ weekStart, today }: RangeOfArguments) {
  const { first, last } = formatWeekRange(weekStart, { today });
  return `${first} to ${last}`;
}

async function thisWeekOnStaffLink(
  owner: Owner,
  { venueId, staffMemberId }: { venueId: string; staffMemberId: string },
) {
  const link = await owner.api.get(`/api/venues/${venueId}/staff-members/${staffMemberId}/staff-link`);
  const { token } = staffLinkSchema.parse(await link.json());
  const page = await owner.api.get(`/api/staff-links/${token}`);
  const { wholeRota } = staffLinkPageSchema.parse(await page.json());
  if (!wholeRota) {
    throw new Error('The Staff Link offers no whole Rota');
  }
  return wholeRota.weekStart;
}
