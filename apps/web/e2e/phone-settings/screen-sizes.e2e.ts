import { expect, test, type CDPSession, type Locator, type Page } from '@playwright/test';
import { openPageIn } from '../journey-page';
import { createVenue, logIn, signUpOwner } from '../seed';
import { resizeWindow } from '../resize-window';
import { closeSettings, nextFrame, openSettingsTab, pressBack, setUpSettings, timeZone, type Settings } from './setup';

const screens = [
  { label: '390 by 844', size: { width: 390, height: 844 } },
  { label: '412 by 915', size: { width: 412, height: 915 } },
  { label: 'landscape 844 by 390', size: { width: 844, height: 390 } },
];
const menuLines = [
  'Venue name',
  'Staff app',
  'Departments',
  'Roles',
  'Managers',
  'Opening Hours',
  'Special Days',
  'Bank Holidays',
];
const formsBehindALine = [
  {
    what: "a day's Opening Hours",
    part: 'Opening Hours',
    open: (page: Page) =>
      dialog(page, 'Opening Hours')
        .getByRole('button', { name: /^Monday/ })
        .click(),
  },
  {
    what: 'Add a Special Day',
    part: 'Special Days',
    open: (page: Page) => dialog(page, 'Special Days').getByRole('button', { name: 'Add a Special Day' }).click(),
  },
  {
    what: 'a saved Special Day',
    part: 'Special Days',
    open: (page: Page) =>
      dialog(page, 'Special Days').getByRole('list', { name: 'Special Days' }).getByRole('button').first().click(),
  },
];

type ScreenSize = { width: number; height: number };
type DragUpArguments = ScreenSize;

let settings: Settings;

test.beforeAll(async ({ browser, baseURL }) => {
  settings = await setUpSettings(browser, baseURL);
});

test.afterAll(async () => {
  await closeSettings(settings);
});

for (const { label, size } of screens) {
  for (const name of menuLines) {
    test.describe.serial(`when ${name} is opened on a ${label} screen`, () => {
      test.beforeAll(async () => {
        await openSettingsOn(size);
      });

      test(`${name} fills the ${label} screen`, async () => {
        const { page } = settings;
        await line(page, name).click();
        await expectFills(dialog(page, name), size);
      });

      test('Back closes it', async () => {
        await pressBack(settings.page);
        await expect(dialog(settings.page, name)).toBeHidden();
      });
    });
  }

  for (const { what, part, open } of formsBehindALine) {
    test.describe.serial(`when ${what} is opened on a ${label} screen`, () => {
      test.beforeAll(async () => {
        await openSettingsOn(size);
        await line(settings.page, part).click();
      });

      test(`${what} fills the ${label} screen`, async () => {
        await open(settings.page);
        await expectFills(settings.page.getByRole('dialog'), size);
      });

      test(`Back returns to ${part}`, async () => {
        await pressBack(settings.page);
        await expect(dialog(settings.page, part)).toBeVisible();
      });

      test('a second Back returns to the menu', async () => {
        await pressBack(settings.page);
        await expect(settings.page.getByRole('list', { name: 'Settings' })).toBeVisible();
      });
    });
  }

  test.describe.serial(`when the Owner scrolls by touch on a ${label} screen`, () => {
    test.beforeAll(async () => {
      await openSettingsOn(size);
    });

    test(`Opening Hours reaches its last day on ${label}`, async () => {
      const { page } = settings;
      await line(page, 'Opening Hours').click();
      const lastLine = dialog(page, 'Opening Hours').getByRole('button', { name: /^Close-down Time/ });
      await scrollByTouchUntilInView(lastLine, size.height);
      await expect(lastLine).toBeInViewport();
    });

    test(`Special Days reaches its last item on ${label}`, async () => {
      const { page } = settings;
      await openSettingsTab(page, settings.venueId);
      await line(page, 'Special Days').click();
      const lastItem = dialog(page, 'Special Days')
        .getByRole('list', { name: 'Special Days' })
        .getByRole('button')
        .last();
      const footer = await dialog(page, 'Special Days').locator('[data-dialog-footer]').boundingBox();
      await scrollByTouchUntilInView(lastItem, footer?.y ?? size.height);
      await expect(lastItem).toBeInViewport();
    });
  });
}

test.describe.serial('when the Owner is on a tablet', () => {
  const tablet = { width: 820, height: 1180 };
  let page: Page;

  test.beforeAll(async ({ browser, baseURL }) => {
    const owner = await signUpOwner(baseURL);
    await createVenue(owner, { name: 'The Anchor', timeZone });
    const context = await browser.newContext({ viewport: tablet, hasTouch: true, reducedMotion: 'reduce' });
    page = await openPageIn(context);
    await logIn(page, owner, 'The Anchor');
    await page.getByRole('tab', { name: 'Settings' }).click();
  });

  test.afterAll(async () => {
    await page.context().close();
  });

  test('Roles opens over the whole screen', async () => {
    await line(page, 'Roles').click();
    await expectFills(dialog(page, 'Roles'), tablet);
  });
});

function line(page: Page, name: string) {
  return page.getByRole('list', { name: 'Settings' }).getByRole('button', { name: new RegExp(`^${name}`) });
}

function dialog(page: Page, name: string) {
  return page.getByRole('dialog', { name, exact: true });
}

async function openSettingsOn(size: ScreenSize) {
  await resizeWindow(settings.page, size);
  await openSettingsTab(settings.page, settings.venueId);
}

async function expectFills(shown: Locator, size: ScreenSize) {
  await expect.poll(() => shown.boundingBox()).toMatchObject({ x: 0, y: 0, ...size });
}

async function dragUp(touch: CDPSession, { width, height }: DragUpArguments) {
  const steps = 10;
  const x = width / 2;
  const from = height * 0.8;
  const to = height * 0.3;
  await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y: from }] });
  for (let step = 1; step <= steps; step += 1) {
    await touch.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x, y: from + ((to - from) * step) / steps }],
    });
    await nextFrame(settings.page);
  }
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await nextFrame(settings.page);
}

async function scrollByTouchUntilInView(last: Locator, scrollingBottom: number) {
  const touch = await settings.page.context().newCDPSession(settings.page);
  await expect
    .poll(async () => {
      const box = await last.boundingBox();
      if (box && box.y + box.height <= scrollingBottom) {
        return true;
      }
      const viewport = settings.page.viewportSize();
      await dragUp(touch, { width: viewport?.width ?? 0, height: scrollingBottom });
      return false;
    })
    .toBe(true);
}
