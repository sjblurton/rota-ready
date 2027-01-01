import AxeBuilder from '@axe-core/playwright';
import {
  addDays,
  departmentListSchema,
  formatLocalDate,
  weekStartOf,
  departmentAccessLevel,
  plan,
} from '@rota-ready/shared';
import { expect, test, type Browser, type Page } from '@playwright/test';
import {
  fastForwardOnceApiIsIdle,
  openJourneyPage,
  openPageIn,
  screenshotCloseUp,
  screenshotStep,
  waitForAnimations,
} from './journey-page';
import {
  addDepartment,
  addRole,
  addShift,
  addSpecialDay,
  addStaffMember,
  createVenue,
  giveManagerAccess,
  goToWeek,
  logIn,
  publishWeek,
  putVenueOnPlan,
  removeManagerAccess,
  removeManagerFromVenue,
  markSeenAsStaffMember,
  signUpManager,
  signUpOwner,
  staffLinkOf,
  type Owner,
} from './seed';
import { resizeWindow } from './resize-window';

const venueName = 'The Rose & Crown';
const timeZone = 'Europe/London';
const TUESDAY = 1;
const PHONE = { width: 360, height: 740 };
const COMPUTER = { width: 1280, height: 720 };

let browser: Browser;
let page: Page;
let sharedPage: Page;
let owner: Owner;
let venueId: string;
let barId: string;
let kitchenId: string;
let samId: string;
let samStaffLink: string;
let firstWeek: string;
let shared: PublishedWeek;
const managers: Owner[] = [];

test.beforeAll(async ({ browser: launched, baseURL }) => {
  browser = launched;
  owner = await signUpOwner(baseURL);
  venueId = (await createVenue(owner, { name: venueName, timeZone })).id;
  await putVenueOnPlan(venueId, plan.pro);
  barId = (await addDepartment(owner, venueId, { name: 'Bar', currentDepartmentName: 'Kitchen' })).id;
  const departments = departmentListSchema.parse(
    await (await owner.api.get(`/api/venues/${venueId}/departments`)).json(),
  );
  const kitchen = departments.find(({ name }) => name === 'Kitchen');
  if (!kitchen) {
    throw new Error('No Kitchen');
  }
  kitchenId = kitchen.id;
  const cook = await addRole(owner, { venueId, name: 'Cook' });
  const sam = await addStaffMember(owner, venueId, {
    name: 'Sam Jones',
    roleId: cook.id,
    email: 'sam@example.com',
    phone: '07700 900123',
  });
  samId = sam.id;
  samStaffLink = await staffLinkOf(owner, { venueId, staffMemberId: samId });
  const today = new Date((await owner.api.get('/api/health')).headers().date ?? '');
  firstWeek = addDays(weekStartOf(today, timeZone), 7);
  shared = await publishWeekWithSamsShift();
  await markSeenAsStaffMember(owner, { staffLink: samStaffLink, shiftId: shared.shiftId });
  await addShift(
    owner,
    { id: venueId, timeZone },
    { staffMemberId: samId, date: addDays(shared.nextWeek, 2), startTime: '10:00', endTime: '18:00' },
  );
  await publishWeek(owner, { venueId, weekStart: shared.nextWeek });
  const manager = await signUpViewingManager();
  sharedPage = await openPageIn(await browser.newContext());
  await sharedPage.clock.install();
  await logIn(sharedPage, manager, venueName);
  await expect(sharedPage.getByRole('heading', { level: 2, name: /^Week of / })).toBeVisible();
  page = sharedPage;
});

test.afterEach(async ({ browserName }, testInfo) => {
  await screenshotStep(page, { browserName, testInfo });
});

test.afterAll(async () => {
  await sharedPage.context().close();
  await owner.api.dispose();
  await Promise.all(managers.map((manager) => manager.api.dispose()));
});

