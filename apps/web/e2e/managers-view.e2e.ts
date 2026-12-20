import { addDays, departmentListSchema, weekStartOf } from '@rota-ready/shared';
import { expect, test, type Page } from '@playwright/test';
import { fastForwardOnceApiIsIdle, openJourneyPage, screenshotStep } from './journey-page';
import {
  addDepartment,
  addRole,
  addShift,
  addStaffMember,
  createVenue,
  giveManagerAccess,
  publishWeek,
  putVenueOnPlan,
  removeManagerAccess,
  removeManagerFromVenue,
  respondAsStaffMember,
  signUpManager,
  signUpOwner,
  staffLinkOf,
  type Owner,
} from './seed';

const venueName = 'The Rose & Crown';
const timeZone = 'Europe/London';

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
    await expect(page.getByText('Pending')).toBeVisible();
    await respondAsStaffMember(owner, { staffLink: samStaffLink, shiftId, response: { response: 'confirmed' } });
    await page.reload();
    await expect(page.getByText('Confirmed')).toBeVisible();
    for (const name of ['Publish', 'Send Updates', 'Copy Last Week', 'Draft with AI']) {
      await expect(page.getByRole('button', { name: new RegExp(name) })).toHaveCount(0);
    }
    await expect(page.getByRole('tab', { name: 'Staff' })).toHaveCount(0);
    await expect(page.getByRole('tab', { name: 'Settings' })).toHaveCount(0);
    await expect(page.getByText('sam@example.com')).toHaveCount(0);
    await expect(page.getByText('07700 900123')).toHaveCount(0);
  });

  test('is told a Week still in Draft is not published yet', async () => {
    await page.getByRole('link', { name: 'Next Week' }).click();
    await expect(page.getByText('Not published yet', { exact: true }).first()).toBeVisible();
    await expect(page.getByText('Sam Jones')).toHaveCount(0);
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

  test('reads the Rota on a phone without sideways scrolling', async () => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`/venues/${venueId}/rota/${thisWeek}`);
    await expect(page.getByText('Sam Jones')).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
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
