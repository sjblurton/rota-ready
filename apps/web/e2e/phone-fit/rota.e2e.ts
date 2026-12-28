import { formatLocalDate } from '@rota-ready/shared';
import { expect, type Page } from '@playwright/test';
import { asTheOwner, describeOnPhones, firstName, longName, openRota, type Seeded } from './setup';

async function openEditShift(page: Page, seeded: Seeded) {
  await openRota(page, seeded);
  await page
    .getByRole('button', { name: new RegExp(`^Edit ${firstName}'s Shift on`) })
    .first()
    .click();
  await expect(page.getByRole('dialog', { name: 'Edit Shift' })).toBeVisible();
}

describeOnPhones(
  asTheOwner([
    { name: 'the Rota', open: (page, seeded) => openRota(page, seeded) },
    {
      name: 'Add Shift',
      open: async (page, seeded) => {
        await openRota(page, seeded);
        await page
          .getByRole('button', { name: `Add Shift for ${longName}, ${formatLocalDate(seeded.draftWeek)}` })
          .click();
        await expect(page.getByRole('dialog', { name: 'Add a Shift' })).toBeVisible();
      },
    },
    { name: 'Edit Shift', open: openEditShift },
    {
      name: 'Delete Shift',
      open: async (page, seeded) => {
        await openEditShift(page, seeded);
        await page.getByRole('button', { name: 'Delete Shift' }).click();
        await expect(page.getByRole('alertdialog')).toBeVisible();
      },
    },
    {
      name: 'the day sheet',
      open: async (page, seeded) => {
        await openRota(page, seeded);
        await page.getByRole('table', { name: 'Rota' }).getByRole('columnheader').nth(1).getByRole('button').click();
        await expect(page.getByRole('dialog').getByRole('list', { name: 'Working', exact: true })).toBeVisible();
      },
    },
    {
      name: 'Compare',
      open: async (page, seeded) => {
        await openRota(page, seeded);
        await page.getByRole('button', { name: 'Compare' }).click();
        const compared = page.getByRole('dialog').getByRole('list', { name: 'Staff Members compared' });
        await expect(compared).toBeVisible();
      },
    },
    {
      name: "a Staff Member's panel",
      open: async (page, seeded) => {
        await openRota(page, seeded);
        await page.getByRole('button', { name: new RegExp(`^${firstName}`) }).click();
        const panel = page.getByRole('dialog', { name: firstName });
        await expect(panel.getByRole('heading', { name: 'This Week' })).toBeVisible();
      },
    },
  ]),
);
