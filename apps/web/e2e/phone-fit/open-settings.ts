import { expect, type Page } from '@playwright/test';
import type { Seeded } from './setup';

export async function openSettings(page: Page, seeded: Seeded) {
  await page.goto(`/venues/${seeded.venueId}`);
  await page.getByRole('tab', { name: 'Settings' }).click();
  await expect(page.getByRole('list', { name: 'Settings' })).toBeVisible();
}

export async function openLine(page: Page, seeded: Seeded, { line, title }: { line: RegExp; title: string }) {
  await openSettings(page, seeded);
  await page.getByRole('list', { name: 'Settings' }).getByRole('button', { name: line }).click();
  await expect(page.getByRole('dialog', { name: title, exact: true })).toBeVisible();
}
