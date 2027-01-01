import { addDays } from '@rota-ready/shared';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { addRole, addStaffMember, publishWeek, type Owner } from '../seed';
import { addMorningShift, addTeam, logInOn, openWeek, phone, SATURDAY, setUpVenue } from './setup';

let owner: Owner;
let venueId: string;
let context: BrowserContext;
let page: Page;
let publishedWeek: string;
let draftWeek: string;
let only: Awaited<ReturnType<typeof logInOn>>;

test.beforeAll(async ({ browser, baseURL }) => {
  ({ owner, venueId } = await setUpVenue(baseURL));
  const { ana, cy } = await addTeam(owner, venueId);
  ({ context, page, publishedWeek, draftWeek } = await logInOn(browser, owner, phone));
  for (const week of [publishedWeek, draftWeek]) {
    await addMorningShift(owner, { venueId, staffMemberId: ana.id, date: addDays(week, SATURDAY) });
  }
  await addMorningShift(owner, { venueId, staffMemberId: cy.id, date: addDays(draftWeek, 7 + SATURDAY) });
  await publishWeek(owner, { venueId, weekStart: publishedWeek });
});

test.afterAll(async () => {
  await context.close();
});

test.describe.serial('when the Owner removes a Staff Member with no Shifts from a Draft Week', () => {
  test.beforeAll(async () => {
    await openWeek(page, { venueId, week: draftWeek });
    await page.getByRole('button', { name: /^Bo Birch/ }).click();
    await expect(page.getByRole('dialog', { name: 'Bo Birch' })).toBeVisible();
    await expect(page.getByRole('dialog', { name: 'Bo Birch' }).getByText('Loading…')).toHaveCount(0);
  });

  test('the panel says they have no Shifts', async () => {
    await expect(
      page.getByRole('dialog', { name: 'Bo Birch' }).getByText('No Shifts on this Rota this Week.'),
    ).toBeVisible();
  });

  test('Remove from this Week closes the panel', async () => {
    await page.getByRole('dialog', { name: 'Bo Birch' }).getByRole('button', { name: 'Remove from this Week' }).click();
    await expect(page.locator('[role="dialog"]')).toHaveCount(0);
  });

  test('the Owner is not asked first', async () => {
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
  });

  test('they leave the Rota', async () => {
    await expect(page.getByRole('table', { name: 'Rota' })).not.toContainText('Bo Birch');
  });

  test('focus moves to the next name', async () => {
    await expect(page.getByRole('button', { name: /^Cai Cole/ })).toBeFocused();
  });
});

test.describe.serial('when the Owner removes a Staff Member who has a Shift', () => {
  test.beforeAll(async () => {
    await openWeek(page, { venueId, week: addDays(draftWeek, 7) });
    await page.getByRole('button', { name: /^Cy Cole/ }).click();
    await expect(page.getByRole('dialog', { name: 'Cy Cole' })).toBeVisible();
    await expect(page.getByRole('dialog', { name: 'Cy Cole' }).getByText('Loading…')).toHaveCount(0);
  });

  test('Remove from this Week asks about their Shift', async () => {
    await page.getByRole('dialog', { name: 'Cy Cole' }).getByRole('button', { name: 'Remove from this Week' }).click();
    await expect(page.getByRole('alertdialog')).toContainText('Remove Cy Cole and their 1 Shift?');
  });

  test('Cancel keeps the panel open', async () => {
    await page.getByRole('alertdialog').getByRole('button', { name: 'Cancel' }).click();
    await expect(page.getByRole('dialog', { name: 'Cy Cole' })).toBeVisible();
  });

  test('Remove from this Week asks again', async () => {
    await page.getByRole('dialog', { name: 'Cy Cole' }).getByRole('button', { name: 'Remove from this Week' }).click();
    await expect(page.getByRole('alertdialog')).toBeVisible();
  });

  test('Remove takes them off the Rota', async () => {
    await page.getByRole('alertdialog').getByRole('button', { name: 'Remove', exact: true }).click();
    await expect(page.getByRole('table', { name: 'Rota' })).not.toContainText('Cy Cole');
  });
});

