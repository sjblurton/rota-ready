import { formatLocalDate } from '@rota-ready/shared';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { screenshotStep, waitForAnimations } from '../journey-page';
import { type Owner } from '../seed';
import { setUpPhoneRota, type PhoneRota, day, phone360, phone390, longNames } from './setup';
import { resizeWindow } from '../resize-window';

test.describe.serial('The phone Rota', () => {
  let context: BrowserContext;
  let page: Page;
  let owner: Owner;
  let draftWeek: string;
  let grid: PhoneRota['grid'];
  let openWeek: PhoneRota['openWeek'];
  let sidewaysScroll: PhoneRota['sidewaysScroll'];

  async function resizeAcrossTheBreakpoint(size: { width: number; height: number }) {
    await page.evaluate(() => {
      delete document.documentElement.dataset.breakpointCrossed;
      matchMedia('(min-width: 1024px)').addEventListener(
        'change',
        () => (document.documentElement.dataset.breakpointCrossed = ''),
        { once: true },
      );
    });
    await resizeWindow(page, size);
    await expect(page.locator('html')).toHaveAttribute('data-breakpoint-crossed', '');
    await page.clock.runFor(1000);
  }

  async function tableScrollsSideways() {
    return grid().evaluate((table) => {
      const container = table.parentElement;
      return container !== null && container.scrollWidth > container.clientWidth;
    });
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    ({ context, page, owner, draftWeek, grid, openWeek, sidewaysScroll } = await setUpPhoneRota(browser, baseURL));
  });

  test.afterAll(async () => {
    await context.close();
    await owner.api.dispose();
  });

  for (const size of [phone360, { width: 834, height: 1112 }]) {
    test(`keeps Edit Shift with an Unavailable notice on the screen at ${size.width} px`, async ({
      browserName,
    }, testInfo) => {
      await resizeWindow(page, size.width === 360 ? { width: 360, height: 740 } : size);
      await openWeek(draftWeek);
      const saturdayDate = day(draftWeek, 5);
      await grid()
        .getByRole('button', {
          name: new RegExp(`^Edit ${longNames[5] ?? ''}'s Shift on ${formatLocalDate(saturdayDate)}`),
        })
        .click();
      const edit = page.getByRole('dialog', { name: 'Edit Shift' });
      await expect(edit).toContainText('is Unavailable');
      await screenshotStep(page, { browserName, testInfo, name: `edit-shift-${size.width}` });
      const viewport = page.viewportSize();
      const box = await edit.boundingBox();
      expect(box?.y).toBeGreaterThanOrEqual(0);
      expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual((viewport?.height ?? 0) + 1);
      const save = await edit.getByRole('button', { name: 'Save changes' }).boundingBox();
      expect((save?.y ?? 0) + (save?.height ?? 0)).toBeLessThanOrEqual((viewport?.height ?? 0) + 1);
      await page.keyboard.press('Escape');
      await resizeWindow(page, phone390);
    });
  }

  test('keeps an open Shift dialog and what was typed when the window crosses 1024 px', async () => {
    await resizeWindow(page, { width: 800, height: 900 });
    await openWeek(draftWeek);
    await grid()
      .getByRole('button', { name: new RegExp(`^Edit ${longNames[0] ?? ''}'s Shift on`) })
      .first()
      .click();
    const edit = page.getByRole('dialog', { name: 'Edit Shift' });
    await edit.getByLabel('Notes (optional)').fill('Typed before the swap');
    await resizeAcrossTheBreakpoint({ width: 1280, height: 900 });
    await expect(edit).toBeVisible();
    await expect(edit.getByLabel('Notes (optional)')).toHaveValue('Typed before the swap');
    await page.keyboard.press('Escape');
    await expect(page.getByRole('combobox', { name: 'Departments' })).toHaveCount(0);
    await resizeWindow(page, phone390);
    await expect(page.getByRole('combobox', { name: 'Departments' })).toBeVisible();
  });

  test('keeps every Edit Shift button inside the dialog on a tablet held upright', async () => {
    await resizeWindow(page, { width: 834, height: 1112 });
    await openWeek(draftWeek);
    await grid()
      .getByRole('button', { name: new RegExp(`^Edit ${longNames[2] ?? ''}'s Shift on`) })
      .click();
    const dialog = page.getByRole('dialog', { name: 'Edit Shift' });
    await expect(dialog).toBeVisible();
    await waitForAnimations(dialog);
    const box = await dialog.boundingBox();
    const buttons = dialog.getByRole('button');
    for (let index = 0; index < (await buttons.count()); index++) {
      const button = await buttons.nth(index).boundingBox();
      expect((button?.x ?? 0) + (button?.width ?? 0)).toBeLessThanOrEqual((box?.x ?? 0) + (box?.width ?? 0) + 1);
    }
    await page.keyboard.press('Escape');
    await resizeWindow(page, phone390);
  });

  test('keeps the page, not just the grid, when the window crosses 1024 px with several Departments', async () => {
    await resizeWindow(page, phone390);
    await openWeek(draftWeek);
    const departmentPanel = page.getByRole('tabpanel').last();
    await departmentPanel.evaluate((panel) => {
      panel.dataset.kept = 'yes';
    });
    await resizeWindow(page, { width: 1280, height: 720 });
    await expect(page.getByRole('tablist', { name: 'Departments' })).toBeVisible();
    await expect(departmentPanel).toHaveAttribute('data-kept', 'yes');
    await resizeWindow(page, phone390);
    await expect(page.getByRole('combobox', { name: 'Departments' })).toBeVisible();
    await expect(departmentPanel).toHaveAttribute('data-kept', 'yes');
  });

  test('keeps an open dialog when a full-page screenshot is taken on a computer', async () => {
    await resizeWindow(page, { width: 1280, height: 720 });
    await openWeek(draftWeek);
    await grid()
      .getByRole('button', { name: new RegExp(`^Add Shift for ${longNames[3] ?? ''}`) })
      .first()
      .click();
    await expect(page.getByRole('dialog', { name: 'Add a Shift' })).toBeVisible();
    await page.screenshot({ fullPage: true });
    await expect(page.getByRole('dialog', { name: 'Add a Shift' })).toBeVisible();
    await page.keyboard.press('Escape');
    await resizeWindow(page, phone390);
  });

  test('keeps an open Remove from this Rota confirmation when the window crosses 1024 px', async () => {
    await resizeWindow(page, { width: 800, height: 900 });
    await openWeek(draftWeek);
    await grid()
      .getByRole('button', { name: new RegExp(`^${longNames[2] ?? ''}`) })
      .click();
    await page.getByRole('button', { name: 'Remove from this Week' }).click();
    const confirmation = page.getByRole('alertdialog');
    await expect(confirmation).toBeVisible();
    await resizeAcrossTheBreakpoint({ width: 1280, height: 900 });
    await expect(confirmation).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(confirmation).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(page.getByRole('tablist', { name: 'Departments' })).toBeVisible();
    await resizeWindow(page, phone390);
    await expect(page.getByRole('combobox', { name: 'Departments' })).toBeVisible();
  });

  test('keeps the computer grid, with its tabs, on a computer and a tablet held sideways, and the phone grid on a tablet held upright', async () => {
    for (const [size, computer] of [
      [{ width: 1280, height: 720 }, true],
      [{ width: 1194, height: 834 }, true],
      [{ width: 1024, height: 768 }, true],
      [{ width: 834, height: 1194 }, false],
    ] as const) {
      await resizeWindow(page, size);
      await openWeek(draftWeek);
      await expect(page.getByRole('tablist', { name: 'Departments' })).toHaveCount(computer ? 1 : 0);
      await expect(grid().getByRole('columnheader')).toHaveCount(computer ? 8 : 7);
      expect(await sidewaysScroll()).toBeLessThanOrEqual(0);
      expect(computer && (await tableScrollsSideways())).toBe(false);
    }
  });
});
