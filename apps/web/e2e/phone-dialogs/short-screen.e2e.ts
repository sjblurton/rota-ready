import { ROLE_LIMIT } from '@rota-ready/shared';
import { expect, test, type Locator } from '@playwright/test';
import { addRole } from '../seed';
import { onAPhone, phoneWidths, expectAbove, keyboardOpenHeight, phoneHeight } from './setup';

for (const width of phoneWidths) {
  test.describe.serial(`Dialogs on a ${width} px wide phone with a short screen`, () => {
    const phone = onAPhone(width);
    const { dialog, footer, setScreen, expectInsideTheScreen, openAddShift } = phone;

    test('keeps the buttons in view when the screen is short, as with the keyboard open', async () => {
      await openAddShift();
      await setScreen({ width, height: keyboardOpenHeight });
      await expectInsideTheScreen(dialog().getByRole('button', { name: 'Add Shift' }), keyboardOpenHeight);
      await expectInsideTheScreen(dialog().getByRole('button', { name: 'Back' }), keyboardOpenHeight);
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
          .getByRole('button', { name: /^Opening Hours/ })
          .click();
        await expect(dialog()).toBeVisible();
        await expect(footer()).toHaveCount(0);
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
            const last = await dialog().getByRole('list', { name: 'Opening Hours' }).boundingBox();
            const box = await dialog().boundingBox();
            return (box?.y ?? 0) + (box?.height ?? 0) - ((last?.y ?? 0) + (last?.height ?? 0));
          })
          .toBeGreaterThanOrEqual(12);
      });
    });

    test.describe('when the screen is very short and there are as many Roles as a Venue can have', () => {
      test.beforeAll(async () => {
        for (let number = 1; number < ROLE_LIMIT; number += 1) {
          await addRole(phone.owner, { venueId: phone.venue.id, name: `Role ${number}` });
        }
      });

      test.beforeEach(async () => {
        await phone.page.goto(`/venues/${phone.venue.id}`);
        await phone.page.getByRole('tab', { name: 'Settings' }).click();
        await phone.page
          .getByRole('list', { name: 'Settings' })
          .getByRole('button', { name: /^Roles/ })
          .click();
        await expect(dialog()).toBeVisible();
        await setScreen({ width, height: 240 });
      });

      test.afterEach(async () => {
        await setScreen({ width, height: phoneHeight });
      });

      test('the Roles list scrolls its last lines above Add a Role', async () => {
        const lastRole = dialog().getByRole('list').last().getByRole('button').last();
        const count = dialog().getByText(`${ROLE_LIMIT} of ${ROLE_LIMIT} Roles`);
        const footerButton = footer().getByRole('button', { name: 'Add a Role' });
        await expectInsideTheScreen(footerButton, 240);
        await dialog().getByRole('list').first().getByRole('button').first().hover();
        await phone.page.mouse.wheel(0, 100_000);
        await expectAbove(lastRole, count);
        await expectAbove(count, footer());
        await expectInsideTheScreen(count, 240);
        await lastRole.scrollIntoViewIfNeeded();
        await expectAbove(lastRole, footer());
        await expectInsideTheScreen(lastRole, 240);
      });
    });
  });
}

test.describe.serial('Dialogs on a 320 px wide phone, 640 px tall, with 200% text', () => {
  const height = 640;
  const phone = onAPhone(320);
  const { dialog, setScreen, expectInsideTheScreen } = phone;

  async function openTheShift() {
    await phone.page.goto(phone.rotaUrl);
    await setScreen({ width: 320, height });
    await phone.page.addStyleTag({ content: 'html { font-size: 200%; }' });
    await phone.editShiftButton().click();
    await expect(dialog()).toBeVisible();
  }

  async function scrollDownFrom(target: Locator) {
    await target.hover();
    await phone.page.mouse.wheel(0, 100_000);
  }

  test('the Owner can scroll to Save changes and press it', async () => {
    await openTheShift();
    const save = dialog().getByRole('button', { name: 'Save changes' });
    await scrollDownFrom(dialog().getByRole('button', { name: 'Add another Shift' }));

    await expectInsideTheScreen(save, height);
    await save.click();

    await expect(phone.page.getByRole('dialog')).toHaveCount(0);
  });

  test('the Owner can scroll to Delete on the question and press it', async () => {
    await openTheShift();
    await dialog().getByRole('button', { name: 'Delete Shift' }).click();
    const question = phone.page.getByRole('alertdialog');
    const confirm = question.getByRole('button', { name: 'Delete' });
    await scrollDownFrom(question.getByRole('heading'));

    await expectInsideTheScreen(confirm, height);
    await confirm.click();

    await expect(phone.editShiftButton()).toHaveCount(0);
  });
});
