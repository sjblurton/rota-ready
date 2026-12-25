import { expect, type Page } from '@playwright/test';
import { changeShift } from '../seed';
import { asTheOwner, describeOnPhones, openRota, type Seeded } from './setup';

async function openMore(page: Page, seeded: Seeded) {
  await openRota(page, seeded);
  await page.getByRole('button', { name: 'More' }).click();
  await expect(page.getByRole('dialog', { name: 'More' })).toBeVisible();
}

describeOnPhones(
  asTheOwner([
    { name: 'More', open: openMore },
    {
      name: 'Add someone to the Rota',
      open: async (page, seeded) => {
        await openMore(page, seeded);
        await page.getByRole('button', { name: 'Add someone to the Rota' }).click();
        await expect(page.getByRole('dialog', { name: 'Add someone to the Rota' })).toBeVisible();
      },
    },
    {
      name: 'a new Staff Member from the Rota',
      open: async (page, seeded) => {
        await openMore(page, seeded);
        await page.getByRole('button', { name: 'Add someone to the Rota' }).click();
        await page.getByRole('button', { name: 'Add a new Staff Member' }).click();
        await expect(page.getByRole('dialog', { name: 'Add a new Staff Member' })).toBeVisible();
      },
    },
    {
      name: 'Draft with AI',
      open: async (page, seeded) => {
        await openMore(page, seeded);
        await page.getByRole('button', { name: 'Draft with AI' }).click();
        await expect(page.getByRole('heading', { name: 'Draft with AI' })).toBeVisible();
      },
    },
    {
      name: 'the Publish confirmation',
      open: async (page, seeded) => {
        await openRota(page, seeded);
        await page.getByRole('button', { name: 'Publish' }).click();
        await expect(page.getByRole('alertdialog').getByRole('button', { name: 'Publish' })).toBeEnabled();
      },
    },
    { name: 'a Published Week', open: (page, seeded) => openRota(page, seeded, seeded.publishedWeek) },
    {
      name: 'Send Updates',
      open: async (page, seeded, owner) => {
        await changeShift(owner, {
          venueId: seeded.venueId,
          shift: seeded.publishedShift,
          changes: { endsAt: new Date(Date.parse(seeded.publishedShift.endsAt) + 3_600_000).toISOString() },
        });
        await openRota(page, seeded, seeded.publishedWeek);
        await page.getByRole('button', { name: 'Send Updates' }).click();
        await expect(page.getByRole('alertdialog')).toBeVisible();
      },
    },
    {
      name: 'the header menu',
      open: async (page, seeded) => {
        await openRota(page, seeded);
        await page.getByRole('banner').getByRole('button', { name: 'Menu' }).click();
        await expect(page.getByRole('menu')).toBeVisible();
      },
    },
  ]),
);
