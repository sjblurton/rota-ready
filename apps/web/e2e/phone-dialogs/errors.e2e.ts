import { pickTime, expectTime } from '../journey-page';
import { expect, test } from '@playwright/test';
import { onAPhone, phoneWidths, settledBox, expectAbove, zIndexOf, phoneHeight } from './setup';

for (const width of phoneWidths) {
  test.describe.serial(`Dialog errors on a ${width} px wide phone`, () => {
    const phone = onAPhone(width);
    const { dialog, footer, openAddShift } = phone;

    test.describe.serial('when the API cannot be reached while a form dialog is open', () => {
      test.beforeAll(async () => {
        await fillInAShift();
        await phone.page.route(
          (url) => url.pathname.startsWith('/api/'),
          (route) => route.abort('connectionrefused'),
        );
      });

      test.afterAll(async () => {
        await phone.page.unrouteAll({ behavior: 'ignoreErrors' });
      });

      test('Add Shift shows the message inside the dialog', async () => {
        await dialog().getByRole('button', { name: 'Add Shift' }).click();
        await expect(
          dialog()
            .getByRole('alert')
            .filter({ has: phone.page.getByRole('button', { name: 'Try again now' }) }),
        ).toContainText("Can't reach Rota Ready. Trying again…");
      });

      test('the button stays clear of the message', async () => {
        await expect(
          dialog()
            .getByRole('alert')
            .filter({ has: phone.page.getByRole('button', { name: 'Try again now' }) }),
        ).toBeVisible();
        await expectAbove(
          footer().getByRole('button', { name: 'Add Shift' }),
          dialog()
            .getByRole('alert')
            .filter({ has: phone.page.getByRole('button', { name: 'Try again now' }) }),
        );
      });

      test('the dialog stays open, so nothing typed is lost', async () => {
        await expect(
          dialog()
            .getByRole('alert')
            .filter({ has: phone.page.getByRole('button', { name: 'Try again now' }) }),
        ).toBeVisible();
        await expectTime(dialog(), 'Start', '09:00');
        await expectTime(dialog(), 'End', '12:00');
      });

      test('trying again once it is back shows the Back online toast above the dialog', async () => {
        await phone.page.unrouteAll({ behavior: 'ignoreErrors' });
        await dialog()
          .getByRole('alert')
          .filter({ has: phone.page.getByRole('button', { name: 'Try again now' }) })
          .getByRole('button', { name: 'Try again now' })
          .click();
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

    test.describe.serial('when a save is about to fail with a message', () => {
      let toastBox: Awaited<ReturnType<typeof settledBox>>;

      test.beforeAll(async () => {
        await fillInAShift();
        await failEverySave();
      });

      test.afterAll(async () => {
        await phone.page.unrouteAll({ behavior: 'ignoreErrors' });
      });

      test('Add Shift shows it wholly on screen', async () => {
        await dialog().getByRole('button', { name: 'Add Shift' }).click();
        const toast = phone.page.locator('[data-sonner-toast][data-type="error"]');
        await expect(toast).toBeVisible();
        toastBox = await settledBox(toast);
        expect(toastBox.x).toBeGreaterThanOrEqual(0);
        expect(toastBox.x + toastBox.width).toBeLessThanOrEqual(width);
        expect(toastBox.y).toBeGreaterThanOrEqual(0);
        expect(toastBox.y + toastBox.height).toBeLessThanOrEqual(phoneHeight);
      });

      test('it is clear of the back arrow, the title and the button', async () => {
        const backBox = await dialog().getByRole('button', { name: 'Back' }).boundingBox();
        const titleBox = await dialog().getByRole('heading', { name: 'Add a Shift' }).boundingBox();
        const submitBox = await dialog().getByRole('button', { name: 'Add Shift' }).boundingBox();
        expect(backBox).not.toBeNull();
        expect(titleBox).not.toBeNull();
        expect(submitBox).not.toBeNull();
        const toastTop = toastBox.y;
        const toastBottom = toastBox.y + toastBox.height;
        expect(toastTop).toBeGreaterThanOrEqual((backBox?.y ?? 0) + (backBox?.height ?? 0));
        expect(toastTop).toBeGreaterThanOrEqual((titleBox?.y ?? 0) + (titleBox?.height ?? 0));
        expect(toastBottom).toBeLessThanOrEqual(submitBox?.y ?? 0);
      });
    });

    test.describe.serial('when a save has just failed with a message', () => {
      test.beforeAll(async () => {
        await fillInAShift();
        await failEverySave();
        await dialog().getByRole('button', { name: 'Add Shift' }).click();
        await expect(phone.page.locator('[data-sonner-toast][data-type="error"]')).toBeVisible();
      });

      test.afterAll(async () => {
        await phone.page.unrouteAll({ behavior: 'ignoreErrors' });
      });

      test('the person can tap the button again straight away', async () => {
        await dialog().getByRole('button', { name: 'Add Shift' }).click({ timeout: 2000 });
        await expect(phone.page.locator('[data-sonner-toast][data-type="error"]')).toHaveCount(2);
      });
    });

    async function fillInAShift() {
      await openAddShift();
      await pickTime(dialog(), 'Start', '09:00');
      await pickTime(dialog(), 'End', '12:00');
    }

    async function failEverySave() {
      await phone.page.route(
        (url) => url.pathname.includes('/shifts'),
        (route) =>
          route.request().method() === 'POST'
            ? route.fulfill({ status: 500, json: { code: 'internal' } })
            : route.fallback(),
      );
    }
  });
}
