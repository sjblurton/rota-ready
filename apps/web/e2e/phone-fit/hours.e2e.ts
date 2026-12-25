import { expect } from '@playwright/test';
import { openLine } from './open-settings';
import { asTheOwner, describeOnPhones } from './setup';

const openingHours = { line: /^Opening Hours/, title: 'Opening Hours' };
const specialDays = { line: /^Special Days/, title: 'Special Days' };

describeOnPhones(
  asTheOwner([
    { name: 'Opening Hours', open: (page, seeded) => openLine(page, seeded, openingHours) },
    {
      name: "a day's Opening Hours",
      open: async (page, seeded) => {
        await openLine(page, seeded, openingHours);
        await page
          .getByRole('button', { name: /^Monday/ })
          .first()
          .click();
        await expect(page.getByRole('dialog', { name: /^Monday/ })).toBeVisible();
      },
    },
    {
      name: 'Close-down Time',
      open: async (page, seeded) => {
        await openLine(page, seeded, openingHours);
        await page
          .getByRole('button', { name: /^Close-down Time/ })
          .first()
          .click();
        await expect(page.getByRole('dialog', { name: /^Close-down Time/ })).toBeVisible();
      },
    },
    { name: 'Special Days', open: (page, seeded) => openLine(page, seeded, specialDays) },
    {
      name: 'Add a Special Day',
      open: async (page, seeded) => {
        await openLine(page, seeded, specialDays);
        await page.getByRole('button', { name: 'Add a Special Day' }).click();
        await expect(page.getByRole('dialog', { name: /Special Day$/ })).toBeVisible();
      },
    },
    {
      name: 'a Special Day',
      open: async (page, seeded) => {
        await openLine(page, seeded, specialDays);
        await page.getByRole('list', { name: 'Special Days' }).getByRole('button').first().click();
        await expect(page.getByRole('dialog', { name: /Special Day$/ })).toBeVisible();
      },
    },
    {
      name: 'Bank Holidays',
      open: (page, seeded) => openLine(page, seeded, { line: /^Bank Holidays/, title: 'Bank Holidays' }),
    },
  ]),
);
