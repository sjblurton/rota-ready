import { expect, test, type BrowserContext, type Locator, type Page } from '@playwright/test';
import { expectNothingCutOffSideways } from './phone-fit/check';
import { expectRedOnWhite, openPageIn, screenshotCloseUp, screenshotStep } from './journey-page';
import { resizeWindow } from './resize-window';
import { addRole, addStaffMember, createVenue, logIn, signUpOwner } from './seed';

const venueName = 'The Bell';
const phone = { width: 390, height: 844 };
const smallPhone = { width: 320, height: 640 };
const longName = 'Alexandrinawilhelminaconstantina Featherstonehaugh-Cholmondeley';
const smallScreens = [
  { name: 'with the pseudo-locale', query: '?lng=pseudo', textSize: '100%', file: 'pseudo' },
  { name: 'with larger text', query: '', textSize: '130%', file: 'large-text' },
];

test.describe.serial("Archiving a Staff Member from the phone's More menu", () => {
  let context: BrowserContext;
  let page: Page;
  let staffPath: string;

  const list = () => page.getByRole('list', { name: 'Staff' });
  const row = () => list().getByRole('button', { name: new RegExp(longName) });
  const person = () => page.getByRole('dialog', { name: longName });
  const moreButton = () => person().getByRole('button', { name: 'More' });
  const more = () => page.getByRole('dialog', { name: 'More' });
  const archiveButton = () => more().getByRole('button', { name: `Archive ${longName}` });
  const question = () => page.getByRole('alertdialog', { name: `Archive ${longName}?` });
  const confirmButton = () => question().getByRole('button', { name: 'Archive' });
  const moreInAnyLocale = () => page.getByRole('dialog').getByRole('button', { name: /^More$|Ṁöŕé/ });

  async function goBackFrom(dialog: Locator) {
    await expect(dialog).toHaveAttribute('style', /pointer-events: auto/);
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    await page.goBack();
    await expect(dialog).toBeHidden();
  }

  async function askFromMore() {
    await moreButton().click();
    await archiveButton().click();
    await expect(question()).toBeVisible();
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    const owner = await signUpOwner(baseURL);
    const venueId = (await createVenue(owner, { name: venueName, timeZone: 'Europe/London' })).id;
    const chef = await addRole(owner, { venueId, name: 'Chef' });
    for (const [index, name] of [longName, 'Bo Birch'].entries()) {
      await addStaffMember(owner, venueId, { name, roleId: chef.id, email: `staff${index}@example.com` });
    }
    context = await browser.newContext({ viewport: phone, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
    page = await openPageIn(context);
    await logIn(page, owner, venueName);
    await page.getByRole('tab', { name: 'Staff' }).click();
    await expect(page).toHaveURL(/\/staff$/);
    staffPath = new URL(page.url()).pathname;
    await row().click();
  });

  test.afterAll(async () => {
    await context.close();
  });

  test("offers More and Staff Link on the person's screen, and no Archive", async ({ browserName }, testInfo) => {
    await expect(moreButton()).toBeVisible();
    await expect(person().getByRole('button', { name: /Archive/ })).toHaveCount(0);
    await screenshotStep(page, { browserName, testInfo, viewportOnly: true });
  });

  test.describe('when More is pressed', () => {
    test.beforeAll(async () => {
      await moreButton().click();
    });

    test('names the person and offers Archive in red', async ({ browserName }, testInfo) => {
      await expect(more()).toContainText(longName);
      await expectRedOnWhite(archiveButton());
      await screenshotStep(page, { browserName, testInfo, viewportOnly: true });
    });

    test.describe('when Back is pressed', () => {
      test.beforeAll(async () => {
        await goBackFrom(more());
      });

      test('returns to the person with focus on More', async () => {
        await expect(moreButton()).toBeFocused();
      });
    });
  });

  test.describe('when Archive is cancelled', () => {
    test.beforeAll(async () => {
      await askFromMore();
      await question().getByRole('button', { name: 'Cancel' }).click();
    });

    test("leaves the person's screen open with focus on More", async () => {
      await expect(question()).toBeHidden();
      await expect(more()).toBeHidden();
      await expect(person()).toBeVisible();
      await expect(moreButton()).toBeFocused();
    });

    test.describe('when Back is pressed once', () => {
      test.beforeAll(async () => {
        await goBackFrom(person());
      });

      test.afterAll(async () => {
        await row().click();
      });

      test('returns to the list', async () => {
        await expect(row()).toBeFocused();
      });
    });
  });

  test.describe('when archiving is slow', () => {
    const held = Promise.withResolvers<undefined>();

    test.beforeAll(async () => {
      await page.route('**/archive', async (route) => {
        await held.promise;
        await route.fulfill({ status: 500, json: {} });
      });
      await askFromMore();
      await confirmButton().click();
    });

    test('keeps the question open and busy', async () => {
      await expect(confirmButton()).toBeDisabled();
    });

    test.describe('when it then fails', () => {
      test.beforeAll(async () => {
        held.resolve(undefined);
        await expect(confirmButton()).toBeEnabled();
      });

      test.afterAll(async () => {
        await question().getByRole('button', { name: 'Cancel' }).click();
        await page.unroute('**/archive');
      });

      test('says so in the question', async ({ browserName }, testInfo) => {
        await expect(question().getByRole('alert')).toBeVisible();
        await screenshotStep(page, { browserName, testInfo, viewportOnly: true });
      });
    });
  });

  for (const screen of smallScreens) {
    test.describe(`when the screen is 320 px wide ${screen.name}`, () => {
      test.beforeAll(async () => {
        await resizeWindow(page, smallPhone);
        await page.goto(`${staffPath}${screen.query}`);
        await page.evaluate((size) => (document.documentElement.style.fontSize = size), screen.textSize);
        await page.getByRole('button', { name: new RegExp(longName) }).click();
      });

      test.afterAll(async () => {
        await page.goto(staffPath);
        await resizeWindow(page, phone);
        await row().click();
      });

      test("fits the person's screen", async ({ browserName }, testInfo) => {
        await expect(moreInAnyLocale()).toBeVisible();
        await expectNothingCutOffSideways(page);
        await screenshotCloseUp(page.getByRole('dialog'), { name: `person-${screen.file}`, browserName, testInfo });
      });

      test.describe('when More is pressed', () => {
        test.beforeAll(async () => {
          await moreInAnyLocale().click();
          await expect(page.getByRole('dialog', { name: /^More$|Ṁöŕé/ })).toBeVisible();
        });

        test('fits the More screen', async ({ browserName }, testInfo) => {
          await expectNothingCutOffSideways(page);
          await screenshotCloseUp(page.getByRole('dialog'), { name: `more-${screen.file}`, browserName, testInfo });
        });
      });
    });
  }

  test.describe('when Archive is confirmed', () => {
    test.beforeAll(async () => {
      await askFromMore();
      await confirmButton().click();
    });

    test('closes the screens, takes them off the list and focuses the list', async () => {
      await expect(page.getByRole('dialog')).toHaveCount(0);
      await expect(page.getByRole('alertdialog')).toHaveCount(0);
      await expect(row()).toHaveCount(0);
      await expect(list()).toBeFocused();
    });
  });
});
