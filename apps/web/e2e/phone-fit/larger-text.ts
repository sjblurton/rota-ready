import { expect, test, type Page } from '@playwright/test';
import { screenshotStep } from '../journey-page';
import { resizeWindow } from '../resize-window';
import { expectNothingCutOffSideways } from './check';

export const smallAndLargerText = [
  { width: 320, height: 640, textSize: '100%' },
  { width: 320, height: 640, textSize: '130%' },
  { width: 320, height: 640, textSize: '150%' },
  { width: 360, height: 740, textSize: '130%' },
  { width: 360, height: 740, textSize: '150%' },
  { width: 390, height: 844, textSize: '130%' },
  { width: 390, height: 844, textSize: '150%' },
];

export const headerRows = [
  { width: 320, height: 640, rows: 2 },
  { width: 360, height: 740, rows: 2 },
  { width: 375, height: 667, rows: 1 },
  { width: 390, height: 844, rows: 1 },
];

type ExpectFitsAtEverySizeArguments = {
  browserName: string;
  testInfo: ReturnType<typeof test.info>;
  sizes?: typeof smallAndLargerText;
};

export async function expectFitsAtEverySize(
  page: Page,
  { browserName, testInfo, sizes = smallAndLargerText }: ExpectFitsAtEverySizeArguments,
) {
  for (const { textSize, ...size } of sizes) {
    await test.step(`${size.width} px with ${textSize} text`, async () => {
      await resizeWindow(page, size);
      await page.evaluate((fontSize) => (document.documentElement.style.fontSize = fontSize), textSize);
      await screenshotStep(page, { browserName, testInfo, name: `${size.width}-${textSize}`, viewportOnly: true });
      await expectNothingCutOffSideways(page);
    });
  }
}

function rowsIn(header: Element) {
  const boxes = [...header.querySelectorAll('a')].map((link) => link.getBoundingClientRect());
  const middles = boxes.map((box) => box.top + box.height / 2).toSorted((a, b) => a - b);
  return middles.filter((middle, index) => index === 0 || middle - (middles[index - 1] ?? 0) > 10).length;
}

export async function expectHeaderRows(page: Page, allowed: typeof headerRows) {
  for (const { rows, ...size } of allowed) {
    await test.step(`${size.width} px`, async () => {
      await resizeWindow(page, size);
      await expect.poll(() => page.getByRole('banner').evaluate(rowsIn)).toBeLessThanOrEqual(rows);
    });
  }
}
