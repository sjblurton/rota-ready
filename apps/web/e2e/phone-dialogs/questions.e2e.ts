import { expect, test } from '@playwright/test';
import { expectRedOnWhite, screenshotCloseUp, waitForAnimations } from '../journey-page';
import { addStaffMember, roleNamed } from '../seed';
import { onAPhone, phoneWidths, settledBox } from './setup';

for (const width of phoneWidths) {
  test.describe.serial(`A yes-or-no question on a ${width} px wide phone`, () => {
    const phone = onAPhone(width);

    function question(name: string) {
      return phone.page.getByRole('alertdialog', { name });
    }

    async function boxesOfTheButtons(name: string, confirmLabel: string) {
      await waitForAnimations(question(name));
      const cancel = await settledBox(question(name).getByRole('button', { name: 'Cancel' }));
      const confirm = await settledBox(question(name).getByRole('button', { name: confirmLabel }));
      return { cancel, confirm };
    }

    test('has its title and text on the left, and two 50 px buttons side by side', async ({
      browserName,
    }, testInfo) => {
      await phone.page.goto(phone.rotaUrl);
      await phone.editShiftButton().click();
      await phone.page.getByRole('button', { name: 'Delete Shift' }).click();

      const { cancel, confirm } = await boxesOfTheButtons('Delete this Shift?', 'Delete');
      expect(cancel.height).toBe(50);
      expect(confirm.height).toBe(50);
      expect(confirm.y).toBe(cancel.y);
      expect(confirm.x).toBeGreaterThan(cancel.x + cancel.width);

      const box = await settledBox(question('Delete this Shift?'));
      const title = question('Delete this Shift?').getByRole('heading');
      await expect(title).toHaveCSS('font-size', '20px');
      await expect(title).toHaveCSS('font-weight', '700');
      expect((await settledBox(title)).x - box.x).toBe(20);
      await expect(question('Delete this Shift?').locator('p')).toHaveCSS('font-size', '16px');
      await expect(phone.page.locator('[data-slot="alert-dialog-overlay"]')).toHaveCSS('backdrop-filter', 'none');
      await screenshotCloseUp(question('Delete this Shift?'), { name: 'delete-shift', browserName, testInfo });
    });

    test('has a white Delete Shift button that stays red under a mouse pointer', async () => {
      await phone.page.goto(phone.rotaUrl);
      await phone.editShiftButton().click();
      const shiftDelete = phone.page.getByRole('button', { name: 'Delete Shift' });
      await expectRedOnWhite(shiftDelete);
      const red = await shiftDelete.evaluate((button) => getComputedStyle(button).color);

      await shiftDelete.hover();
      await waitForAnimations(shiftDelete);

      await expect(shiftDelete).toHaveCSS('color', red);
    });

    test('keeps the red button red under a mouse pointer', async () => {
      await phone.page.goto(phone.rotaUrl);
      await phone.editShiftButton().click();
      await phone.page.getByRole('button', { name: 'Delete Shift' }).click();
      await waitForAnimations(question('Delete this Shift?'));
      const confirm = question('Delete this Shift?').getByRole('button', { name: 'Delete' });
      const red = await confirm.evaluate((button) => getComputedStyle(button).color);

      await confirm.hover();
      await waitForAnimations(confirm);

      await expect(confirm).toHaveCSS('color', red);
    });

    test('keeps a long label inside the box with text twice the size', async ({ browserName }, testInfo) => {
      await phone.page.goto(`/venues/${phone.venue.id}`);
      await phone.page.getByRole('tab', { name: 'Staff' }).click();
      await phone.page.getByRole('button', { name: /Sam Jones/ }).click();
      await phone.page.getByRole('button', { name: /^Note/ }).click();
      await phone.page.getByRole('dialog', { name: 'Note' }).getByLabel(/^Note/).fill('Changed my mind');
      await phone.page.evaluate(() => (document.documentElement.style.fontSize = '32px'));
      await phone.page.getByRole('dialog', { name: 'Note' }).getByRole('button', { name: 'Back' }).click();

      const { cancel, confirm } = await boxesOfTheButtons('Leave without saving?', 'Discard changes');
      const box = await settledBox(question('Leave without saving?'));
      for (const button of [cancel, confirm]) {
        expect(button.x).toBeGreaterThanOrEqual(box.x);
        expect(button.x + button.width).toBeLessThanOrEqual(box.x + box.width);
      }
      expect(confirm.y).toBeGreaterThanOrEqual(cancel.y + cancel.height);
      await screenshotCloseUp(question('Leave without saving?'), { name: 'large-text', browserName, testInfo });
    });
  });
}

for (const width of phoneWidths) {
  test.describe.serial(`when Archive is asked for a long name with no spaces on a ${width} px wide phone`, () => {
    const phone = onAPhone(width);
    const name = 'Wolfeschlegelsteinhausenbergerdorff';

    test.beforeAll(async () => {
      const floor = await roleNamed(phone.owner, { venueId: phone.venue.id, name: 'Floor' });
      await addStaffMember(phone.owner, phone.venue.id, { name, roleId: floor.id });
      await phone.page.goto(`/venues/${phone.venue.id}`);
      await phone.page.getByRole('tab', { name: 'Staff' }).click();
    });

    test('tapping their name opens their screen', async () => {
      await phone.page.getByRole('button', { name: new RegExp(name) }).click();
      await expect(phone.page.getByRole('dialog', { name })).toBeVisible();
    });

    test('More offers to archive them', async () => {
      await phone.page.getByRole('dialog', { name }).getByRole('button', { name: 'More' }).click();
      await expect(phone.page.getByRole('button', { name: `Archive ${name}` })).toBeVisible();
    });

    test('Archive asks about them by name', async () => {
      await phone.page.getByRole('button', { name: `Archive ${name}` }).click();
      await expect(phone.page.getByRole('alertdialog', { name: `Archive ${name}?` })).toBeVisible();
    });

    test('the question wraps the name inside itself', async () => {
      const question = phone.page.getByRole('alertdialog', { name: `Archive ${name}?` });
      await waitForAnimations(question);
      expect(await question.evaluate((box) => box.scrollWidth - box.clientWidth)).toBe(0);
    });
  });
}
