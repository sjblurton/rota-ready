import { expect, test } from '@playwright/test';
import { onAPhone, phoneWidths, settledBox, expectAbove, zIndexOf, phoneHeight } from './phone-dialogs-setup';

for (const width of phoneWidths) {
  test.describe.serial(`Dialog errors on a ${width} px wide phone`, () => {
    const phone = onAPhone(width);
    const { dialog, footer, openAddShift } = phone;

    function apiMessage() {
      return dialog()
        .getByRole('alert')
        .filter({ has: phone.page.getByRole('button', { name: 'Try again now' }) });
    }

    test.describe('when the API cannot be reached while a form dialog is open', () => {
      test.beforeEach(async () => {
        await openAddShift();
        await dialog().getByLabel('Start').selectOption('09:00');
        await dialog().getByLabel('End').selectOption('12:00');
        await phone.page.route(
          (url) => url.pathname.startsWith('/api/'),
          (route) => route.abort('connectionrefused'),
        );
        await dialog().getByRole('button', { name: 'Add Shift' }).click();
      });

      test.afterEach(async () => {
        await phone.page.unrouteAll({ behavior: 'ignoreErrors' });
      });

      test('shows the message inside the dialog', async () => {
        await expect(apiMessage()).toContainText("Can't reach Rota Ready. Trying again…");
      });

      test('keeps the buttons clear of the message', async () => {
        await expect(apiMessage()).toBeVisible();
        await expectAbove(footer().getByRole('button', { name: 'Cancel' }), apiMessage());
      });

      test('keeps the dialog open, so nothing typed is lost', async () => {
        await expect(apiMessage()).toBeVisible();
        await expect(dialog().getByLabel('Start')).toHaveValue('09:00');
      });

      test.describe('when it comes back', () => {
        test.beforeEach(async () => {
          await phone.page.unrouteAll({ behavior: 'ignoreErrors' });
          await apiMessage().getByRole('button', { name: 'Try again now' }).click();
        });

        test('shows the Back online toast above the dialog', async () => {
          const toast = phone.page.locator('[data-sonner-toast]').filter({ hasText: 'Back online' });
          await expect(toast).toBeVisible();
          expect((await settledBox(toast)).y).toBeGreaterThanOrEqual(0);
          const layers = {
            toast: await zIndexOf(phone.page.locator('[data-sonner-toaster]')),
            dialog: await zIndexOf(dialog()),
          };
          expect(layers.toast).toBeGreaterThan(layers.dialog);
        });
      });
    });

    test.describe('when a save fails with a message', () => {
      test.beforeEach(async () => {
        await openAddShift();
        await dialog().getByLabel('Start').selectOption('09:00');
        await dialog().getByLabel('End').selectOption('12:00');
        await phone.page.route(
          (url) => url.pathname.includes('/shifts'),
          (route) =>
            route.request().method() === 'POST'
              ? route.fulfill({ status: 500, json: { code: 'internal' } })
              : route.fallback(),
        );
        await dialog().getByRole('button', { name: 'Add Shift' }).click();
      });

      test.afterEach(async () => {
        await phone.page.unrouteAll({ behavior: 'ignoreErrors' });
      });

      test('shows the message wholly on screen, clear of the Close button, the title and the buttons', async () => {
        const toast = phone.page.locator('[data-sonner-toast][data-type="error"]');
        await expect(toast).toBeVisible();
        const toastBox = await settledBox(toast);
        expect(toastBox.y).toBeGreaterThanOrEqual(0);
        expect(toastBox.y + toastBox.height).toBeLessThanOrEqual(phoneHeight);
        const closeBox = await dialog().getByRole('button', { name: 'Close' }).boundingBox();
        const titleBox = await dialog().getByRole('heading', { name: 'Add a Shift' }).boundingBox();
        const submitBox = await dialog().getByRole('button', { name: 'Add Shift' }).boundingBox();
        const cancelBox = await footer().getByRole('button', { name: 'Cancel' }).boundingBox();
        expect(closeBox).not.toBeNull();
        expect(titleBox).not.toBeNull();
        expect(submitBox).not.toBeNull();
        expect(cancelBox).not.toBeNull();
        const toastTop = toastBox.y;
        const toastBottom = toastBox.y + toastBox.height;
        expect(toastTop).toBeGreaterThanOrEqual((closeBox?.y ?? 0) + (closeBox?.height ?? 0));
        expect(toastTop).toBeGreaterThanOrEqual((titleBox?.y ?? 0) + (titleBox?.height ?? 0));
        expect(toastBottom).toBeLessThanOrEqual(Math.min(submitBox?.y ?? 0, cancelBox?.y ?? 0));
      });

      test('lets the person tap the button again straight away', async () => {
        await expect(phone.page.locator('[data-sonner-toast][data-type="error"]')).toBeVisible();
        await dialog().getByRole('button', { name: 'Add Shift' }).click({ timeout: 2000 });
        await expect(phone.page.locator('[data-sonner-toast][data-type="error"]')).toHaveCount(2);
      });
    });
  });
}
