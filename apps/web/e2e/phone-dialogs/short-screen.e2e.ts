import { expect, test } from '@playwright/test';
import { onAPhone, phoneWidths, expectAbove, keyboardOpenHeight, phoneHeight } from './setup';

for (const width of phoneWidths) {
  test.describe.serial(`Dialogs on a ${width} px wide phone with a short screen`, () => {
    const phone = onAPhone(width);
    const { dialog, footer, setScreen, expectInsideTheScreen, openAddShift } = phone;

    test('keeps the buttons in view when the screen is short, as with the keyboard open', async () => {
      await openAddShift();
      await setScreen({ width, height: keyboardOpenHeight });
      await expectInsideTheScreen(dialog().getByRole('button', { name: 'Add Shift' }), keyboardOpenHeight);
      await expectInsideTheScreen(dialog().getByRole('button', { name: 'Cancel' }), keyboardOpenHeight);
      await expectInsideTheScreen(dialog().getByRole('heading', { name: 'Add a Shift' }), keyboardOpenHeight);
      await dialog().getByLabel('End hour').focus();
      await expect(dialog().getByLabel('End hour')).toBeInViewport();
      await setScreen({ width, height: phoneHeight });
    });

    test.describe('when the screen is short, as with the keyboard open', () => {
      test.beforeEach(async () => {
        await openAddShift();
        await setScreen({ width, height: keyboardOpenHeight });
        await expect.poll(async () => (await dialog().boundingBox())?.height).toBe(keyboardOpenHeight);
      });

      test.afterEach(async () => {
        await setScreen({ width, height: phoneHeight });
      });

      test('a field the Owner taps into stays above the buttons', async () => {
        await dialog().getByLabel('End hour').focus();
        await phone.page.keyboard.press('Tab');
        await phone.page.keyboard.press('Tab');
        await expect(dialog().getByLabel('Notes (optional)')).toBeFocused();
        await expectAbove(dialog().getByLabel('Notes (optional)'), footer());
      });

      test('the first field with an error stays above the buttons', async () => {
        await dialog().getByRole('button', { name: 'Add Shift' }).click();
        await expectAbove(dialog().locator('[aria-invalid="true"]').first(), footer());
      });
    });

    test.describe('when the screen is very short', () => {
      test.beforeEach(async () => {
        await phone.page.goto(`/venues/${phone.venue.id}`);
        await phone.page.getByRole('tab', { name: 'Settings' }).click();
        await phone.page
          .getByRole('list', { name: 'Settings' })
          .getByRole('button', { name: /^Roles/ })
          .click();
        await phone.page.getByRole('button', { name: 'Manage Roles' }).click();
        await expect(dialog()).toBeVisible();
        await setScreen({ width, height: 240 });
      });

      test.afterEach(async () => {
        await setScreen({ width, height: phoneHeight });
      });

      test('a dialog with no buttons leaves space under its last line', async () => {
        await expect
          .poll(async () => {
            await dialog().evaluate((element) => {
              for (const child of element.querySelectorAll('div')) {
                if (getComputedStyle(child).overflowY === 'auto') {
                  child.scrollTop = child.scrollHeight;
                }
              }
            });
            const last = await dialog().getByText('1 of 50 Roles').boundingBox();
            const box = await dialog().boundingBox();
            return (box?.y ?? 0) + (box?.height ?? 0) - ((last?.y ?? 0) + (last?.height ?? 0));
          })
          .toBeGreaterThanOrEqual(12);
      });
    });
  });
}
