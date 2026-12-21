import { expect, test } from '@playwright/test';
import { onAPhone, phoneWidths } from './phone-dialogs-setup';

for (const width of phoneWidths) {
  test.describe.serial(`Closing a dialog on a ${width} px wide phone`, () => {
    const phone = onAPhone(width);
    const { addShiftButton, dialog, reachTheRotaByLinks, startOfNextSavedShift } = phone;

    const waysToClose = [
      { way: 'the Back button', close: () => phone.page.goBack() },
      { way: 'Escape', close: () => phone.page.keyboard.press('Escape') },
      { way: 'Close', close: () => dialog().getByRole('button', { name: 'Close' }).click() },
      { way: 'Cancel', close: () => dialog().getByRole('button', { name: 'Cancel' }).click() },
      {
        way: 'a saved Shift',
        close: async () => {
          const start = startOfNextSavedShift();
          await dialog().getByLabel('Start').selectOption(`${start}:00`);
          await dialog()
            .getByLabel('End')
            .selectOption(`${start + 2}:00`);
          await dialog().getByRole('button', { name: 'Add Shift' }).click();
          await expect(dialog()).toBeHidden();
        },
      },
    ];
    for (const { way, close } of waysToClose) {
      test.describe(`when the dialog is closed with ${way}`, () => {
        let pageBefore: string;

        test.beforeEach(async () => {
          pageBefore = await reachTheRotaByLinks();
          await addShiftButton().click();
          await expect(dialog()).toBeVisible();
          await dialog().getByLabel('Start').selectOption('09:00');
          await dialog().getByLabel('End').selectOption('12:00');
          await phone.page.evaluate(() => {
            Object.assign(globalThis, { popstates: 0 });
            addEventListener('popstate', () =>
              Object.assign(globalThis, { popstates: (globalThis as unknown as { popstates: number }).popstates + 1 }),
            );
          });
          await close();
        });

        test('closes it and stays on the Rota', async () => {
          await expect(dialog()).toBeHidden();
          expect(new URL(phone.page.url()).pathname).toBe(phone.rotaUrl);
        });

        test('sends the next Back to the page before the Rota', async () => {
          await expect
            .poll(() => phone.page.evaluate(() => (globalThis as unknown as { popstates: number }).popstates))
            .toBeGreaterThanOrEqual(way === 'the Back button' ? 2 : 0);
          await phone.page.goBack();
          await expect(phone.page).toHaveURL(pageBefore);
        });
      });
    }
  });
}
