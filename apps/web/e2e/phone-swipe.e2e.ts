import { addDays, departmentListSchema, weekStartOf } from '@rota-ready/shared';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { openPageIn } from './journey-page';
import {
  addDepartment,
  addRole,
  addShift,
  addStaffMember,
  createVenue,
  giveManagerAccess,
  logIn,
  publishWeek,
  putVenueOnPlan,
  signUpManager,
  signUpOwner,
  type Owner,
} from './seed';

const venueName = 'The Swan';
const timeZone = 'Europe/London';
const phone = { width: 390, height: 844 };

interface Point {
  x: number;
  y: number;
}

async function dragFinger(page: Page, { from, to }: { from: Point; to: Point }) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [from] });
  const steps = 6;
  for (let step = 1; step <= steps; step += 1) {
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x: from.x + ((to.x - from.x) * step) / steps, y: from.y + ((to.y - from.y) * step) / steps }],
    });
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach();
}

async function centreOf(target: ReturnType<Page['locator']>) {
  const box = await target.boundingBox();
  if (!box) {
    throw new Error('Nothing to swipe on');
  }
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

async function swipeAcross(page: Page, { from, sideways }: { from: Point; sideways: number }) {
  await dragFinger(page, { from, to: { x: from.x + sideways, y: from.y + 4 } });
}

test.describe.serial('Swiping the phone Rota to change Week', () => {
  let ownerContext: BrowserContext;
  let managerContext: BrowserContext | undefined;
  let page: Page;
  let owner: Owner;
  let manager: Owner;
  let venueId: string;
  let kitchenId: string;
  let thisWeek: string;
  let nextWeek: string;

  function grid(on: Page) {
    return on.getByRole('table', { name: 'Rota' });
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone });
    venueId = venue.id;
    await putVenueOnPlan(venueId, 'pro');
    await addDepartment(owner, venueId, { name: 'Bar', currentDepartmentName: 'Kitchen' });
    const departments = departmentListSchema.parse(
      await (await owner.api.get(`/api/venues/${venueId}/departments`)).json(),
    );
    kitchenId = departments.find(({ name }) => name === 'Kitchen')?.id ?? '';
    const cook = await addRole(owner, { venueId, name: 'Cook' });
    const sam = await addStaffMember(owner, venueId, { name: 'Sam Jones', roleId: cook.id, email: 'sam@example.com' });
    const today = new Date((await owner.api.get('/api/health')).headers().date ?? '');
    thisWeek = addDays(weekStartOf(today, timeZone), 7);
    nextWeek = addDays(thisWeek, 7);
    await addShift(owner, venue, {
      staffMemberId: sam.id,
      date: addDays(thisWeek, 1),
      startTime: '09:00',
      endTime: '17:00',
    });
    await addShift(owner, venue, {
      staffMemberId: sam.id,
      date: addDays(nextWeek, 1),
      startTime: '10:00',
      endTime: '18:00',
    });
    await publishWeek(owner, { venueId, weekStart: thisWeek });
    await publishWeek(owner, { venueId, weekStart: nextWeek });
    manager = await signUpManager({ baseURL, venueId });
    await giveManagerAccess(manager, kitchenId, 'view');
    ownerContext = await browser.newContext({ viewport: phone, hasTouch: true, isMobile: true });
    page = await openPageIn(ownerContext);
    await logIn(page, owner, venueName);
    await page.goto(`/venues/${venueId}/rota/${thisWeek}`);
    await expect(grid(page)).toBeVisible();
  });

  test.afterAll(async () => {
    await ownerContext.close();
    await managerContext?.close();
    await owner.api.dispose();
    await manager.api.dispose();
  });

  test('swipes left to the next Week and right back, keeping the Department, starting on a Shift', async () => {
    const shift = grid(page).getByRole('button', { name: /^Edit Sam Jones's Shift/ });
    await swipeAcross(page, { from: await centreOf(shift), sideways: -160 });
    await expect(page).toHaveURL(new RegExp(String.raw`/rota/${nextWeek}\?department=${kitchenId}$`));
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(grid(page).getByRole('button', { name: /^Edit Sam Jones's Shift.*10:00/ })).toBeVisible();
    await swipeAcross(page, {
      from: await centreOf(grid(page).getByRole('button', { name: /^Edit Sam Jones's Shift/ })),
      sideways: 160,
    });
    await expect(page).toHaveURL(new RegExp(String.raw`/rota/${thisWeek}\?department=${kitchenId}$`));
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('opens no dialog when a swipe starts on an empty day', async () => {
    const empty = grid(page)
      .getByRole('button', { name: /^Add Shift for Sam Jones/ })
      .first();
    await swipeAcross(page, { from: await centreOf(empty), sideways: -160 });
    await expect(page).toHaveURL(new RegExp(`/rota/${nextWeek}`));
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.goto(`/venues/${venueId}/rota/${thisWeek}`);
    await expect(grid(page)).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`/rota/${thisWeek}`));
  });

  test('still opens a Shift when the finger wobbles during a tap, and then ignores a swipe while that dialog is open', async () => {
    await page.evaluate(() => window.scrollTo(0, 0));
    const shift = grid(page).getByRole('button', { name: /^Edit Sam Jones's Shift.*09:00/ });
    await expect(shift).toBeVisible();
    const from = await centreOf(shift);
    const middle = await centreOf(grid(page));
    await expect(async () => {
      await dragFinger(page, { from, to: { x: from.x + 2, y: from.y } });
      await expect(page.getByRole('dialog')).toBeVisible({ timeout: 1000 });
    }).toPass();
    await swipeAcross(page, { from: middle, sideways: -160 });
    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`/rota/${thisWeek}`));
    await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('stays on the Week for a mostly vertical drag, a swipe from the screen edge and a swipe that is too short', async () => {
    const middle = await centreOf(grid(page));
    await dragFinger(page, { from: middle, to: { x: middle.x - 40, y: middle.y + 200 } });
    await dragFinger(page, { from: { x: 4, y: middle.y }, to: { x: 200, y: middle.y } });
    await dragFinger(page, { from: middle, to: { x: middle.x - 30, y: middle.y } });
    await expect(page).toHaveURL(new RegExp(`/rota/${thisWeek}`));
  });

  test('tells a screen reader which Week is showing after Next Week and after a swipe', async () => {
    const status = page.getByRole('status').filter({ hasText: 'Week of' });
    await expect(status).toHaveText(/Week of/);
    const before = await status.innerText();
    await page.getByRole('link', { name: 'Next Week' }).click();
    await expect(status).not.toHaveText(before);
    const afterLink = await status.innerText();
    await swipeAcross(page, { from: await centreOf(grid(page)), sideways: 160 });
    await expect(status).not.toHaveText(afterLink);
    await expect(status).toHaveText(before);
  });

  test('lets a Manager with Can view swipe between Weeks too', async ({ browser }) => {
    managerContext = await browser.newContext({ viewport: phone, hasTouch: true, isMobile: true });
    const viewer = await openPageIn(managerContext);
    await viewer.goto('/login');
    await viewer.getByLabel('Email').fill(manager.email);
    await viewer.getByLabel('Password').fill(manager.password);
    await viewer.getByRole('button', { name: 'Log in' }).click();
    await expect(viewer.getByRole('heading', { level: 1 })).toHaveText(venueName, { timeout: 15_000 });
    await viewer.goto(`/venues/${venueId}/rota/${thisWeek}`);
    const shift = grid(viewer).getByRole('button', { name: /^View Sam Jones's Shift/ });
    await expect(shift).toBeVisible();
    await swipeAcross(viewer, { from: await centreOf(shift), sideways: -160 });
    await expect(viewer).toHaveURL(new RegExp(`/rota/${nextWeek}`));
    await expect(viewer.getByRole('dialog')).toHaveCount(0);
    await expect(grid(viewer).getByRole('button', { name: /^View Sam Jones's Shift.*10:00/ })).toBeVisible();
    await swipeAcross(viewer, { from: await centreOf(grid(viewer)), sideways: 160 });
    await expect(viewer).toHaveURL(new RegExp(`/rota/${thisWeek}`));
  });
});
