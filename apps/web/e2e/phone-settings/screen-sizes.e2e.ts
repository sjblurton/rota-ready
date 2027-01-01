import { expect, test, type CDPSession, type Locator, type Page } from '@playwright/test';
import { openPageIn } from '../journey-page';
import { createVenue, logIn, signUpOwner } from '../seed';
import { resizeWindow } from '../resize-window';
import { addHoursAndDates, closeSettings, nextFrame, pressBack, setUpSettings, timeZone, type Settings } from './setup';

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
    form: /^Monday/,
    open: (page: Page) =>
      dialog(page, 'Opening Hours')
        .getByRole('button', { name: /^Monday/ })
        .click(),
  },
  {
    what: 'Add a Special Day',
    part: 'Special Days',
    form: 'Add a Special Day',
    open: (page: Page) => dialog(page, 'Special Days').getByRole('button', { name: 'Add a Special Day' }).click(),
  },
  {
    what: 'a saved Special Day',
    part: 'Special Days',
    form: 'Special Day',
    open: (page: Page) =>
      dialog(page, 'Special Days').getByRole('list', { name: 'Special Days' }).getByRole('button').first().click(),
  },
];

type ScreenSize = { width: number; height: number };
type DragUpArguments = ScreenSize;

let settings: Settings;

test.beforeAll(async ({ browser, baseURL }) => {
  settings = await setUpSettings(browser, baseURL, addHoursAndDates);
});

test.afterAll(async () => {
  await closeSettings(settings);
});

for (const { label, size } of screens) {
  test.describe.serial(`when the Owner opens each part on a ${label} screen`, () => {
    test.beforeAll(async () => {
      await resizeWindow(settings.page, size);
    });

    for (const name of menuLines) {
      test(`${name} fills the ${label} screen`, async () => {
        const { page } = settings;
        await line(page, name).click();
        await expectFills(dialog(page, name), size);
      });

      test(`Back closes ${name}`, async () => {
        await pressBack(settings.page);
        await expect(dialog(settings.page, name)).toBeHidden();
      });
    }
  });

  for (const { what, part, form, open } of formsBehindALine) {
    test.describe.serial(`when the Owner opens ${what} on a ${label} screen`, () => {
      test.beforeAll(async () => {
        await resizeWindow(settings.page, size);
        await line(settings.page, part).click();
      });

      test(`${what} fills the ${label} screen`, async () => {
        await open(settings.page);
        await expectFills(settings.page.getByRole('dialog', { name: form, exact: true }), size);
      });

      test(`Back returns from ${what} to ${part}`, async () => {
        await pressBack(settings.page);
        await expect(dialog(settings.page, part)).toBeVisible();
      });

      test(`a second Back after ${what} returns to the menu`, async () => {
        await pressBack(settings.page);
        await expect(settings.page.getByRole('list', { name: 'Settings' })).toBeVisible();
      });
    });
  }

  test.describe.serial(`when the Owner scrolls Opening Hours by touch on a ${label} screen`, () => {
    test.beforeAll(async () => {
      await resizeWindow(settings.page, size);
      await line(settings.page, 'Opening Hours').click();
    });

    test.afterAll(async () => {
      await pressBack(settings.page);
    });

    test(`Opening Hours reaches its last day on ${label}`, async () => {
      const lastLine = dialog(settings.page, 'Opening Hours').getByRole('button', { name: /^Close-down Time/ });
      await scrollByTouchUntilInView(lastLine, size.height);
      await expect(lastLine).toBeInViewport();
    });
  });

  test.describe.serial(`when the Owner scrolls Special Days by touch on a ${label} screen`, () => {
    test.beforeAll(async () => {
      await resizeWindow(settings.page, size);
      await line(settings.page, 'Special Days').click();
    });

    test.afterAll(async () => {
      await pressBack(settings.page);
    });

    test(`Special Days reaches its last item on ${label}`, async () => {
      const lastItem = dialog(settings.page, 'Special Days')
        .getByRole('list', { name: 'Special Days' })
        .getByRole('button')
        .last();
      const footer = await dialog(settings.page, 'Special Days').locator('[data-dialog-footer]').boundingBox();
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
