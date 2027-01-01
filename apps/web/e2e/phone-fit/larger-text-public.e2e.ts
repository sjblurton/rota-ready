import { test, type BrowserContext, type Page } from '@playwright/test';
import { openPageIn } from '../journey-page';
import { expectFitsAtEverySize, expectHeaderRows, headerRows } from './larger-text';
import { helpTasks, openHelpTask, openPath } from './open-page';

const visitorScreens = [
  ...[
    '/',
    '/privacy',
    '/login',
    '/signup',
    '/forgot-password',
    '/reset-password',
    '/reset-password#token_hash=a-link',
    '/help',
  ].map((path) => ({
    name: path,
    open: (page: Page) => openPath(page, path),
  })),
  ...helpTasks.map((slug) => ({ name: `the ${slug} help page`, open: (page: Page) => openHelpTask(page, slug) })),
];

let context: BrowserContext;
let page: Page;

test.beforeAll(async ({ browser }) => {
  context = await browser.newContext({ hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
  page = await openPageIn(context);
});

test.afterAll(async () => {
  await context.close();
});

test.describe.serial('when a visitor is on the landing page', () => {
  test.beforeAll(async () => {
    await openPath(page, '/');
  });

  test('the public header keeps to as few rows as it can for a visitor', async () => {
    await expectHeaderRows(page, headerRows);
  });
});

for (const screen of visitorScreens) {
  test.describe.serial(`when a visitor opens ${screen.name}`, () => {
    test.beforeAll(async () => {
      await screen.open(page);
    });

    test(`${screen.name} fits for a visitor`, async ({ browserName }, testInfo) => {
      await expectFitsAtEverySize(page, { browserName, testInfo });
    });
  });
}