test.describe.serial('when Sam sees their Shift in a Published Week', () => {
  let published: PublishedWeek;

  test.beforeAll(async () => {
    published = await publishWeekWithSamsShift();
  });

  test("the Published Week shows Sam's Shift", async () => {
    await page.goto(`/venues/${venueId}/rota/${published.week}`);
    await expect(page.getByText('Sam Jones')).toBeVisible();
    await expect(page.getByText('09:00')).toBeVisible();
  });

  test('the Shift says Sam has not seen it', async () => {
    await expect(page.getByText('Not seen', { exact: true })).toBeVisible();
  });

  test('it says Seen after Sam has seen it', async () => {
    await markSeenAsStaffMember(owner, { staffLink: samStaffLink, shiftId: published.shiftId });
    await page.reload();
    await expect(page.getByText('Seen', { exact: true })).toBeVisible();
  });

  test('there is nothing to change the Rota with', async () => {
    for (const name of ['Publish', 'Send Updates', 'Copy Last Week', 'Draft with AI']) {
      await expect(page.getByRole('button', { name: new RegExp(name) })).toHaveCount(0);
    }
  });

  test('there is no Staff or Settings tab', async () => {
    await expect(page.getByRole('tab', { name: 'Staff' })).toHaveCount(0);
    await expect(page.getByRole('tab', { name: 'Settings' })).toHaveCount(0);
  });

  test("there is no way to open Sam's weekends", async () => {
    await expect(page.getByRole('button', { name: /weekends and Bank Holidays/ })).toHaveCount(0);
  });

  test("Sam's contact details are not shown", async () => {
    await expect(page.getByText('sam@example.com')).toHaveCount(0);
    await expect(page.getByText('07700 900123')).toHaveCount(0);
  });
});

test.describe.serial('when a Manager opens a day from its heading with the keyboard', () => {
  test.beforeAll(async () => {
    await page.goto(`/venues/${venueId}/rota/${shared.week}`);
  });

  test('Enter opens the day with who is working', async ({ browserName }, testInfo) => {
    const tuesday = formatLocalDate(addDays(shared.week, TUESDAY));
    await page.getByRole('button', { name: tuesday }).press('Enter');
    const sheet = page.getByRole('dialog', { name: tuesday });
    await expect(sheet.getByText('1 working')).toBeVisible();
    await expect(sheet.getByRole('list', { name: 'Working' }).getByRole('listitem')).toHaveText([
      'Sam JonesCook, 09:00–17:00',
    ]);
    await screenshotCloseUp(sheet, { name: 'viewer-day-sheet', browserName, testInfo });
  });

  test('the day says it is a Special Day', async () => {
    await expect(page.getByRole('dialog').getByText('Quiz night, open 12:00–23:00')).toBeVisible();
  });

  test('the day has no list of who is not working', async () => {
    await expect(page.getByRole('dialog').getByRole('heading', { name: 'Not working' })).toHaveCount(0);
  });

  test('the day has nothing to add or change', async () => {
    await expect(page.getByRole('dialog').getByRole('button', { name: /Add|Edit|Special Day/ })).toHaveCount(0);
  });

  test('Enter on Next day says nobody has a Shift then', async () => {
    await page
      .getByRole('dialog')
      .getByRole('button', { name: /^Next day/ })
      .press('Enter');
    const nextDay = page.getByRole('dialog', { name: formatLocalDate(addDays(shared.week, 2)) });
    await expect(nextDay.getByText('Nobody has a Shift this day.')).toBeVisible();
  });

  test("Escape puts focus back on that day's heading", async () => {
    const wednesday = formatLocalDate(addDays(shared.week, 2));
    await page.getByRole('dialog', { name: wednesday }).press('Escape');
    await expect(page.getByRole('button', { name: wednesday })).toBeFocused();
  });
});

