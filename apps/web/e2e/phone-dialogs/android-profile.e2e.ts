import { expect, test, type BrowserContext, type Locator, type Page } from '@playwright/test';
import { addDays, formatLocalDate, plan } from '@rota-ready/shared';
import { openPageIn } from '../journey-page';
import {
  addRole,
  addShift,
  addStaffMember,
  createVenue,
  logIn,
  putVenueOnPlan,
  setOpeningHours,
  signUpOwner,
  thisWeekShownTo,
  type Owner,
} from '../seed';

const venueName = 'The Rose & Crown';
const androidPhone = {
  viewport: { width: 412, height: 915 },
  deviceScaleFactor: 2.625,
  isMobile: true,
  hasTouch: true,
  userAgent:
    'Mozilla/5.0 (Linux; Android 16; SM-A356B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Mobile Safari/537.36',
};
const buttonBarMinimumHeight = 44;
const shortScreenHeight = 360;

async function expectFillsTheScreen(dialog: Locator) {
  const { width, height } = androidPhone.viewport;
  await expect.poll(() => dialog.boundingBox()).toEqual({ x: 0, y: 0, width, height });
}

async function expectButtonBarAtTheBottom(dialog: Locator) {
  const buttons = dialog.locator('[data-slot$="dialog-footer"] button, [data-slot$="dialog-footer"] a');
  await expect(buttons.first()).toBeVisible();
  const boxes = await Promise.all((await buttons.all()).map((button) => button.boundingBox()));
  for (const box of boxes) {
    expect(box?.height).toBeGreaterThanOrEqual(buttonBarMinimumHeight);
  }
  const lowestEdge = Math.max(...boxes.map((box) => (box?.y ?? 0) + (box?.height ?? 0)));
  expect(lowestEdge).toBeGreaterThan(androidPhone.viewport.height - 80);
}

function scrolledBy(dialog: Locator) {
  return dialog.evaluate((element) =>
    Math.max(...Array.from(element.querySelectorAll('*'), (child) => (child as HTMLElement).scrollTop)),
  );
}

