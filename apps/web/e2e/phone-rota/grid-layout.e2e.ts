import AxeBuilder from '@axe-core/playwright';
import { formatDayOfMonth, formatShortWeekday } from '@rota-ready/shared';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { screenshotStep } from '../journey-page';
import { type Owner } from '../seed';
import { setUpPhoneRota, type PhoneRota, minimumTapHeight, phone360, phone390, longNames } from './setup';
import { resizeWindow } from '../resize-window';

const phones = [phone360, phone390];

test.describe.serial('The phone Rota', () => {
  let context: BrowserContext;
  let page: Page;
  let owner: Owner;
  let draftWeek: string;
  let publishedWeek: string;
  let pastWeek: string;
  let grid: PhoneRota['grid'];
  let openWeek: PhoneRota['openWeek'];
  let sidewaysScroll: PhoneRota['sidewaysScroll'];

  async function faintestPlus() {
    return grid()
      .getByRole('button', { name: /^Add Shift/ })
      .evaluateAll((buttons) => {
        const context = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
        function luminanceOf(...colours: string[]) {
          if (!context) {
            throw new Error('no canvas');
          }
          for (const colour of colours) {
            context.fillStyle = colour;
            context.fillRect(0, 0, 1, 1);
          }
          const [red = 0, green = 0, blue = 0] = [...context.getImageData(0, 0, 1, 1).data].map((channel) => {
            const share = channel / 255;
            return share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
          });
          return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
        }
        return Math.min(
          ...buttons.flatMap((button) => {
            const plus = button.querySelector('svg');
            const style = getComputedStyle(button);
            if (!plus || style.backgroundImage !== 'none') {
              return [];
            }
            const box = luminanceOf(style.backgroundColor);
            const mark = luminanceOf(style.backgroundColor, getComputedStyle(plus).color);
            return [(box + 0.05) / (mark + 0.05)];
          }),
        );
      });
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    ({ context, page, owner, draftWeek, publishedWeek, pastWeek, grid, openWeek, sidewaysScroll } =
      await setUpPhoneRota(browser, baseURL));
  });

  test.afterAll(async () => {
    await context.close();
    await owner.api.dispose();
  });

  for (const phone of phones) {
    test(`fits ${phone.width} px with a full Week, long names and five Departments, and shows each Shift once`, async ({
      browserName,
    }, testInfo) => {
      await resizeWindow(page, phone);
      await openWeek(draftWeek);
      expect(await sidewaysScroll()).toBeLessThanOrEqual(0);
      const table = await grid().boundingBox();
      expect(table?.x).toBeGreaterThanOrEqual(0);
      expect((table?.x ?? 0) + (table?.width ?? 0)).toBeLessThanOrEqual(phone.width);
      await expect(grid()).toHaveCount(1);
      await expect(page.getByRole('button', { name: /^Edit .* Shift on/ })).toHaveCount(11);
      await expect(page.getByRole('combobox', { name: 'Departments' })).toHaveValue(/.+/);
      await screenshotStep(page, { browserName, testInfo, name: String(phone.width) });
    });
  }

  test('makes every tap target at least 44 px high', async () => {
    await resizeWindow(page, phone360);
    await openWeek(draftWeek);
    const heights = await grid()
      .getByRole('button')
      .evaluateAll((buttons) => buttons.map((button) => button.getBoundingClientRect().height));
    expect(heights.length).toBeGreaterThan(30);
    expect(Math.min(...heights)).toBeGreaterThanOrEqual(minimumTapHeight);
    const widths = await grid()
      .getByRole('button')
      .evaluateAll((buttons) => buttons.map((button) => Math.floor(button.getBoundingClientRect().width)));
    test
      .info()
      .annotations.push({ type: 'narrowest tap target at 360 px', description: `${Math.min(...widths)} px wide` });
    await resizeWindow(page, phone390);
  });

  test('keeps the days in view while scrolling down', async () => {
    await openWeek(draftWeek);
    await page.evaluate(() => window.scrollTo(0, 1500));
    const head = await grid().getByRole('columnheader').first().boundingBox();
    expect(head?.y).toBeGreaterThanOrEqual(0);
    expect(head?.y).toBeLessThan(2);
    await page.evaluate(() => window.scrollTo(0, 0));
  });

  test('heads each day with a 13 px weekday over a 17 px bold date', async () => {
    await openWeek(draftWeek);
    const monday = grid().getByRole('columnheader').first();
    await expect(monday.getByText(formatShortWeekday(draftWeek), { exact: true })).toHaveCSS('font-size', '13px');
    const date = monday.getByText(formatDayOfMonth(draftWeek), { exact: true });
    await expect(date).toHaveCSS('font-size', '17px');
    await expect(date).toHaveCSS('font-weight', '700');
  });

  test('shows the hours against the target, on the line of the name, with no separate maximum', async () => {
    await openWeek(draftWeek);
    const first = grid().getByRole('button', { name: new RegExp(`^${longNames[0] ?? ''}`) });
    await expect(first).toHaveAccessibleName(/56h of 40h$/);
    await expect(first).not.toContainText('max');
  });

  test('keeps every box in a row the same height, and opens Add a Shift from a closed day', async () => {
    await openWeek(draftWeek);
    const third = longNames[2] ?? '';
    const row = grid()
      .getByRole('row')
      .filter({ has: page.getByRole('button', { name: new RegExp(third) }) });
    const boxes = row.last().getByRole('button');
    await expect(boxes).toHaveCount(7);
    const heights = await boxes.evaluateAll((all) => all.map((box) => Math.round(box.getBoundingClientRect().height)));
    expect(new Set(heights).size).toBe(1);
    await boxes.nth(6).click();
    await expect(page.getByRole('dialog', { name: 'Add a Shift' })).toBeVisible();
    await page.keyboard.press('Escape');
  });

  test('draws every plus at 3:1 or more on an empty, a past and a closed box', async () => {
    await openWeek(draftWeek);
    expect(await faintestPlus()).toBeGreaterThanOrEqual(3);
    await openWeek(pastWeek);
    expect(await faintestPlus()).toBeGreaterThanOrEqual(3);
  });

  test('keeps Remove from this Rota reachable from the name, on a row with no Shifts', async () => {
    await openWeek(draftWeek);
    const fourth = longNames[3] ?? '';
    await expect(grid().getByRole('button', { name: `Remove ${fourth} from this week` })).toHaveCount(0);
    await grid()
      .getByRole('button', { name: new RegExp(`^${fourth}`) })
      .click();
    const panel = page.getByRole('dialog', { name: fourth });
    await expect(panel.getByRole('button', { name: 'Remove from this Week' })).toBeVisible();
    await page.keyboard.press('Escape');
  });

  test('has no serious colour or other accessibility violations at 360 px', async () => {
    await resizeWindow(page, phone360);
    await openWeek(draftWeek);
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
    expect(
      violations
        .filter(({ impact }) => impact === 'serious' || impact === 'critical')
        .map(({ id, nodes }) => `${id}: ${nodes.map(({ html }) => html).join(' | ')}`),
    ).toEqual([]);
    await openWeek(publishedWeek);
    const published = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
    expect(
      published.violations
        .filter(({ impact }) => impact === 'serious' || impact === 'critical')
        .map(({ id, nodes }) => `${id}: ${nodes.map(({ html }) => html).join(' | ')}`),
    ).toEqual([]);
  });

  test('keeps a long name and its hours on one line at 360 px, and opens the panel from the hours', async () => {
    await resizeWindow(page, phone360);
    await openWeek(draftWeek);
    const name = grid().getByText(longNames[5] ?? '', { exact: true });
    const hours = grid().getByText(/of 37h 30m$/);
    await expect(hours).toBeVisible();
    const nameBox = await name.boundingBox();
    const hoursBox = await hours.boundingBox();
    expect((nameBox?.x ?? 0) + (nameBox?.width ?? 0)).toBeLessThanOrEqual(hoursBox?.x ?? 0);
    expect(hoursBox?.y).toBeLessThan((nameBox?.y ?? 0) + (nameBox?.height ?? 0));
    expect((hoursBox?.x ?? 0) + (hoursBox?.width ?? 0)).toBeLessThanOrEqual(phone360.width);
    expect(await hours.evaluate((line) => line.scrollWidth > line.clientWidth)).toBe(false);
    expect(await sidewaysScroll()).toBeLessThanOrEqual(0);
    await hours.tap();
    await expect(page.getByRole('dialog', { name: longNames[5] ?? '' })).toBeVisible();
    await expect(page.locator('[data-slot="popover-content"]')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await resizeWindow(page, phone390);
  });
});