test.describe.serial('when the Week after a Published one is still a Draft', () => {
  let published: PublishedWeek;

  test.beforeAll(async () => {
    published = await publishWeekWithSamsShift();
    await page.goto(`/venues/${venueId}/rota/${published.week}`);
  });

  test('Next Week says it is not published yet', async () => {
    await goToWeek(page, { link: 'Next Week', weekStart: published.nextWeek });
    await expect(page.getByText('Not published yet', { exact: true }).first()).toBeVisible();
  });

  test('none of the Draft is shown', async () => {
    await expect(page.getByText('Sam Jones')).toHaveCount(0);
    const draftDay = formatLocalDate(addDays(published.nextWeek, 2));
    await expect(page.getByRole('button', { name: draftDay })).toHaveCount(0);
  });

  test('the Owner publishing it shows it within 30 seconds without reloading', async () => {
    await addShift(
      owner,
      { id: venueId, timeZone },
      { staffMemberId: samId, date: addDays(published.nextWeek, 2), startTime: '10:00', endTime: '18:00' },
    );
    await publishWeek(owner, { venueId, weekStart: published.nextWeek });
    await fastForwardOnceApiIsIdle(page, 31_000);
    await expect(page.getByText('Sam Jones')).toBeVisible();
    await expect(page.getByText('Not published yet', { exact: true })).toHaveCount(0);
  });
});

