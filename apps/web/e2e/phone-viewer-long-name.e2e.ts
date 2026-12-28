import { addDays, departmentListSchema, weekStartOf } from '@rota-ready/shared';
import { expect, test, type Page } from '@playwright/test';
import { openPageIn, screenshotCloseUp } from './journey-page';
import {
  addDepartment,
  addRole,
  addShift,
  addStaffMember,
  createVenue,
  giveManagerAccess,
  publishWeek,
  putVenueOnPlan,
  signUpManager,
  signUpOwner,
  weekHeadingName,
} from './seed';

const venueName = 'The Rose & Crown';
const timeZone = 'Europe/London';
const longName = 'Bartholomew Featherstonehaugh-Cholmondeley';

test.describe.serial('The view-only phone grid with a long name', () => {
  let page: Page;
  let venueId: string;
  let thisWeek: string;

  test.beforeAll(async ({ browser, baseURL }) => {
    const owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone });
    venueId = venue.id;
    await putVenueOnPlan(venueId, 'pro');
    await addDepartment(owner, venueId, { name: 'Bar', currentDepartmentName: 'Kitchen' });
    const departments = departmentListSchema.parse(
      await (await owner.api.get(`/api/venues/${venueId}/departments`)).json(),
    );
    const kitchen = departments.find(({ name }) => name === 'Kitchen');
    if (!kitchen) {
      throw new Error('No Kitchen');
    }
    const cook = await addRole(owner, { venueId, name: 'Cook' });
    const long = await addStaffMember(owner, venueId, { name: longName, roleId: cook.id, email: 'long@example.com' });
    const today = new Date((await owner.api.get('/api/health')).headers().date ?? '');
    thisWeek = addDays(weekStartOf(today, timeZone), 7);
    await addShift(owner, venue, {
      staffMemberId: long.id,
      date: addDays(thisWeek, 1),
      startTime: '09:00',
      endTime: '17:00',
    });
    await publishWeek(owner, { venueId, weekStart: thisWeek });
    const manager = await signUpManager({ baseURL, venueId });
    await giveManagerAccess(manager, kitchen.id, 'view');
    const context = await browser.newContext({
      viewport: { width: 360, height: 740 },
      hasTouch: true,
      isMobile: true,
    });
    page = await openPageIn(context);
    await page.goto('/login');
    await page.getByLabel('Email').fill(manager.email);
    await page.getByLabel('Password').fill(manager.password);
    await page.getByRole('button', { name: 'Log in' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(venueName, { timeout: 15_000 });
  });

  test.afterAll(async () => {
    await page.context().close();
  });

  test('shows the whole name when the cut name is tapped', async () => {
    await page.goto(`/venues/${venueId}/rota/${thisWeek}`);
    const grid = page.getByRole('table', { name: 'Rota' });
    const name = grid.getByText(longName, { exact: true });
    const box = await name.boundingBox();
    expect(box?.height ?? 0).toBeLessThan(30);
    expect(await name.evaluate((line) => line.scrollWidth > line.clientWidth)).toBe(true);
    await name.tap();
    await expect(page.locator('[data-slot="popover-content"]')).toHaveText(longName);
  });

  test('opens a tapped Shift full screen, and closes it on Back without leaving the Week', async ({
    browserName,
  }, testInfo) => {
    const weekHeading = (weekStart: string) =>
      page.getByRole('heading', { level: 2, name: weekHeadingName(weekStart) });
    await page.getByRole('link', { name: 'Next Week' }).click();
    await expect(weekHeading(addDays(thisWeek, 7))).toBeVisible();
    await page.getByRole('link', { name: 'Previous Week' }).click();
    await expect(weekHeading(thisWeek)).toBeVisible();
    const week = page.url();
    await page.getByRole('button', { name: /^View .* Shift on/ }).tap();
    const shift = page.getByRole('dialog', { name: 'Shift' });
    await expect(shift).toContainText('Cook');
    expect(await shift.boundingBox()).toEqual({ x: 0, y: 0, width: 360, height: 740 });
    await screenshotCloseUp(shift, { name: 'viewer-shift', browserName, testInfo });
    await page.goBack();
    await expect(shift).toBeHidden();
    await expect(page).toHaveURL(week);
  });
});
