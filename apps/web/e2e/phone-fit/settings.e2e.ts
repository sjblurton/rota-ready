import { expect, type Page } from '@playwright/test';
import { signUpManager } from '../seed';
import { openLine, openSettings } from './open-settings';
import { asTheOwner, describeOnPhones, type Seeded } from './setup';

const departments = { line: /^Departments/, title: 'Departments' };
const roles = { line: /^Roles/, title: 'Roles' };

async function openMergeChoice(page: Page, seeded: Seeded) {
  await openLine(page, seeded, roles);
  await page.getByRole('button', { name: /^Chef de partie/ }).click();
  await page.getByRole('button', { name: 'Merge into another Role' }).click();
  await expect(page.getByRole('dialog', { name: 'Merge Chef de partie and grill' })).toBeVisible();
}

describeOnPhones(
  asTheOwner([
    { name: 'Settings', open: openSettings },
    {
      name: 'Venue name',
      open: (page, seeded) => openLine(page, seeded, { line: /^Venue name/, title: 'Venue name' }),
    },
    { name: 'Staff app', open: (page, seeded) => openLine(page, seeded, { line: /^Staff app/, title: 'Staff app' }) },
    { name: 'Departments', open: (page, seeded) => openLine(page, seeded, departments) },
    {
      name: 'a Department',
      open: async (page, seeded) => {
        await openLine(page, seeded, departments);
        await page.getByRole('button', { name: 'Front of house and the long bar' }).click();
        await expect(page.getByRole('dialog', { name: 'Front of house and the long bar' })).toBeVisible();
      },
    },
    {
      name: 'Add a Department',
      open: async (page, seeded) => {
        await openLine(page, seeded, departments);
        await page.getByRole('button', { name: 'Add a Department' }).click();
        await expect(page.getByRole('dialog', { name: 'Add a Department' })).toBeVisible();
      },
    },
    { name: 'Roles', open: (page, seeded) => openLine(page, seeded, roles) },
    {
      name: 'a Role',
      open: async (page, seeded) => {
        await openLine(page, seeded, roles);
        await page.getByRole('button', { name: /^Chef de partie/ }).click();
        await expect(page.getByRole('dialog', { name: 'Chef de partie and grill' })).toBeVisible();
      },
    },
    {
      name: 'the choice of Role to merge into',
      open: async (page, seeded) => {
        await openMergeChoice(page, seeded);
      },
    },
    {
      name: 'the question before a merge',
      open: async (page, seeded) => {
        await openMergeChoice(page, seeded);
        await page.getByLabel('Merge Chef de partie and grill into').selectOption('Waiter');
        await page.getByRole('button', { name: 'Merge', exact: true }).click();
        await expect(page.getByRole('alertdialog')).toBeVisible();
      },
    },
    {
      name: 'Add a Role',
      open: async (page, seeded) => {
        await openLine(page, seeded, roles);
        await page.getByRole('button', { name: 'Add a Role' }).click();
        await expect(page.getByRole('dialog', { name: 'Add a Role' })).toBeVisible();
      },
    },
    { name: 'Managers', open: (page, seeded) => openLine(page, seeded, { line: /^Managers/, title: 'Managers' }) },
    {
      name: 'a Manager',
      open: async (page, seeded, owner) => {
        const manager = await signUpManager({ baseURL: owner.baseURL, venueId: seeded.venueId });
        await openLine(page, seeded, { line: /^Managers/, title: 'Managers' });
        await page.getByRole('button', { name: manager.email }).click();
        await expect(page.getByRole('dialog', { name: manager.email })).toBeVisible();
      },
    },
  ]),
);
