import { addDays } from '@rota-ready/shared';
import { expect, test } from '@playwright/test';
import { screenshotCloseUp } from '../journey-page';
import { goToWeek } from '../seed';
import { onAPhone, phoneHeight, phoneWidths, settledBox } from './setup';

const computerScreen = { width: 1280, height: 800 };

for (const width of phoneWidths) {
  test.describe.serial(`The dialog bricks on a ${width} px wide phone`, () => {
    const phone = onAPhone(width);
    const { footer } = phone;

    function newStaffMemberDialog() {
      return phone.page.getByRole('dialog', { name: 'Add a new Staff Member' });
    }

    test.beforeEach(async () => {
      await phone.page.goto(phone.rotaUrl);
      const week = phone.rotaUrl.slice(-10);
      await goToWeek(phone.page, { link: 'Previous Week', weekStart: addDays(week, -7) });
      await goToWeek(phone.page, { link: 'Next Week', weekStart: week });
      await phone.page.getByRole('region', { name: 'Rota actions' }).getByRole('button', { name: 'More' }).click();
      await phone.page.getByRole('button', { name: 'Add someone to the Rota' }).click();
      await phone.page.getByRole('button', { name: 'Add a new Staff Member' }).click();
      await expect(newStaffMemberDialog()).toBeVisible();
    });

    test('fills the screen with the back arrow at the top left', async ({ browserName }, testInfo) => {
      const box = await settledBox(newStaffMemberDialog());
      expect(box).toEqual({ x: 0, y: 0, width, height: phoneHeight });
      const back = await newStaffMemberDialog().getByRole('button', { name: 'Back' }).boundingBox();
      expect(back?.x).toBeLessThan(16);
      expect(back?.y).toBeLessThan(16);
      await expect(newStaffMemberDialog().getByRole('button', { name: 'Close' })).toHaveCount(0);
      await screenshotCloseUp(newStaffMemberDialog(), { name: 'phone-dialog', browserName, testInfo });
    });

    test('gives the main button the whole footer, 50 px tall, with no Cancel', async () => {
      const add = await footer().getByRole('button', { name: 'Add staff member' }).boundingBox();
      expect(add?.height).toBe(50);
      expect(add?.width).toBeGreaterThan(width * 0.8);
      expect((add?.y ?? 0) + (add?.height ?? 0)).toBeGreaterThan(phoneHeight - 40);
      await expect(footer().getByRole('button', { name: 'Cancel' })).toHaveCount(0);
    });

    test('shows the fields at 16 px', async () => {
      const fontSize = await newStaffMemberDialog()
        .getByLabel('Name')
        .evaluate((element) => getComputedStyle(element).fontSize);
      expect(fontSize).toBe('16px');
    });

    test('closes on the Back button and stays on the Rota', async () => {
      const pageBefore = phone.page.url();
      await phone.page.goBack();
      await expect(newStaffMemberDialog()).toBeHidden();
      expect(phone.page.url()).toBe(pageBefore);
    });

    test('closes on the back arrow', async () => {
      await newStaffMemberDialog().getByRole('button', { name: 'Back' }).click();
      await expect(newStaffMemberDialog()).toBeHidden();
    });
  });
}

for (const width of phoneWidths) {
  test.describe.serial(`when a Staff Member is tapped on a ${width} px wide phone`, () => {
    const phone = onAPhone(width);

    test.beforeAll(async () => {
      await phone.page.goto(`/venues/${phone.venue.id}`);
      await phone.page.getByRole('tab', { name: 'Staff' }).click();
    });

    test('tapping Sam Jones opens their screen', async () => {
      await phone.page
        .getByRole('list', { name: 'Staff' })
        .getByRole('button', { name: /Sam Jones/ })
        .click();
      await expect(phone.page.getByRole('dialog', { name: 'Sam Jones' })).toBeVisible();
      await settledBox(phone.page.getByRole('dialog', { name: 'Sam Jones' }));
    });

    test('More and Staff Link are both 50 px tall', async () => {
      const more = await phone.footer().getByRole('button', { name: 'More' }).boundingBox();
      const staffLink = await phone.footer().getByRole('button', { name: 'Staff Link' }).boundingBox();
      expect(more?.height).toBe(50);
      expect(staffLink?.height).toBe(50);
    });

    test('they sit side by side with Staff Link twice as wide as More', async () => {
      const more = await phone.footer().getByRole('button', { name: 'More' }).boundingBox();
      const staffLink = await phone.footer().getByRole('button', { name: 'Staff Link' }).boundingBox();
      expect(staffLink?.y).toBe(more?.y);
      expect((staffLink?.width ?? 0) / (more?.width ?? 1)).toBeCloseTo(2, 0);
    });

    test('they sit at the bottom of the screen', async () => {
      const staffLink = await phone.footer().getByRole('button', { name: 'Staff Link' }).boundingBox();
      expect((staffLink?.y ?? 0) + (staffLink?.height ?? 0)).toBeGreaterThan(phoneHeight - 40);
    });
  });
}

test.describe.serial('The dialog bricks on a computer', () => {
  const computer = onAPhone(390);

  test.beforeEach(async () => {
    await computer.setScreen(computerScreen);
    await computer.page.goto(computer.rotaUrl);
    await computer.page.getByRole('button', { name: 'Add a new Staff Member' }).click();
  });

  test('shows a centred box with Cancel and Add side by side', async ({ browserName }, testInfo) => {
    const box = await settledBox(computer.page.getByRole('dialog', { name: 'Add a new Staff Member' }));
    expect(box.width).toBeLessThan(computerScreen.width / 2);
    expect(box.x + box.width / 2).toBeCloseTo(computerScreen.width / 2, -1);
    await screenshotCloseUp(computer.page.getByRole('dialog', { name: 'Add a new Staff Member' }), {
      name: 'computer-dialog',
      browserName,
      testInfo,
    });
  });
});
