import { expect, type Page } from '@playwright/test';

export const helpTasks = [
  'set-up-your-venue',
  'add-your-staff',
  'build-a-week',
  'copy-last-week',
  'publish-and-send-staff-links',
  'see-whos-confirmed',
  'change-a-published-week',
  'draft-a-week-with-ai',
  'put-your-shifts-on-your-phone',
];

export async function openPath(page: Page, path: string) {
  await page.goto(path);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
}

export async function openHelpTask(page: Page, slug: string) {
  await openPath(page, `/help/${slug}`);
  await expect(page.getByRole('main').getByRole('img').first()).toBeVisible();
  await expect.poll(() => page.evaluate(() => [...document.images].every((image) => image.complete))).toBe(true);
}
