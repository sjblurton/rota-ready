import { expect, type Page } from '@playwright/test';
import { asTheOwner, describeOnPhones, firstName, openStaffTab, type Seeded } from './setup';

async function openPerson(page: Page, seeded: Seeded) {
  await openStaffTab(page, seeded);
  await page
    .getByRole('list', { name: 'Staff' })
    .getByRole('button', { name: new RegExp(firstName) })
    .click();
  await expect(page.getByRole('dialog', { name: firstName })).toBeVisible();
}

async function openFromPerson(page: Page, seeded: Seeded, line: string | RegExp) {
  await openPerson(page, seeded);
  await page.getByRole('dialog', { name: firstName }).getByRole('button', { name: line }).click();
}

async function openPersonPage(page: Page, seeded: Seeded, { line, title }: { line: RegExp; title: string }) {
  await openFromPerson(page, seeded, line);
  await expect(page.getByRole('dialog', { name: title, exact: true })).toBeVisible();
}

async function openUnavailablePage(page: Page, seeded: Seeded, { line, title }: { line: RegExp; title: string }) {
  await openPersonPage(page, seeded, { line: /^Unavailable/, title: 'Unavailable' });
  await page.getByRole('dialog', { name: 'Unavailable' }).getByRole('button', { name: line }).click();
  await expect(page.getByRole('dialog', { name: title, exact: true })).toBeVisible();
}

describeOnPhones(
  asTheOwner([
    { name: 'the Staff list', open: openStaffTab },
    {
      name: 'adding a Staff Member',
      open: async (page, seeded) => {
        await openStaffTab(page, seeded);
        await page.getByRole('button', { name: 'Add a staff member' }).click();
        await expect(page.getByRole('dialog')).toBeVisible();
      },
    },
    { name: 'a Staff Member', open: openPerson },
    { name: 'Details', open: (page, seeded) => openPersonPage(page, seeded, { line: /^Details/, title: 'Details' }) },
    {
      name: "a person's Roles",
      open: (page, seeded) => openPersonPage(page, seeded, { line: /^Roles/, title: 'Roles' }),
    },
    { name: 'Hours', open: (page, seeded) => openPersonPage(page, seeded, { line: /^Hours/, title: 'Hours' }) },
    { name: 'Note', open: (page, seeded) => openPersonPage(page, seeded, { line: /^Note/, title: 'Note' }) },
    {
      name: 'Unavailable',
      open: (page, seeded) => openPersonPage(page, seeded, { line: /^Unavailable/, title: 'Unavailable' }),
    },
    {
      name: 'Unavailable on dates',
      open: (page, seeded) => openUnavailablePage(page, seeded, { line: /^On dates/, title: 'On dates' }),
    },
    {
      name: 'adding Unavailable dates',
      open: async (page, seeded) => {
        await openUnavailablePage(page, seeded, { line: /^On dates/, title: 'On dates' });
        await page.getByRole('button', { name: 'Add dates' }).click();
        await expect(page.getByRole('dialog', { name: 'Add dates' })).toBeVisible();
      },
    },
    {
      name: 'Unavailable every week',
      open: (page, seeded) => openUnavailablePage(page, seeded, { line: /^Every week/, title: 'Every week' }),
    },
    {
      name: 'adding Unavailable every week',
      open: async (page, seeded) => {
        await openUnavailablePage(page, seeded, { line: /^Every week/, title: 'Every week' });
        await page.getByRole('button', { name: 'Add every week' }).click();
        await expect(page.getByRole('dialog', { name: 'Add every week' })).toBeVisible();
      },
    },
    {
      name: 'the Staff Link',
      open: async (page, seeded) => {
        await openFromPerson(page, seeded, 'Staff Link');
        await expect(page.getByRole('dialog').getByRole('button', { name: 'Copy link' })).toBeVisible();
      },
    },
    {
      name: 'making a new Staff Link',
      open: async (page, seeded) => {
        await openFromPerson(page, seeded, 'Staff Link');
        await page.getByRole('button', { name: 'Make a new link' }).click();
        await expect(page.getByRole('alertdialog')).toBeVisible();
      },
    },
    {
      name: 'More',
      open: async (page, seeded) => {
        await openFromPerson(page, seeded, 'More');
        await expect(page.getByRole('dialog', { name: 'More' })).toBeVisible();
      },
    },
    {
      name: 'Archive a Staff Member',
      open: async (page, seeded) => {
        await openFromPerson(page, seeded, 'More');
        await page.getByRole('button', { name: `Archive ${firstName}` }).click();
        await expect(page.getByRole('alertdialog')).toBeVisible();
      },
    },
  ]),
);
