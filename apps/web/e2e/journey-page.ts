import { basename } from 'node:path';
import { expect, type Browser, type Locator, type Page, type TestInfo } from '@playwright/test';

export async function openJourneyPage(browser: Browser) {
  const page = await browser.newPage();
  if (browser.browserType().name() === 'chromium') {
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  }
  await page.clock.install();
  return page;
}

function screenshotStem(browserName: string, testInfo: TestInfo) {
  const dir = process.env.E2E_SCREENSHOTS;
  if (!dir) return undefined;
  const journey = basename(testInfo.file, '.e2e.ts');
  const step = String(testInfo.line).padStart(4, '0');
  const slug = testInfo.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return `${dir}/${journey}-${step}-${browserName}-${slug}`;
}

export async function screenshotStep(page: Page, browserName: string, testInfo: TestInfo) {
  const stem = screenshotStem(browserName, testInfo);
  if (!stem) return;
  await page.screenshot({ path: `${stem}.png`, fullPage: true });
}

export async function screenshotCloseUp(element: Locator, name: string, browserName: string, testInfo: TestInfo) {
  const stem = screenshotStem(browserName, testInfo);
  if (!stem) return;
  await element.screenshot({ path: `${stem}-close-up-${name}.png` });
}

export function calendarOf(page: Page) {
  return page.getByRole('dialog').filter({ has: page.getByRole('grid') });
}

export function dayLabelOf(localDate: string) {
  const date = new Date(`${localDate}T12:00:00Z`);
  const part = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', ...options }).format(date);
  return new RegExp(`${part({ weekday: 'long' })}, ${part({ day: 'numeric' })} ${part({ month: 'long' })} ${part({ year: 'numeric' })}`);
}

async function showMonthOf(calendar: Locator, localDate: string) {
  const shown = new Date(`1 ${await calendar.getByRole('grid').getAttribute('aria-label')} UTC`);
  const target = new Date(`${localDate}T00:00:00Z`);
  const months =
    (target.getUTCFullYear() - shown.getUTCFullYear()) * 12 + target.getUTCMonth() - shown.getUTCMonth();
  const step = calendar.getByRole('button', { name: months > 0 ? /next month/i : /previous month/i });
  for (let i = 0; i < Math.abs(months); i++) await step.click();
}

export async function pickDate(datePicker: Locator, localDate: string) {
  const calendar = calendarOf(datePicker.page());
  await datePicker.click();
  await showMonthOf(calendar, localDate);
  await calendar.getByRole('button', { name: dayLabelOf(localDate) }).click();
  await expect(calendar).toHaveCount(0);
}
