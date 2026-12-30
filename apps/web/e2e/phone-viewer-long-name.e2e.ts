import { addDays, departmentListSchema, weekStartOf, departmentAccessLevel, plan } from '@rota-ready/shared';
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
  logIn,
  publishWeek,
  putVenueOnPlan,
  signUpManager,
  signUpOwner,
} from './seed';

const venueName = 'The Rose & Crown';
const timeZone = 'Europe/London';
const longName = 'Bartholomew Featherstonehaugh-Cholmondeley';

let page: Page;
let venueId: string;
let thisWeek: string;

test.beforeAll(async ({ browser, baseURL }) => {
  const owner = await signUpOwner(baseURL);
  const venue = await createVenue(owner, { name: venueName, timeZone });
  venueId = venue.id;
  await putVenueOnPlan(venueId, plan.pro);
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
  await giveManagerAccess(manager, kitchen.id, departmentAccessLevel.view);
  const context = await browser.newContext({
    viewport: { width: 360, height: 740 },
    hasTouch: true,
    isMobile: true,
  });
  page = await openPageIn(context);
  await logIn(page, manager, venueName);
});

test.afterAll(async () => {
  await page.context().close();
});

test.describe.serial('when a Manager taps a long name that is cut short', () => {
  test('the Published Week cuts the name short on one line', async () => {
    await page.goto(`/venues/${venueId}/rota/${thisWeek}`);
    const name = page.getByRole('table', { name: 'Rota' }).getByText(longName, { exact: true });
    const box = await name.boundingBox();
    expect(box?.height ?? 0).toBeLessThan(30);
    expect(await name.evaluate((line) => line.scrollWidth > line.clientWidth)).toBe(true);
  });

  test('tapping it shows the whole name', async () => {
    await page.getByRole('table', { name: 'Rota' }).getByText(longName, { exact: true }).tap();
    await expect(page.locator('[data-slot="popover-content"]')).toHaveText(longName);
  });
});

test.describe.serial('when a Manager taps a Shift after changing Week and back', () => {
  let week: string;

  test.beforeAll(async () => {
    await page.goto(`/venues/${venueId}/rota/${thisWeek}`);
  });

  test('Next Week moves on a Week', async () => {
    await goToWeek(page, { link: 'Next Week', weekStart: addDays(thisWeek, 7) });
    await expect(page).toHaveURL(new RegExp(addDays(thisWeek, 7)));
  });

  test('Previous Week comes back to the same Week', async () => {
    await goToWeek(page, { link: 'Previous Week', weekStart: thisWeek });
    week = page.url();
    await expect(page.getByRole('button', { name: /^View .* Shift on/ })).toBeVisible();
  });

  test('tapping the Shift shows its Role', async () => {
    await page.getByRole('button', { name: /^View .* Shift on/ }).tap();
    await expect(page.getByRole('dialog', { name: 'Shift' })).toContainText('Cook');
  });

  test('the Shift fills the whole screen', async ({ browserName }, testInfo) => {
    const shift = page.getByRole('dialog', { name: 'Shift' });
    expect(await shift.boundingBox()).toEqual({ x: 0, y: 0, width: 360, height: 740 });
    await screenshotCloseUp(shift, { name: 'viewer-shift', browserName, testInfo });
  });

  test('Back closes it without leaving the Week', async () => {
    await page.goBack();
    await expect(page.getByRole('dialog', { name: 'Shift' })).toBeHidden();
    await expect(page).toHaveURL(week);
  });
});