test.describe.serial('when a view-only Manager goes to an address they may not open', () => {
  const managersRequests: string[] = [];

  test("a Department with No access says the page can't be found", async () => {
    await page.goto(`/venues/${venueId}/rota/${shared.week}?department=${barId}`);
    await expect(page.getByText(/couldn't find|not found/i).first()).toBeVisible();
  });

  test('the Staff tab sends them to the Rota', async () => {
    await page.goto(`/venues/${venueId}/staff`);
    await expect(page.getByRole('heading', { level: 2, name: /^Week of / })).toBeVisible();
  });

  test('Settings sends them to the Rota', async () => {
    page.on('request', (request) => {
      if (request.url().endsWith(`/api/venues/${venueId}/managers`)) {
        managersRequests.push(request.url());
      }
    });
    await page.goto(`/venues/${venueId}`);
    await expect(page.getByRole('heading', { level: 2, name: /^Week of / })).toBeVisible();
  });

  test('no list of Managers is shown', async () => {
    await expect(page.getByRole('heading', { name: 'Managers' })).toHaveCount(0);
  });

  test('no list of Managers was asked for', () => {
    expect(managersRequests).toEqual([]);
  });
});

test.describe.serial('when a Manager reads the Week on a 360 px phone', () => {
  test.beforeAll(async () => {
    await resizeWindow(page, PHONE);
  });

  test.afterAll(async () => {
    await resizeWindow(page, COMPUTER);
  });

  test('opening the Week shows it as the grid', async ({ browserName }, testInfo) => {
    await page.goto(`/venues/${venueId}/rota/${shared.week}`);
    await expect(page.getByRole('table', { name: 'Rota' }).getByText('Sam Jones')).toBeVisible();
    await waitForAnimations(page.getByRole('main'));
    await screenshotCloseUp(page.getByRole('main'), { name: 'viewer-phone', browserName, testInfo });
  });

  test('the grid fits the screen', async () => {
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test("Sam's Shift is big enough to tap", async () => {
    const shift = page
      .getByRole('table', { name: 'Rota' })
      .getByRole('button', { name: /^View Sam Jones's Shift on .*\. Seen$/ });
    await expect(shift).toBeVisible();
    expect((await shift.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  });

  test("Next Week shows that Week's Shift", async () => {
    await goToWeek(page, { link: 'Next Week', weekStart: shared.nextWeek });
    await expect(page.getByRole('button', { name: /^View Sam Jones's Shift on .*10:00/ })).toBeVisible();
    await expect(page.getByRole('button', { name: /^View Sam Jones's Shift on .*09:00/ })).toHaveCount(0);
  });
});

test.describe.serial('when a view-only Manager looks for more than the Shifts on a 360 px phone', () => {
  test.beforeAll(async () => {
    await resizeWindow(page, PHONE);
    await page.goto(`/venues/${venueId}/rota/${shared.week}`);
  });

  test.afterAll(async () => {
    await resizeWindow(page, COMPUTER);
  });

  test('the grid has no button that changes it', async () => {
    const grid = page.getByRole('table', { name: 'Rota' });
    await expect(grid.getByText('Sam Jones')).toBeVisible();
    await expect(grid.getByRole('button', { name: /Add|Edit|Remove/ })).toHaveCount(0);
  });

  test("Sam's name opens nothing", async () => {
    const grid = page.getByRole('table', { name: 'Rota' });
    await expect(grid.getByRole('button', { name: /^Sam Jones/ })).toHaveCount(0);
    await expect(grid.getByText('Opens their weekends and Bank Holidays')).toHaveCount(0);
  });

  test('no hours or warnings are shown', async () => {
    await expect(page.getByRole('table', { name: 'Rota' }).getByText(/hours|warning|max/i)).toHaveCount(0);
  });

  test('there is no Key', async () => {
    await expect(page.getByRole('button', { name: 'Key', exact: true })).toHaveCount(0);
    await expect(page.getByRole('list', { name: 'Key' })).toHaveCount(0);
  });
});

test.describe.serial('when a Manager taps a Shift on a 360 px phone', () => {
  test.beforeAll(async () => {
    await resizeWindow(page, PHONE);
    await page.goto(`/venues/${venueId}/rota/${shared.week}`);
  });

  test.afterAll(async () => {
    await resizeWindow(page, COMPUTER);
  });

  test('tapping it shows its Role', async () => {
    await page.getByRole('button', { name: /^View Sam Jones's Shift/ }).click();
    await expect(page.getByRole('dialog', { name: 'Shift' }).getByText('Cook')).toBeVisible();
  });

  test('it says Sam has seen it', async () => {
    await expect(page.getByRole('dialog', { name: 'Shift' }).getByText('Seen', { exact: true })).toBeVisible();
  });

  test('there is no way to change it', async () => {
    const dialog = page.getByRole('dialog', { name: 'Shift' });
    await expect(dialog.getByRole('button', { name: /Save|Delete|Add another/ })).toHaveCount(0);
    await expect(dialog.getByRole('textbox')).toHaveCount(0);
  });

  test('Back closes the Shift', async () => {
    const dialog = page.getByRole('dialog', { name: 'Shift' });
    await dialog.getByRole('button', { name: 'Back' }).click();
    await expect(dialog).toBeHidden();
  });
});

test.describe.serial('when a Manager taps a day heading on a phone', () => {
  test.beforeAll(async () => {
    await resizeWindow(page, PHONE);
    await page.goto(`/venues/${venueId}/rota/${shared.week}`);
  });

  test.afterAll(async () => {
    await resizeWindow(page, COMPUTER);
  });

  test("tapping Tuesday's heading shows who is working", async ({ browserName }, testInfo) => {
    await page.getByRole('table', { name: 'Rota' }).getByRole('columnheader').nth(TUESDAY).getByRole('button').click();
    const sheet = page.getByRole('dialog', { name: formatLocalDate(addDays(shared.week, TUESDAY)) });
    await expect(
      sheet.getByRole('list', { name: 'Working' }).getByRole('listitem').filter({ hasText: 'Sam' }),
    ).toHaveText(/^Sam JonesCook, 09:00–17:00/);
    await screenshotCloseUp(sheet, { name: 'viewer-day-sheet-phone', browserName, testInfo });
  });

  test('the day says Sam has seen the Shift', async () => {
    await expect(
      page.getByRole('dialog').getByRole('list', { name: "Marks on Sam Jones's Shift, 09:00–17:00" }),
    ).toHaveText('Seen');
  });

  test('the day has nothing to add or change', async () => {
    await expect(page.getByRole('dialog').getByRole('button', { name: /Add|Edit|Special Day/ })).toHaveCount(0);
  });

  test('the back arrow goes back to the grid', async () => {
    const sheet = page.getByRole('dialog', { name: formatLocalDate(addDays(shared.week, TUESDAY)) });
    await sheet.getByRole('button', { name: 'Back' }).click();
    await expect(sheet).toBeHidden();
  });
});

test.describe.serial('when the phone grid is checked for accessibility', () => {
  test.beforeAll(async () => {
    await resizeWindow(page, PHONE);
  });

  test.afterAll(async () => {
    await resizeWindow(page, COMPUTER);
  });

  test('the Published Week has no serious problem', async () => {
    await page.goto(`/venues/${venueId}/rota/${shared.week}`);
    await expect(page.getByRole('table', { name: 'Rota' }).getByText('Sam Jones')).toBeVisible();
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
    expect(
      violations
        .filter(({ impact }) => impact === 'serious' || impact === 'critical')
        .map(({ id, nodes }) => `${id}: ${nodes.map(({ html }) => html).join(' | ')}`),
    ).toEqual([]);
  });
});

test.describe.serial("when the Owner takes a Manager's access away while they are on the Rota", () => {
  let manager: Owner;

  test.beforeAll(async () => {
    manager = await openPageForNewManager();
    await logIn(page, manager, venueName);
    await page.goto(`/venues/${venueId}/rota/${shared.week}`);
    await expect(page.getByText('Sam Jones')).toBeVisible();
  });

  test.afterAll(async () => {
    await page.context().close();
    page = sharedPage;
  });

  test('within 30 seconds they are on the waiting page', async () => {
    await removeManagerAccess(manager);
    await fastForwardOnceApiIsIdle(page, 31_000);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(`You manage ${venueName}`);
  });

  test('the Rota is no longer shown', async () => {
    await expect(page.getByText('Sam Jones')).toHaveCount(0);
  });

  test('getting it back takes them to the Rota within 30 seconds', async () => {
    await giveManagerAccess(manager, kitchenId, departmentAccessLevel.view);
    await fastForwardOnceApiIsIdle(page, 31_000);
    await expect(page.getByRole('heading', { level: 2, name: /^Week of / })).toBeVisible();
    await expect(page.getByText('Sam Jones')).toBeVisible();
  });

  test('losing it again puts them back on the waiting page', async () => {
    await removeManagerAccess(manager);
    await fastForwardOnceApiIsIdle(page, 31_000);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(`You manage ${venueName}`);
  });

  test('the Back button does not bounce them to the Rota', async () => {
    await page.goBack();
    await fastForwardOnceApiIsIdle(page, 3000);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(`You manage ${venueName}`);
    await expect(page.getByText('Sam Jones')).toHaveCount(0);
  });
});

test.describe.serial('when the Owner removes a Manager from the Venue altogether', () => {
  let manager: Owner;

  test.beforeAll(async () => {
    manager = await openPageForNewManager();
  });

  test.afterAll(async () => {
    await page.context().close();
    page = sharedPage;
  });

  test('logging in lands them on the Rota', async () => {
    await page.goto('/login');
    await page.getByLabel('Email').fill(manager.email);
    await page.getByLabel('Password').fill(manager.password);
    await page.getByRole('button', { name: 'Log in' }).click();
    await expect(page.getByRole('heading', { level: 2, name: /^Week of / })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(venueName);
  });

  test("opening the Published Week shows Sam's Shift", async () => {
    await page.goto(`/venues/${venueId}/rota/${shared.week}`);
    await expect(page.getByText('Sam Jones')).toBeVisible();
  });

  test('they end on the onboarding page', async () => {
    await removeManagerFromVenue(manager, venueId);
    await fastForwardOnceApiIsIdle(page, 31_000);
    await expect(page).toHaveURL(/\/onboarding$/);
  });
});

type PublishedWeek = Awaited<ReturnType<typeof publishWeekWithSamsShift>>;

let weeksUsed = 0;

async function publishWeekWithSamsShift() {
  const week = addDays(firstWeek, 14 * weeksUsed);
  weeksUsed += 1;
  await addSpecialDay(owner, {
    venueId,
    date: addDays(week, TUESDAY),
    note: 'Quiz night',
    periods: [{ opensAt: '12:00', closesAt: '23:00' }],
  });
  const shift = await addShift(
    owner,
    { id: venueId, timeZone },
    { staffMemberId: samId, date: addDays(week, TUESDAY), startTime: '09:00', endTime: '17:00' },
  );
  await publishWeek(owner, { venueId, weekStart: week });
  return { week, nextWeek: addDays(week, 7), shiftId: shift.id };
}

async function signUpViewingManager() {
  const manager = await signUpManager({ baseURL: owner.baseURL, venueId });
  managers.push(manager);
  await giveManagerAccess(manager, kitchenId, departmentAccessLevel.view);
  return manager;
}

async function openPageForNewManager() {
  const manager = await signUpViewingManager();
  page = await openJourneyPage(browser);
  return manager;
}
