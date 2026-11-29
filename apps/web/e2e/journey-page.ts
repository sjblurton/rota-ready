import { basename } from 'node:path';
import type { Browser, Page, TestInfo } from '@playwright/test';

export async function openJourneyPage(browser: Browser) {
  const page = await browser.newPage();
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.clock.install();
  return page;
}

export async function screenshotStep(page: Page, browserName: string, testInfo: TestInfo) {
  const dir = process.env.E2E_SCREENSHOTS;
  if (!dir) return;
  const journey = basename(testInfo.file, '.e2e.ts');
  const step = String(testInfo.line).padStart(4, '0');
  const slug = testInfo.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  await page.screenshot({
    path: `${dir}/${journey}-${step}-${browserName}-${slug}.png`,
    fullPage: true,
  });
}
