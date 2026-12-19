import { expect, type Page } from '@playwright/test';

export async function openSettings(page: Page) {
  await page.getByRole('tab', { name: 'Settings' }).click();
  await expect(page.getByRole('heading', { name: 'A usual week' })).toBeVisible();
}