test.describe.serial('Every dialog on an Android phone', () => {
  let context: BrowserContext;
  let page: Page;
  let owner: Owner;
  let venueId: string;
  let rotaUrl: string;
  let shiftDay: string;

  async function dragUp(dialog: Locator) {
    await expect.poll(async () => (await dialog.boundingBox())?.height).toBe(shortScreenHeight);
    const box = await dialog.boundingBox();
    const client = await context.newCDPSession(page);
    const x = (box?.x ?? 0) + (box?.width ?? 0) / 2;
    const startY = (box?.y ?? 0) + (box?.height ?? 0) * 0.7;
    await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y: startY }] });
    for (const step of [20, 60, 100, 140, 180, 220]) {
      await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: startY - step }] });
    }
    await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  }

  async function closeWithEscape() {
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(page.getByRole('alertdialog')).toBeHidden();
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone: 'Europe/London' });
    venueId = venue.id;
    await setOpeningHours(owner, venueId, {
      weekdays: [1, 2, 3, 4, 5, 6],
      periods: [{ opensAt: '11:00', closesAt: '23:00' }],
    });
    const floor = await addRole(owner, { venueId, name: 'Floor' });
    const sam = await addStaffMember(owner, venueId, { name: 'Sam Jones', roleId: floor.id, email: 'sam@example.com' });
    await putVenueOnPlan(venueId, plan.preview);
    context = await browser.newContext(androidPhone);
    page = await openPageIn(context);
    await logIn(page, owner, venueName);
    const thisWeek = await thisWeekShownTo(page, venueId);
    const plannedWeek = addDays(thisWeek, 14);
    shiftDay = addDays(plannedWeek, 1);
    rotaUrl = `/venues/${venueId}/rota/${plannedWeek}`;
    await addShift(owner, venue, { staffMemberId: sam.id, date: shiftDay, startTime: '12:00', endTime: '18:00' });
    await page.addStyleTag({ content: 'html { font-size: 125%; }' });
  });

  test.beforeEach(async () => {
    await page.goto(rotaUrl);
    await page.addStyleTag({ content: 'html { font-size: 125%; }' });
  });

  test.afterEach(async () => {
    await closeWithEscape().catch(() => undefined);
  });

  test.afterAll(async () => {
    await context.close();
    await owner.api.dispose();
  });

  test('Add Shift fills the screen', async () => {
    await page
      .getByRole('button', { name: /^Add Shift for Sam Jones/ })
      .first()
      .click();
    const dialog = page.getByRole('dialog', { name: 'Add a Shift' });
    await expectFillsTheScreen(dialog);
    await expectButtonBarAtTheBottom(dialog);
  });

  test('Edit Shift fills the screen', async () => {
    await page
      .getByRole('button', { name: `Edit Sam Jones's Shift on ${formatLocalDate(shiftDay)}, 12:00–18:00` })
      .click();
    const dialog = page.getByRole('dialog');
    await expectFillsTheScreen(dialog);
    await expectButtonBarAtTheBottom(dialog);
  });

  test('Edit Shift keeps its phone layout when the screen turns past 1024 px with it open', async () => {
    await page.setViewportSize({ width: 820, height: 1180 });
    await page
      .getByRole('button', { name: `Edit Sam Jones's Shift on ${formatLocalDate(shiftDay)}, 12:00–18:00` })
      .click();
    const dialog = page.getByRole('dialog');
    await expect.poll(() => dialog.boundingBox()).toEqual({ x: 0, y: 0, width: 820, height: 1180 });
    await page.setViewportSize({ width: 1180, height: 820 });
    await expect.poll(() => dialog.boundingBox()).toEqual({ x: 0, y: 0, width: 1180, height: 820 });
    const footer = dialog.locator('[data-slot$="dialog-footer"]');
    await expect(footer).toHaveCSS('position', 'sticky');
    const boxes = await Promise.all((await footer.getByRole('button').all()).map((button) => button.boundingBox()));
    for (const box of boxes) {
      expect(box?.height).toBeGreaterThanOrEqual(buttonBarMinimumHeight);
    }
    await page.setViewportSize(androidPhone.viewport);
  });

  test('the Publish confirmation is a small box with its buttons side by side', async () => {
    await page.getByRole('button', { name: 'Publish' }).click();
    const dialog = page.getByRole('alertdialog');
    await expect(dialog).toBeVisible();
    await expect.poll(async () => (await dialog.boundingBox())?.width).toBeLessThanOrEqual(340);
    const box = await dialog.boundingBox();
    expect(box?.height).toBeLessThan(androidPhone.viewport.height);
  });

  test.describe('on the Settings tab', () => {
    test.beforeEach(async () => {
      await page.goto(`/venues/${venueId}`);
      await page.getByRole('tab', { name: 'Settings' }).click();
      await page.addStyleTag({ content: 'html { font-size: 125%; }' });
    });

    test('Manage Roles fills the screen', async () => {
      await page.getByRole('button', { name: 'Manage Roles' }).click();
      await expectFillsTheScreen(page.getByRole('dialog'));
    });

    test('Upgrade to Pro fills the screen', async () => {
      await page.getByRole('banner').getByRole('button', { name: 'Upgrade to Pro' }).click();
      const dialog = page.getByRole('dialog');
      await expectFillsTheScreen(dialog);
      await expectButtonBarAtTheBottom(dialog);
      await dialog.locator('[data-slot$="dialog-footer"]').getByRole('button', { name: 'Close' }).click();
      await expect(dialog).toBeHidden();
    });

    test('Opening Hours scroll with a thumb on a short screen, and Save stays reachable', async () => {
      await page
        .getByRole('button', { name: /^Edit Monday's Opening Hours/ })
        .first()
        .click();
      const dialog = page.getByRole('dialog');
      await expectFillsTheScreen(dialog);
      await page.setViewportSize({ width: androidPhone.viewport.width, height: shortScreenHeight });
      await dragUp(dialog);
      await expect.poll(() => scrolledBy(dialog)).toBeGreaterThan(0);
      await expect(dialog.getByRole('button', { name: /^Save/ })).toBeInViewport();
      await page.setViewportSize(androidPhone.viewport);
    });

    test('Special Days scroll with a thumb on a short screen, and Save stays reachable', async () => {
      await page.getByRole('button', { name: 'Add Special Day' }).click();
      const dialog = page.getByRole('dialog');
      await expectFillsTheScreen(dialog);
      await page.setViewportSize({ width: androidPhone.viewport.width, height: shortScreenHeight });
      await dragUp(dialog);
      await expect.poll(() => scrolledBy(dialog)).toBeGreaterThan(0);
      await expect(dialog.locator('[data-slot$="dialog-footer"] button').last()).toBeInViewport();
      await page.setViewportSize(androidPhone.viewport);
    });
  });
});
