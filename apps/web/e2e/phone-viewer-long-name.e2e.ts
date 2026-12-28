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
  goToWeek,
  publishWeek,
  putVenueOnPlan,
  signUpManager,
  signUpOwner,
} from './seed';

const venueName = 'The Rose & Crown';
const timeZone = 'Europe/London';
const longName = 'Bartholomew Featherstonehaugh-Cholmondeley';

test.describe.serial('The view-only phone grid with a long name', () => {
  let page: Page;
  let venueId: string;
  let thisWeek: string;

  function cutName() {
    return page.getByRole('table', { name: 'Rota' }).getByText(longName, { exact: true });
  }

  function shiftDialog() {
    return page.getByRole('dialog', { name: 'Shift' });
  }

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

  test.describe('when a Manager opens the Published Week', () => {
    test.beforeAll(async () => {
      await page.goto(`/venues/${venueId}/rota/${thisWeek}`);
      await expect(cutName()).toBeVisible();
    });

    test('sees the name cut short on one line', async () => {
      const box = await cutName().boundingBox();
      expect(box?.height ?? 0).toBeLessThan(30);
      expect(await cutName().evaluate((line) => line.scrollWidth > line.clientWidth)).toBe(true);
    });

    test.describe('when they tap the cut name', () => {
      test.beforeAll(async () => {
        await cutName().tap();
      });

      test.afterAll(async () => {
        await page.keyboard.press('Escape');
      });

      test('reads the whole name', async () => {
        await expect(page.locator('[data-slot="popover-content"]')).toHaveText(longName);
      });
    });

    test.describe('when they go to the next Week and back, then tap the Shift', () => {
      let week: string;

      test.beforeAll(async () => {
        await goToWeek(page, { link: 'Next Week', weekStart: addDays(thisWeek, 7) });
        await goToWeek(page, { link: 'Previous Week', weekStart: thisWeek });
        week = page.url();
        await page.getByRole('button', { name: /^View .* Shift on/ }).tap();
      });

      test('reads its Role on the whole screen', async ({ browserName }, testInfo) => {
        await expect(shiftDialog()).toContainText('Cook');
        expect(await shiftDialog().boundingBox()).toEqual({ x: 0, y: 0, width: 360, height: 740 });
        await screenshotCloseUp(shiftDialog(), { name: 'viewer-shift', browserName, testInfo });
      });

      test.describe('when they press the Back button', () => {
        test.beforeAll(async () => {
          await expect(shiftDialog()).toContainText('Cook');
          await page.goBack();
        });

        test('closes the Shift without leaving the Week', async () => {
          await expect(shiftDialog()).toBeHidden();
          await expect(page).toHaveURL(week);
        });
      });
    });
  });
});
