import { readdirSync } from 'node:fs';
import { expect, test, type Browser, type Locator, type Page } from '@playwright/test';

const GALLERY = '/e2e/component-pictures/index.html';
const SHADCN_FOLDER = new URL('../src/shadcn/components/ui/', import.meta.url);
const COMPUTER_VIEWPORT = { width: 800, height: 450 };
const PICTURE_OPTIONS = { scale: 'device', threshold: 0.02 } as const;

const componentNames = readdirSync(SHADCN_FOLDER)
  .filter((file) => file.endsWith('.tsx'))
  .map((file) => file.replace(/\.tsx$/, ''));

type OpenedComponent = { open: (page: Page) => Promise<void>; shown: (page: Page) => Locator };

const openedComponents: Record<string, OpenedComponent> = {
  'alert-dialog': {
    open: (page) => page.getByRole('button').click(),
    shown: (page) => page.getByRole('alertdialog'),
  },
  dialog: { open: (page) => page.getByRole('button').click(), shown: (page) => page.getByRole('dialog') },
  'dropdown-menu': { open: (page) => page.getByRole('button').click(), shown: (page) => page.getByRole('menu') },
  popover: { open: (page) => page.getByRole('button').click(), shown: (page) => page.getByText('A popover') },
  sonner: { open: (page) => page.getByRole('button').click(), shown: (page) => page.getByText('Shift saved') },
  tooltip: { open: (page) => page.getByRole('button').hover(), shown: (page) => page.getByRole('tooltip') },
};

function fixedNow() {
  const now = new Date(process.env.FIXED_NOW ?? '');
  if (Number.isNaN(now.getTime())) {
    throw new TypeError('Run this from playwright.screens.config.ts, which sets FIXED_NOW');
  }
  return now;
}

async function openGalleryPage(browser: Browser, query: string) {
  const page = await browser.newPage({ deviceScaleFactor: 2, viewport: COMPUTER_VIEWPORT });
  await page.clock.setFixedTime(fixedNow());
  await page.goto(`${GALLERY}${query}`);
  await page.evaluate(() => document.fonts.ready);
  return page;
}

function missingSampleMessage(name: string) {
  return `src/shadcn/components/ui/${name}.tsx has no picture: add e2e/component-pictures/samples/${name}.tsx`;
}

const openedNames = Object.keys(openedComponents);
const sittingNames = componentNames.filter((name) => !openedNames.includes(name));

test.describe('when a component sits on the page', () => {
  let page: Page;

  test.beforeAll(async ({ browser }) => {
    page = await openGalleryPage(browser, '');
  });

  test.afterAll(async () => {
    await page.close();
  });

  for (const name of sittingNames) {
    test(name, async () => {
      const sample = page.locator(`[data-sample="${name}"]`);
      await expect(sample, missingSampleMessage(name)).toHaveCount(1);
      await expect(sample).toHaveScreenshot(['components', `${name}.png`], PICTURE_OPTIONS);
    });
  }
});

test.describe('when a component opens', () => {
  for (const [name, { open, shown }] of Object.entries(openedComponents)) {
    test(name, async ({ browser }) => {
      const page = await openGalleryPage(browser, `?only=${name}`);
      await expect(page.locator(`[data-sample="${name}"]`), missingSampleMessage(name)).toHaveCount(1);
      await open(page);
      await expect(shown(page)).toBeVisible();
      await expect(page).toHaveScreenshot(['components', `${name}.png`], PICTURE_OPTIONS);
      await page.close();
    });
  }
});