test.describe.serial('when the Owner removes a Staff Member from a Published Week', () => {
  test.beforeAll(async () => {
    await openWeek(page, { venueId, week: publishedWeek });
    await page.getByRole('button', { name: /^Ana Ash/ }).click();
    await expect(page.getByRole('dialog', { name: 'Ana Ash' })).toBeVisible();
    await expect(page.getByRole('dialog', { name: 'Ana Ash' }).getByText('Loading…')).toHaveCount(0);
  });

  test('the question says when their Staff Link changes', async () => {
    await page.getByRole('dialog', { name: 'Ana Ash' }).getByRole('button', { name: 'Remove from this Week' }).click();
    await expect(page.getByRole('alertdialog')).toContainText(
      'Their Staff Link shows it as removed once you Send Updates.',
    );
  });

  test('the question offers Cancel', async () => {
    await expect(page.getByRole('alertdialog').getByRole('button', { name: 'Cancel' })).toBeVisible();
  });

  test('Remove closes the panel', async () => {
    await page.getByRole('alertdialog').getByRole('button', { name: 'Remove', exact: true }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('the Rota says they were removed', async () => {
    await expect(page.getByRole('table', { name: 'Rota' })).toContainText('Removed from Rota');
  });

  test('their panel then lists no Shifts', async () => {
    await page.getByRole('button', { name: /^Ana Ash/ }).click();
    await expect(
      page.getByRole('dialog', { name: 'Ana Ash' }).getByText('No Shifts on this Rota this Week.'),
    ).toBeVisible();
  });

  test('their panel then offers no Remove', async () => {
    await expect(
      page.getByRole('dialog', { name: 'Ana Ash' }).getByRole('button', { name: 'Remove from this Week' }),
    ).toHaveCount(0);
  });
});

test.describe.serial('when the only person on the Rota is still being removed', () => {
  const held = Promise.withResolvers<undefined>();
  let removals = 0;

  test.beforeAll(async ({ browser, baseURL }) => {
    const alone = await setUpVenue(baseURL);
    const roleId = (await addRole(alone.owner, { venueId: alone.venueId, name: 'Chef' })).id;
    await addStaffMember(alone.owner, alone.venueId, { name: 'Ana Ash', roleId });
    only = await logInOn(browser, alone.owner, phone);
    await openWeek(only.page, { venueId: alone.venueId, week: only.publishedWeek });
    await only.page.route('**/api/**', async (route) => {
      if (route.request().method() === 'DELETE') {
        removals += 1;
        await held.promise;
      }
      await route.continue();
    });
    await only.page.getByRole('button', { name: /^Ana Ash/ }).click();
  });

  test.afterAll(async () => {
    await only.context.close();
  });

  test('Remove from this Week closes the panel at once', async () => {
    await only.page
      .getByRole('dialog', { name: 'Ana Ash' })
      .getByRole('button', { name: 'Remove from this Week' })
      .click();
    await expect(only.page.locator('[role="dialog"]')).toHaveCount(0);
  });

  test('focus lands on the Week heading', async () => {
    await expect(only.page.getByRole('heading', { name: /^Week of / })).toBeFocused();
  });

  test('Remove is off when the panel is opened again', async () => {
    await only.page.getByRole('button', { name: /^Ana Ash/ }).click();
    await expect(
      only.page.getByRole('dialog', { name: 'Ana Ash' }).getByRole('button', { name: 'Remove from this Week' }),
    ).toBeDisabled();
  });

  test('Escape closes the panel', async () => {
    await only.page.keyboard.press('Escape');
    await expect(only.page.getByRole('dialog')).toHaveCount(0);
  });

  test('the row goes once it is saved', async () => {
    held.resolve(undefined);
    await expect(only.page.getByRole('button', { name: /^Ana Ash/ })).toHaveCount(0);
  });

  test('one removal is sent', () => {
    expect(removals).toBe(1);
  });
});
