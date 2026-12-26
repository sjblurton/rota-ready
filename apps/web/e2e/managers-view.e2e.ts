import AxeBuilder from '@axe-core/playwright';
import { addDays, departmentListSchema, formatLocalDate, weekStartOf } from '@rota-ready/shared';
import { expect, test, type Page } from '@playwright/test';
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

test.describe.serial('A Manager who can view a Department', () => {
  let page: Page;
  let owner: Owner;
  let manager: Owner;
  let venueId: string;
  let barId: string;
  let kitchenId: string;
  let thisWeek: string;
  let nextWeek: string;
  let shiftId: string;
  let samId: string;
  let venue: { id: string; timeZone: string };
  let samStaffLink: string;

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    venue = await createVenue(owner, { name: venueName, timeZone });
    venueId = venue.id;
    await putVenueOnPlan(venueId, 'pro');
    const bar = await addDepartment(owner, venueId, { name: 'Bar', currentDepartmentName: 'Kitchen' });
    barId = bar.id;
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
    const today = new Date((await owner.api.get('/api/health')).headers().date ?? '');
    thisWeek = addDays(weekStartOf(today, timeZone), 7);
    nextWeek = addDays(thisWeek, 7);
    await addSpecialDay(owner, {
      venueId,
      date: addDays(thisWeek, TUESDAY),
      note: 'Quiz night',
      periods: [{ opensAt: '12:00', closesAt: '23:00' }],
    });
    const shift = await addShift(owner, venue, {
      staffMemberId: sam.id,
      date: addDays(thisWeek, 1),
      startTime: '09:00',
      endTime: '17:00',
    });
    shiftId = shift.id;
    await publishWeek(owner, { venueId, weekStart: thisWeek });
    samStaffLink = await staffLinkOf(owner, { venueId, staffMemberId: sam.id });
    manager = await signUpManager({ baseURL, venueId });
    await giveManagerAccess(manager, kitchen.id, 'view');
    page = await openJourneyPage(browser);
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo });
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
    await manager.api.dispose();
  });

  test('lands on the Rota of the Department they can view after logging in', async () => {
    await page.goto('/login');
    await page.getByLabel('Email').fill(manager.email);
    await page.getByLabel('Password').fill(manager.password);
    await page.getByRole('button', { name: 'Log in' }).click();
    await expect(page.getByRole('heading', { level: 2, name: /^Week of / })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(venueName);
  });

  test("reads Sam's Published Shift and whether Sam has confirmed, with nothing to change it", async () => {
    await page.goto(`/venues/${venueId}/rota/${thisWeek}`);
    await expect(page.getByText('Sam Jones')).toBeVisible();
    await expect(page.getByText('09:00')).toBeVisible();
    await expect(page.getByText('Not seen', { exact: true })).toBeVisible();
    await markSeenAsStaffMember(owner, { staffLink: samStaffLink, shiftId });
    await page.reload();
    await expect(page.getByText('Seen', { exact: true })).toBeVisible();
    for (const name of ['Publish', 'Send Updates', 'Copy Last Week', 'Draft with AI']) {
      await expect(page.getByRole('button', { name: new RegExp(name) })).toHaveCount(0);
    }
    await expect(page.getByRole('tab', { name: 'Staff' })).toHaveCount(0);
    await expect(page.getByRole('tab', { name: 'Settings' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /weekends and Bank Holidays/ })).toHaveCount(0);
    await expect(page.getByText('sam@example.com')).toHaveCount(0);
    await expect(page.getByText('07700 900123')).toHaveCount(0);
  });

  test("opens a day from its heading with the keyboard, to the Special Day, Sam's Role and times and nothing to change", async ({
    browserName,
  }, testInfo) => {
    const tuesday = formatLocalDate(addDays(thisWeek, TUESDAY));
    const wednesday = formatLocalDate(addDays(thisWeek, 2));
    await page.getByRole('button', { name: tuesday }).press('Enter');
    const sheet = page.getByRole('dialog', { name: tuesday });
    await expect(sheet.getByText('1 working')).toBeVisible();
    await expect(sheet.getByText('Quiz night, open 12:00–23:00')).toBeVisible();
    const working = sheet.getByRole('list', { name: 'Working' });
    await expect(working.getByRole('listitem')).toHaveText(['Sam JonesCook, 09:00–17:00']);
    await expect(sheet.getByRole('heading', { name: 'Not working' })).toHaveCount(0);
    await expect(sheet.getByRole('button', { name: /Add|Edit|Special Day/ })).toHaveCount(0);
    await screenshotCloseUp(sheet, { name: 'viewer-day-sheet', browserName, testInfo });
    await sheet.getByRole('button', { name: /^Next day/ }).press('Enter');
    const nextDay = page.getByRole('dialog', { name: wednesday });
    await expect(nextDay.getByText('Nobody has a Shift this day.')).toBeVisible();
    await nextDay.press('Escape');
    await expect(page.getByRole('button', { name: wednesday })).toBeFocused();
  });

  test('is told a Week still in Draft is not published yet', async () => {
    await page.getByRole('link', { name: 'Next Week' }).click();
    await expect(page.getByText('Not published yet', { exact: true }).first()).toBeVisible();
    await expect(page.getByText('Sam Jones')).toHaveCount(0);
    const draftDay = formatLocalDate(addDays(nextWeek, 2));
    await expect(page.getByRole('button', { name: draftDay })).toHaveCount(0);
  });

  test('sees the Week become Published within 30 seconds of the Owner publishing it, without reloading', async () => {
    await addShift(owner, venue, {
      staffMemberId: samId,
      date: addDays(nextWeek, 2),
      startTime: '10:00',
      endTime: '18:00',
    });
    await publishWeek(owner, { venueId, weekStart: nextWeek });
    await fastForwardOnceApiIsIdle(page, 31_000);
    await expect(page.getByText('Sam Jones')).toBeVisible();
    await expect(page.getByText('Not published yet', { exact: true })).toHaveCount(0);
  });

  test('gets the not-found message for a Department with No access, and is sent from Staff and Settings to the Rota', async () => {
    await page.goto(`/venues/${venueId}/rota/${nextWeek}?department=${barId}`);
    await expect(page.getByText(/couldn't find|not found/i).first()).toBeVisible();
    await page.goto(`/venues/${venueId}/staff`);
    await expect(page.getByRole('heading', { level: 2, name: /^Week of / })).toBeVisible();
    const managersRequests: string[] = [];
    page.on('request', (request) => {
      if (request.url().endsWith(`/api/venues/${venueId}/managers`)) {
        managersRequests.push(request.url());
      }
    });
    await page.goto(`/venues/${venueId}`);
    await expect(page.getByRole('heading', { level: 2, name: /^Week of / })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Managers' })).toHaveCount(0);
    expect(managersRequests).toEqual([]);
  });

  test('reads the Week on a 360 px phone as the grid, with nothing to add or edit and no hours or warnings', async () => {
    await resizeWindow(page, { width: 360, height: 740 });
    await page.goto(`/venues/${venueId}/rota/${thisWeek}`);
    const grid = page.getByRole('table', { name: 'Rota' });
    await expect(grid.getByText('Sam Jones')).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    const shift = grid.getByRole('button', { name: /^View Sam Jones's Shift on .*\. Seen$/ });
    await expect(shift).toBeVisible();
    expect((await shift.boundingBox())?.height).toBeGreaterThanOrEqual(44);
    await expect(grid.getByRole('button', { name: /Add|Edit|Remove/ })).toHaveCount(0);
    await expect(grid.getByRole('button', { name: /^Sam Jones/ })).toHaveCount(0);
    await expect(grid.getByText('Opens their weekends and Bank Holidays')).toHaveCount(0);
    await expect(grid.getByText(/hours|warning|max/i)).toHaveCount(0);
    await page.getByRole('button', { name: 'Key' }).click();
    await expect(page.getByRole('list', { name: 'Key' }).getByRole('listitem')).toHaveText([
      'Today',
      'Past day',
      'Closed: no Opening Hours that weekday, or a closed Special Day',
      'Bank Holiday',
    ]);
    await expect(page.getByRole('list', { name: 'Marks on Shift boxes' }).getByRole('listitem')).toHaveText([
      'Needs cover',
      'Not seen yet',
      "No reply: the Shift has started and it isn't marked Seen",
      'Seen',
    ]);
    await waitForAnimations(page.getByRole('main'));
    await screenshotCloseUp(page.getByRole('main'), {
      name: 'viewer-key',
      browserName: 'chromium',
      testInfo: test.info(),
    });
  });

  test('taps a Shift to read its Role and answer, and has no way to change it', async () => {
    await page.getByRole('button', { name: /^View Sam Jones's Shift/ }).click();
    const dialog = page.getByRole('dialog', { name: 'Shift' });
    await expect(dialog.getByText('Cook')).toBeVisible();
    await expect(dialog.getByText('Seen', { exact: true })).toBeVisible();
    await expect(dialog.getByRole('button', { name: /Save|Delete|Add another/ })).toHaveCount(0);
    await expect(dialog.getByRole('textbox')).toHaveCount(0);
    await dialog.getByRole('button', { name: 'Back' }).click();
    await expect(dialog).toBeHidden();
  });

  test('taps a day heading on a phone to see who is working, and goes back with the back arrow', async ({
    browserName,
  }, testInfo) => {
    const tuesday = formatLocalDate(addDays(thisWeek, TUESDAY));
    await page.getByRole('table', { name: 'Rota' }).getByRole('columnheader').nth(TUESDAY).getByRole('button').click();
    const sheet = page.getByRole('dialog', { name: tuesday });
    await expect(sheet.getByRole('list', { name: 'Working' }).getByRole('listitem')).toHaveText([
      'Sam JonesCook, 09:00–17:00',
    ]);
    await expect(sheet.getByRole('button', { name: /Add|Edit|Special Day/ })).toHaveCount(0);
    await screenshotCloseUp(sheet, { name: 'viewer-day-sheet-phone', browserName, testInfo });
    await sheet.getByRole('button', { name: 'Back' }).click();
    await expect(sheet).toBeHidden();
  });

  test('changes Week on a phone', async () => {
    await page.getByRole('link', { name: 'Next Week' }).click();
    await expect(page.getByRole('button', { name: /^View Sam Jones's Shift on .*10:00/ })).toBeVisible();
    await expect(page.getByRole('button', { name: /^View Sam Jones's Shift on .*09:00/ })).toHaveCount(0);
  });

  test('passes the accessibility check on the phone grid', async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 360, height: 740 } });
    const phonePage = await openPageIn(context);
    await phonePage.goto('/login');
    await phonePage.getByLabel('Email').fill(manager.email);
    await phonePage.getByLabel('Password').fill(manager.password);
    await phonePage.getByRole('button', { name: 'Log in' }).click();
    await expect(phonePage.getByRole('heading', { level: 1 })).toHaveText(venueName, { timeout: 15_000 });
    await phonePage.goto(`/venues/${venueId}/rota/${thisWeek}`);
    await expect(phonePage.getByRole('table', { name: 'Rota' }).getByText('Sam Jones')).toBeVisible();
    const { violations } = await new AxeBuilder({ page: phonePage })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
      .analyze();
    expect(
      violations
        .filter(({ impact }) => impact === 'serious' || impact === 'critical')
        .map(({ id, nodes }) => `${id}: ${nodes.map(({ html }) => html).join(' | ')}`),
    ).toEqual([]);
    await context.close();
  });

  test('is sent to the waiting page within 30 seconds of losing access, and no longer shown the Rota', async () => {
    await page.goto(`/venues/${venueId}/rota/${thisWeek}`);
    await expect(page.getByText('Sam Jones')).toBeVisible();
    await removeManagerAccess(manager);
    await fastForwardOnceApiIsIdle(page, 31_000);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(`You manage ${venueName}`);
    await expect(page.getByText('Sam Jones')).toHaveCount(0);
  });

  test('is taken from the waiting page to the Rota within 30 seconds of being given access', async () => {
    await giveManagerAccess(manager, kitchenId, 'view');
    await fastForwardOnceApiIsIdle(page, 31_000);
    await expect(page.getByRole('heading', { level: 2, name: /^Week of / })).toBeVisible();
    await expect(page.getByText('Sam Jones')).toBeVisible();
  });

  test('is not bounced between the Rota and the waiting page by the Back button', async () => {
    await removeManagerAccess(manager);
    await fastForwardOnceApiIsIdle(page, 31_000);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(`You manage ${venueName}`);
    await page.goBack();
    await fastForwardOnceApiIsIdle(page, 3000);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(`You manage ${venueName}`);
    await expect(page.getByText('Sam Jones')).toHaveCount(0);
  });

  test('ends on the onboarding page when removed from the Venue altogether', async () => {
    await giveManagerAccess(manager, kitchenId, 'view');
    await page.goto(`/venues/${venueId}/rota/${thisWeek}`);
    await expect(page.getByText('Sam Jones')).toBeVisible();
    await removeManagerFromVenue(manager, venueId);
    await fastForwardOnceApiIsIdle(page, 31_000);
    await expect(page).toHaveURL(/\/onboarding$/);
  });
});
