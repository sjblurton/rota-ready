import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { openSection, screenshotStep } from '../journey-page';
import { type Owner } from '../seed';
import { setUpPhoneRota, type PhoneRota, minimumTapHeight, phone360, phone390 } from './setup';
import { resizeWindow } from '../resize-window';

const warningsButtonName = /^\d+ warnings?\. Tap to (see|hide)\.$/;

test.describe.serial('The phone Rota', () => {
  let context: BrowserContext;
  let page: Page;
  let owner: Owner;
  let draftWeek: string;
  let openWeek: PhoneRota['openWeek'];
  let sidewaysScroll: PhoneRota['sidewaysScroll'];

  test.beforeAll(async ({ browser, baseURL }) => {
    ({ context, page, owner, draftWeek, openWeek, sidewaysScroll } = await setUpPhoneRota(browser, baseURL));
  });

  test.afterAll(async () => {
    await context.close();
    await owner.api.dispose();
  });

  test('shows the Department in a dropdown with its status, and changes Department from it', async () => {
    await resizeWindow(page, phone390);
    await openWeek(draftWeek);
    await expect(page.getByRole('tablist', { name: 'Departments' })).toHaveCount(0);
    const departments = page.getByRole('combobox', { name: 'Departments' });
    await expect(departments.locator('option:checked')).toHaveText('Kitchen');
    await expect(page.getByRole('main').getByText('Draft', { exact: true })).toBeVisible();
    await departments.selectOption({ label: 'Pastry and bakery production (Draft)' });
    await expect(page).toHaveURL(/department=/);
    await expect(departments.locator('option:checked')).toHaveText('Pastry and bakery production');
    await expect(page.getByRole('main')).toContainText('Nobody is on this Rota yet');
  });

  test('shows the Department chosen with the arrow keys straight away, while the Rota loads', async () => {
    await resizeWindow(page, phone390);
    await openWeek(draftWeek);
    const departments = page.getByRole('combobox', { name: 'Departments' });
    const third = await departments.locator('option').nth(2).getAttribute('value');
    const { promise: released, resolve: release }: PromiseWithResolvers<void> = Promise.withResolvers();
    await page.route(/\/departments\/[^/]+\/rotas\/[^/]+$/, async (route) => {
      await released;
      await route.continue();
    });
    await departments.focus();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    await expect(departments).toHaveValue(third ?? '');
    release();
    await expect(page).toHaveURL(new RegExp(`department=${third ?? ''}`));
    await expect(departments).toHaveValue(third ?? '');
    await page.unroute(/\/departments\/[^/]+\/rotas\/[^/]+$/);
  });

  test('shows every line of an open warnings list when the screen gets narrower', async () => {
    await resizeWindow(page, { width: 800, height: phone360.height });
    await openWeek(draftWeek);
    await page.getByRole('status').getByRole('button', { name: warningsButtonName }).click();
    await expect(page.getByRole('list', { name: 'Other warnings' })).toBeVisible();

    await resizeWindow(page, phone360);

    const region = page.getByRole('region', { name: warningsButtonName });
    await expect
      .poll(async () => {
        const opened = await region.boundingBox();
        const lastLine = await region.getByRole('listitem').last().boundingBox();
        if (!opened || !lastLine) {
          return false;
        }
        return lastLine.y + lastLine.height <= opened.y + opened.height;
      })
      .toBe(true);
    await resizeWindow(page, phone390);
  });

  test('keeps the warnings to one line until they are tapped, with no Key on the page', async ({
    browserName,
  }, testInfo) => {
    await openWeek(draftWeek);
    const warnings = page.getByRole('status').getByRole('button', { name: warningsButtonName });
    const warningList = page.getByRole('list', { name: /warnings/i });
    await expect(warnings).toHaveAttribute('aria-expanded', 'false');
    const height = (await warnings.boundingBox())?.height;
    expect(height).toBeGreaterThanOrEqual(minimumTapHeight);
    expect(height).toBeLessThan(minimumTapHeight * 1.5);
    await expect(page.getByRole('button', { name: 'Key', exact: true })).toHaveCount(0);
    await expect(warningList).toHaveCount(0);
    await screenshotStep(page, { browserName, testInfo, name: 'warnings-closed' });

    await openSection(warnings, page.locator('body'));

    await expect(warnings).toHaveText(/Tap to hide\.$/);
    await expect(page.getByText('You can still save and Publish.')).toBeVisible();
    await expect(warningList.first()).toBeVisible();
    expect(await sidewaysScroll()).toBeLessThanOrEqual(0);
    await screenshotStep(page, { browserName, testInfo, name: 'warnings-open' });

    await warnings.click();

    await expect(warningList).toHaveCount(0);
  });
});

test.describe.serial('when the warnings are open and the Owner changes to a Department with none', () => {
  let context: BrowserContext;
  let page: Page;
  let owner: Owner;

  const warnings = () => page.getByRole('status').getByRole('button', { name: warningsButtonName });
  const departments = () => page.getByRole('combobox', { name: 'Departments' });

  test.beforeAll(async ({ browser, baseURL }) => {
    const rota = await setUpPhoneRota(browser, baseURL);
    ({ context, page, owner } = rota);
    await rota.openWeek(rota.draftWeek);
    await openSection(warnings(), page.locator('body'));
  });

  test.afterAll(async () => {
    await context.close();
    await owner.api.dispose();
  });

  test('takes the warnings line away', async () => {
    await departments().selectOption({ label: 'Pastry and bakery production (Draft)' });
    await expect(warnings()).toHaveCount(0);
  });

  test('brings it back closed for the Department that has them', async () => {
    await departments().selectOption({ label: 'Kitchen (Draft)' });
    await expect(warnings()).toHaveAttribute('aria-expanded', 'false');
  });
});
