import { expect, test, type BrowserContext, type Page, type Response } from '@playwright/test';
import { fastForwardOnceApiIsIdle } from '../journey-page';
import { type Owner } from '../seed';
import { setUpPhoneRota, type PhoneRota, phone390, longNames } from './setup';
import { resizeWindow } from '../resize-window';

function isRotaRefetch(response: Response) {
  return response.url().includes('/rotas/') && response.request().method() === 'GET';
}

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

  test('does not open Add a Shift when Edit Shift is cancelled while Add another Shift is still saving', async () => {
    await openWeek(roleWeek);
    await page.route('**/shifts/*', async (route) => {
      if (route.request().method() === 'PATCH') {
        await new Promise((resolve) => setTimeout(resolve, 1500));
      }
      await route.continue();
    });
    await grid()
      .getByRole('button', { name: new RegExp(`^Edit ${longNames[5] ?? ''}'s Shift on`) })
      .click();
    const edit = page.getByRole('dialog', { name: 'Edit Shift' });
    await edit.getByLabel('Notes (optional)').fill('Slow save');
    const saved = page.waitForResponse((response) => response.request().method() === 'PATCH');
    const refetched = page.waitForResponse(isRotaRefetch);
    await edit.getByRole('button', { name: 'Add another Shift' }).click();
    await edit.getByRole('button', { name: 'Back' }).click();
    await saved;
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await refetched;
    await fastForwardOnceApiIsIdle(page, 500);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.unroute('**/shifts/*');
  });

  test('does not open Add a Shift when Back is clicked and the save returns while the dialog closes', async () => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await openWeek(roleWeek);
    const { promise: released, resolve: release }: PromiseWithResolvers<void> = Promise.withResolvers();
    await page.route('**/shifts/*', async (route) => {
      if (route.request().method() === 'PATCH') {
        await released;
      }
      await route.continue();
    });
    await grid()
      .getByRole('button', { name: new RegExp(`^Edit ${longNames[5] ?? ''}'s Shift on`) })
      .click();
    const edit = page.getByRole('dialog', { name: 'Edit Shift' });
    await edit.getByLabel('Notes (optional)').fill('Returns while closing');
    const saved = page.waitForResponse((response) => response.request().method() === 'PATCH');
    const refetched = page.waitForResponse(isRotaRefetch);
    await edit.getByRole('button', { name: 'Add another Shift' }).click();
    await edit.getByRole('button', { name: 'Back' }).click();
    release();
    await saved;
    await refetched;
    await fastForwardOnceApiIsIdle(page, 700);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.unroute('**/shifts/*');
    await page.emulateMedia({ reducedMotion: 'reduce' });
  });

  test('does not open Add a Shift when Edit Shift is reopened while closing and the earlier save returns', async () => {
    const size = page.viewportSize() ?? phone390;
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await resizeWindow(page, phone390);
    await openWeek(roleWeek);
    const slowClose = await page.addStyleTag({
      content:
        '@keyframes slow-close { to { opacity: 0.9 } } [data-slot="dialog-content"][data-state="closed"] { animation: slow-close 3s !important; }',
    });
    const { promise: released, resolve: release }: PromiseWithResolvers<void> = Promise.withResolvers();
    await page.route('**/shifts/*', async (route) => {
      if (route.request().method() === 'PATCH') {
        await released;
      }
      await route.continue();
    });
    const shiftButton = page.getByRole('button', {
      name: new RegExp(`^Edit ${longNames[5] ?? ''}'s Shift on`),
      includeHidden: true,
    });
    await shiftButton.click();
    const edit = page.getByRole('dialog', { name: 'Edit Shift' });
    await edit.getByLabel('Notes (optional)').fill('Returns after reopening');
    const saved = page.waitForResponse((response) => response.request().method() === 'PATCH');
    const refetched = page.waitForResponse(isRotaRefetch);
    await edit.getByRole('button', { name: 'Add another Shift' }).click();
    await page.keyboard.press('Escape');
    await expect(edit).toHaveAttribute('data-state', 'closed');
    await shiftButton.dispatchEvent('click');
    await expect(edit).toHaveAttribute('data-state', 'open');
    release();
    await saved;
    await refetched;
    await fastForwardOnceApiIsIdle(page, 700);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.unroute('**/shifts/*');
    await slowClose.evaluate((style: Element) => style.remove());
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await resizeWindow(page, size);
  });
});
