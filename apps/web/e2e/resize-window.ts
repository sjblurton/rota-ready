import { expect, type Page } from '@playwright/test';

const COMPUTER_LAYOUT_MIN_WIDTH_PX = 1024;

type Size = { width: number; height: number };

export async function expectLayoutToFit(page: Page, size: Size) {
  const layout = size.width >= COMPUTER_LAYOUT_MIN_WIDTH_PX ? 'computer' : 'phone';
  const appliesTheSize = [':root:not([data-layout])', `:root[data-layout="${layout}"]`, ':root[data-layout-held]'];
  await expect(page.locator(appliesTheSize.join(', '))).toBeAttached();
}

export async function resizeWindow(page: Page, size: Size) {
  await page.evaluate(() => {
    delete document.documentElement.dataset.layoutHeld;
  });
  await page.setViewportSize(size);
  await expectLayoutToFit(page, size);
}
