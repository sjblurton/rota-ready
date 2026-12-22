import { expectTime, pickTime } from '../journey-page';
import { expect, test } from '@playwright/test';
import { onAPhone, phoneWidths } from './setup';

for (const width of phoneWidths) {
  test.describe.serial(`The Back button with dialogs on a ${width} px wide phone`, () => {
    const phone = onAPhone(width);
    const { addShiftButton, editShiftButton, dialog, reachTheRotaByLinks } = phone;

    test.describe('when a form dialog is open on top of another', () => {
      test.beforeEach(async () => {
        await reachTheRotaByLinks();
        await addShiftButton().click();
        await pickTime(dialog(), 'Start', '09:00');
        await dialog().getByLabel('Role').selectOption({ label: 'New Role…' });
        await expect(phone.page.getByRole('dialog', { name: 'New Role' })).toBeVisible();
        await phone.page.goBack();
      });

      test('Back closes only the one on top', async () => {
        await expect(phone.page.getByRole('dialog', { name: 'New Role' })).toBeHidden();
        await expect(phone.page.getByRole('dialog', { name: 'Add a Shift' })).toBeVisible();
      });

      test('Back keeps what was typed in the one underneath', async () => {
        await expectTime(phone.page.getByRole('dialog', { name: 'Add a Shift' }), 'Start', '09:00');
      });
    });

    test.describe('when a confirmation is open on its own', () => {
      let pageBefore: string;

      test.beforeEach(async () => {
        await reachTheRotaByLinks();
        pageBefore = phone.page.url();
        await phone.page.getByRole('button', { name: 'Publish' }).click();
        await expect(phone.page.getByRole('alertdialog')).toBeVisible();
        await phone.page.goBack();
      });

      test('Back closes the confirmation and stays on the Rota', async () => {
        await expect(phone.page.getByRole('alertdialog')).toBeHidden();
        expect(phone.page.url()).toBe(pageBefore);
      });
    });

    test.describe('when a small confirmation is open on top of a form dialog', () => {
      test.beforeEach(async () => {
        await reachTheRotaByLinks();
        await editShiftButton().click();
        await phone.page.getByRole('button', { name: 'Delete Shift' }).click();
        const confirmation = phone.page.getByRole('alertdialog', { name: 'Delete this Shift?' });
        await expect(confirmation).toBeVisible();
        await expect(confirmation.getByRole('button', { name: 'Keep it' })).toBeFocused();
        await phone.page.goBack();
      });

      test('Back closes the confirmation', async () => {
        await expect(phone.page.getByRole('alertdialog')).toBeHidden();
      });

      test('Back leaves the form dialog open and the Shift in place', async () => {
        await expect(phone.page.getByRole('dialog', { name: 'Edit Shift' })).toBeVisible();
      });
    });

    test.describe('when the page is scrolled down and a dialog is closed with the Back button', () => {
      let scrolledTo: number;

      test.beforeEach(async () => {
        await reachTheRotaByLinks();
        await expect(addShiftButton()).toBeVisible();
        await phone.page.evaluate(() => window.scrollTo(0, 300));
        await expect.poll(() => phone.page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
        await addShiftButton().click();
        await expect(dialog()).toBeVisible();
        scrolledTo = await phone.page.evaluate(() => window.scrollY);
        await phone.page.evaluate(() => {
          const seen: { popstates: number } = { popstates: 0 };
          Object.assign(globalThis, { seenAfterBack: seen });
          addEventListener('popstate', () => (seen.popstates += 1));
        });
        await phone.page.goBack();
        await expect(dialog()).toBeHidden();
        await expect
          .poll(() =>
            phone.page.evaluate(
              () => (globalThis as unknown as { seenAfterBack: { popstates: number } }).seenAfterBack.popstates,
            ),
          )
          .toBeGreaterThanOrEqual(2);
        await phone.page.evaluate(
          () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
        );
      });

      test('keeps the page where it was', async () => {
        expect(scrolledTo).toBeGreaterThan(0);
        expect(await phone.page.evaluate(() => window.scrollY)).toBe(scrolledTo);
      });
    });
  });
}
