import { formatLocalDate } from '@rota-ready/shared';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { type Owner } from '../seed';
import { setUpPhoneRota, type PhoneRota, longNames } from './setup';

test.describe.serial('The phone Rota', () => {
  let context: BrowserContext;
  let page: Page;
  let owner: Owner;
  let draftWeek: string;
  let publishedWeek: string;
  let roleWeek: string;
  let grid: PhoneRota['grid'];
  let openWeek: PhoneRota['openWeek'];

  test.beforeAll(async ({ browser, baseURL }) => {
    ({ context, page, owner, draftWeek, publishedWeek, roleWeek, grid, openWeek } = await setUpPhoneRota(
      browser,
      baseURL,
    ));
  });

  test.afterAll(async () => {
    await context.close();
    await owner.api.dispose();
  });

  test('clears Add another when the Rota changes, so going Back and Forward does not bring it back', async () => {
    await openWeek(draftWeek);
    await grid()
      .getByRole('button', { name: new RegExp(`^Edit ${longNames[0] ?? ''}'s Shift on`) })
      .first()
      .click();
    await page.getByRole('dialog', { name: 'Edit Shift' }).getByRole('button', { name: 'Add another Shift' }).click();
    await expect(page.getByRole('dialog', { name: 'Add a Shift' })).toBeVisible();
    await page.getByRole('link', { name: 'Next Week', includeHidden: true }).dispatchEvent('click');
    await expect(page).toHaveURL(new RegExp(publishedWeek));
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.goBack();
    await expect(page).toHaveURL(new RegExp(draftWeek));
    await page.goForward();
    await expect(page).toHaveURL(new RegExp(publishedWeek));
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('keeps Edit Shift open while Add another Shift saves, then opens Add a Shift', async () => {
    await openWeek(publishedWeek);
    await page.getByRole('link', { name: 'Next Week' }).click();
    await expect(page).toHaveURL(new RegExp(roleWeek));
    const { promise: released, resolve: release }: PromiseWithResolvers<void> = Promise.withResolvers();
    await page.route('**/shifts/*', async (route) => {
      if (route.request().method() === 'PATCH') {
        await released;
      }
      await route.continue();
    });
    await grid()
      .getByRole('button', { name: new RegExp(`^Edit ${longNames[5] ?? ''}'s Shift on ${formatLocalDate(roleWeek)}`) })
      .click();
    const edit = page.getByRole('dialog', { name: 'Edit Shift' });
    await edit.getByLabel('Notes (optional)').fill('Slow save');
    await edit.getByRole('button', { name: 'Add another Shift' }).click();
    await expect(edit.getByRole('button', { name: 'Back' })).toBeDisabled();
    await page.keyboard.press('Escape');
    await page.goBack();
    await expect(edit).toHaveAttribute('data-state', 'open');
    await page.goBack();
    await expect(edit).toHaveAttribute('data-state', 'open');
    await expect(page).toHaveURL(new RegExp(roleWeek));
    release();
    await expect(page.getByRole('dialog', { name: 'Add a Shift' })).toBeVisible();
    await expect(edit).toHaveCount(0);
    await page.unroute('**/shifts/*');
  });
});
