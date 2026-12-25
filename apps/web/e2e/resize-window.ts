import { expect, type Page } from '@playwright/test';

const COMPUTER_LAYOUT_MIN_WIDTH_PX = 1024;

export async function resizeWindow(page: Page, size: { width: number; height: number }) {
  const layout = size.width >= COMPUTER_LAYOUT_MIN_WIDTH_PX ? 'computer' : 'phone';
  await page.evaluate(() => {
    delete document.documentElement.dataset.layoutHeld;
  });
  await page.setViewportSize(size);
  const appliesTheSize = [':root:not([data-layout])', `:root[data-layout="${layout}"]`, ':root[data-layout-held]'];
  await expect(page.locator(appliesTheSize.join(', '))).toBeAttached();
}
