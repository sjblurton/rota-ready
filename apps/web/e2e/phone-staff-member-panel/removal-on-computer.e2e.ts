import { addDays } from '@rota-ready/shared';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { addRole, addStaffMember, type Owner } from '../seed';
import { addMorningShift, addTeam, computer, logInOn, openWeek, SATURDAY, setUpVenue } from './setup';

let owner: Owner;
let venueId: string;
let context: BrowserContext;
let page: Page;
let draftWeek: string;

test.beforeAll(async ({ browser, baseURL }) => {
  ({ owner, venueId } = await setUpVenue(baseURL));
  const { cy } = await addTeam(owner, venueId);
  ({ context, page, draftWeek } = await logInOn(browser, owner, computer));
  await addMorningShift(owner, { venueId, staffMemberId: cy.id, date: addDays(draftWeek, 7 + SATURDAY) });
});

test.afterAll(async () => {
  await context.close();
});

test.describe.serial('when the Owner removes a Staff Member from their panel on a computer', () => {
  test.beforeAll(async () => {
    await openWeek(page, { venueId, week: draftWeek });
    await page.getByRole('button', { name: 'Cai Cole: weekends and Bank Holidays' }).click();
  });

  test('Remove from this Week closes the panel', async () => {
    await page.getByRole('dialog', { name: 'Cai Cole' }).getByRole('button', { name: 'Remove from this Week' }).click();
    await expect(page.locator('[role="dialog"]')).toHaveCount(0);
  });

  test('they leave the Rota', async () => {
    await expect(page.getByRole('table', { name: 'Rota' })).not.toContainText('Cai Cole');
  });

  test('focus moves to the next name', async () => {
    await expect(page.getByRole('button', { name: 'Cy Cole: weekends and Bank Holidays' })).toBeFocused();
  });
});

test.describe.serial('when the Owner closes the question while a removal is still running', () => {
  const held = Promise.withResolvers<undefined>();

  test.beforeAll(async () => {
    await openWeek(page, { venueId, week: addDays(draftWeek, 7) });
    await page.getByRole('button', { name: 'Cy Cole: weekends and Bank Holidays' }).click();
    await page.getByRole('dialog', { name: 'Cy Cole' }).getByRole('button', { name: 'Remove from this Week' }).click();
    await page.route('**/api/**', async (route) => {
      if (route.request().method() === 'DELETE') {
        await held.promise;
      }
      await route.continue();
    });
  });

  test.afterAll(async () => {
    await page.unroute('**/api/**');
  });

  test('Remove closes the panel behind the question', async () => {
    await page.getByRole('alertdialog').getByRole('button', { name: 'Remove', exact: true }).click();
    await expect(page.locator('[role="dialog"]')).toHaveCount(0);
  });

  test('Close closes the question', async () => {
    await page.getByRole('alertdialog').getByRole('button', { name: 'Close' }).click();
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
  });

  test('focus goes to the name above', async () => {
    await expect(page.getByRole('button', { name: 'Cai Cole: weekends and Bank Holidays' })).toBeFocused();
  });

  test('the row goes once it is saved', async () => {
    held.resolve(undefined);
    await expect(page.getByRole('table', { name: 'Rota' })).not.toContainText('Cy Cole');
  });

  test('the question stays closed', async () => {
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
  });
});

test.describe.serial('when the Owner removes the only person on the Rota on a computer', () => {
  let only: Awaited<ReturnType<typeof logInOn>>;

  test.beforeAll(async ({ browser, baseURL }) => {
    const alone = await setUpVenue(baseURL);
    const roleId = (await addRole(alone.owner, { venueId: alone.venueId, name: 'Chef' })).id;
    await addStaffMember(alone.owner, alone.venueId, { name: 'Ana Ash', roleId });
    only = await logInOn(browser, alone.owner, computer);
    await openWeek(only.page, { venueId: alone.venueId, week: only.publishedWeek });
    await only.page.getByRole('button', { name: /^Ana Ash/ }).click();
  });

  test.afterAll(async () => {
    await only.context.close();
  });

  test('Remove from this Week closes the panel', async () => {
    await only.page
      .getByRole('dialog', { name: 'Ana Ash' })
      .getByRole('button', { name: 'Remove from this Week' })
      .click();
    await expect(only.page.locator('[role="dialog"]')).toHaveCount(0);
  });

  test('focus lands on the Week heading', async () => {
    await expect(only.page.getByRole('heading', { name: /^Week of / })).toBeFocused();
  });
});
