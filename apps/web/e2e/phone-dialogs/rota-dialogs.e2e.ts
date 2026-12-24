import { expect, test, type Locator } from '@playwright/test';
import { screenshotCloseUp } from '../journey-page';
import { onAPhone, phoneHeight, settledBox } from './setup';

const phoneWidth = 390;
const computerScreen = { width: 1280, height: 800 };
const tapTarget = 44;
const homeIndicator = 34;
const bodyPadding = 16;

function paddingUnder(dialog: Locator) {
  return dialog
    .locator('[data-slot="dialog-body"]')
    .evaluate((body) => Number(getComputedStyle(body).paddingBottom.replace('px', '')));
}

test.describe.serial('The Rota dialogs on a phone', () => {
  const phone = onAPhone(phoneWidth);
  let pageBefore: string;

  function more() {
    return phone.page.getByRole('region', { name: 'Rota actions' }).getByRole('button', { name: 'More' });
  }

  async function openFromMore(item: string) {
    await more().click();
    await phone.page.getByRole('dialog', { name: 'More' }).getByRole('button', { name: item }).click();
  }

  const openedFromTheRota = [
    {
      name: 'the Staff Member panel',
      title: 'Sam Jones',
      open: () => phone.page.getByRole('button', { name: /^Sam Jones/ }).click(),
    },
    {
      name: 'Add someone to the Rota from More',
      title: 'Add someone to the Rota',
      open: () => openFromMore('Add someone to the Rota'),
    },
    { name: 'Draft with AI from More', title: 'Draft with AI', open: () => openFromMore('Draft with AI') },
  ];

  function dialogNamed(title: string) {
    return phone.page.getByRole('dialog', { name: title });
  }

  for (const { name, title, open } of openedFromTheRota) {
    test.describe(`when ${name} is open`, () => {
      test.beforeEach(async () => {
        await phone.reachTheRotaByLinks();
        pageBefore = phone.page.url();
        await open();
        await expect(dialogNamed(title)).toBeVisible();
      });

      test('fills the screen with a Close button big enough to tap', async ({ browserName }, testInfo) => {
        expect(await settledBox(dialogNamed(title))).toEqual({ x: 0, y: 0, width: phoneWidth, height: phoneHeight });
        const close = await dialogNamed(title).getByRole('button', { name: 'Close' }).boundingBox();
        expect(close?.width).toBe(tapTarget);
        expect(close?.height).toBe(tapTarget);
        await screenshotCloseUp(dialogNamed(title), { name: title.replaceAll(' ', '-'), browserName, testInfo });
      });

      test('closes on the Back button and stays on the Rota', async () => {
        await phone.page.goBack();
        await expect(dialogNamed(title)).toBeHidden();
        expect(phone.page.url()).toBe(pageBefore);
      });
    });
  }

  test.describe('when the phone has a home indicator', () => {
    test.beforeEach(async () => {
      const session = await phone.page.context().newCDPSession(phone.page);
      await session.send('Emulation.setSafeAreaInsetsOverride', { insets: { bottom: homeIndicator } });
      await phone.reachTheRotaByLinks();
    });

    test('keeps the end of a dialog with no footer clear of it', async () => {
      await openFromMore('Add someone to the Rota');
      await expect.poll(() => paddingUnder(phone.dialog())).toBe(homeIndicator);
    });

    test('leaves the room to the footer in a dialog that has one', async () => {
      await phone.page.getByRole('button', { name: /^Sam Jones/ }).click();
      await expect.poll(() => paddingUnder(phone.dialog())).toBe(bodyPadding);
    });
  });

  test.describe('when the Staff Member panel is open', () => {
    test.beforeEach(async () => {
      await phone.reachTheRotaByLinks();
      await phone.page.getByRole('button', { name: /^Sam Jones/ }).click();
    });

    test('keeps Back to the Rota at the bottom, 50 px tall', async () => {
      const button = phone.footer().getByRole('button', { name: 'Back to the Rota' });
      await expect.poll(async () => (await button.boundingBox())?.height).toBe(50);
      const box = await button.boundingBox();
      expect((box?.y ?? 0) + (box?.height ?? 0)).toBeGreaterThan(phoneHeight - 40);
    });
  });
});

test.describe.serial('The Staff Member panel on a computer', () => {
  const computer = onAPhone(phoneWidth);
  let pageBefore: string;

  const panel = () => computer.page.getByRole('dialog', { name: 'Sam Jones' });

  test.beforeEach(async () => {
    await computer.setScreen(computerScreen);
    await computer.reachTheRotaByLinks();
    pageBefore = computer.page.url();
    await computer.page.getByRole('button', { name: 'Sam Jones: weekends and Bank Holidays' }).click();
    await expect(panel()).toBeVisible();
  });

  test('shows a sheet down the right side', async ({ browserName }, testInfo) => {
    const box = await settledBox(panel());
    expect(box.width).toBe(512);
    expect(box.height).toBe(computerScreen.height);
    expect(box.x + box.width).toBe(computerScreen.width);
    await screenshotCloseUp(panel(), { name: 'computer-panel', browserName, testInfo });
  });

  test('closes on the Back button and stays on the Rota', async () => {
    await computer.page.goBack();
    await expect(panel()).toBeHidden();
    expect(computer.page.url()).toBe(pageBefore);
  });
});
