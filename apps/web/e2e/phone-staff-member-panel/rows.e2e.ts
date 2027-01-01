import { addDays } from '@rota-ready/shared';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { screenshotCloseUp, screenshotStep } from '../journey-page';
import { resizeWindow } from '../resize-window';
import { addShift, type Owner } from '../seed';
import { addMorningShift, addTeam, logInOn, openWeek, phone, phone360, SATURDAY, setUpVenue, timeZone } from './setup';

const minimumTapHeight = 44;
const sizes = [phone360, { width: 384, height: 832 }, { width: 412, height: 915 }];

let owner: Owner;
let venueId: string;
let context: BrowserContext;
let page: Page;
let draftWeek: string;

test.beforeAll(async ({ browser, baseURL }) => {
  ({ owner, venueId } = await setUpVenue(baseURL));
  const { ana, long, cy } = await addTeam(owner, venueId);
  ({ context, page, draftWeek } = await logInOn(browser, owner, phone));
  await addMorningShift(owner, { venueId, staffMemberId: ana.id, date: addDays(draftWeek, SATURDAY) });
  await addMorningShift(owner, { venueId, staffMemberId: cy.id, date: addDays(draftWeek, SATURDAY) });
  for (const day of [0, 1, 2, 3, 4, 5, 6]) {
    await addShift(
      owner,
      { id: venueId, timeZone },
      { staffMemberId: long.id, date: addDays(draftWeek, day), startTime: '09:00', endTime: '17:00' },
    );
  }
});

test.afterAll(async () => {
  await context.close();
});

test.describe.serial('when the Rota is on a 360 px phone', () => {
  test.beforeAll(async () => {
    await openWeek(page, { venueId, week: draftWeek });
  });

  test('the name row is one 44 px line', async ({ browserName }, testInfo) => {
    const box = await page.getByRole('button', { name: /^Ana Ash/ }).boundingBox();
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(minimumTapHeight);
    expect(box?.height ?? 0).toBeLessThan(minimumTapHeight * 1.5);
    await screenshotStep(page, { browserName, testInfo });
    await screenshotCloseUp(page.getByRole('table', { name: 'Rota' }).locator('tbody').first(), {
      name: 'row-header',
      browserName,
      testInfo,
    });
  });

  test('no row has a Remove button', async () => {
    await expect(
      page.getByRole('table', { name: 'Rota' }).getByRole('button', { name: /^Remove .* from this week$/i }),
    ).toHaveCount(0);
  });
});

test.describe.serial('when the Rota is shown at each width and text size', () => {
  test.beforeAll(async () => {
    await openWeek(page, { venueId, week: draftWeek });
  });

  for (const size of sizes) {
    for (const textSize of [100, 115, 130]) {
      test(`every row’s hours line up on the right at ${size.width} px and ${textSize}% text`, async ({
        browserName,
      }, testInfo) => {
        await resizeWindow(page, size);
        await page.addStyleTag({
          content: `html { font-size: ${textSize}%; -webkit-text-size-adjust: ${textSize}%; text-size-adjust: ${textSize}%; }`,
        });
        await screenshotStep(page, { browserName, testInfo });
        const rows = await hoursOfEachRow();
        expect(rows.length).toBeGreaterThan(2);
        expect(new Set(rows.map(({ right }) => right)).size).toBe(1);
      });

      test(`no name runs into its hours at ${size.width} px and ${textSize}% text`, async () => {
        const rows = await hoursOfEachRow();
        expect(rows.length).toBeGreaterThan(2);
        expect(rows.filter(({ clear }) => !clear)).toEqual([]);
      });
    }
  }
});

async function hoursOfEachRow() {
  const rows = await page.getByRole('table', { name: 'Rota' }).evaluate((table) =>
    [...table.querySelectorAll('tbody')].map((row) => {
      const opener = row.querySelector(':scope th button[aria-describedby]');
      const [left, hours] = [...(opener?.querySelector(':scope > span')?.children ?? [])];
      const box = opener?.getBoundingClientRect();
      if (!left || !hours || !box) {
        return null;
      }
      let drawnRight = left.getBoundingClientRect().right;
      const texts = document.createTreeWalker(left, NodeFilter.SHOW_TEXT);
      for (let text = texts.nextNode(); text; text = texts.nextNode()) {
        const range = document.createRange();
        range.selectNodeContents(text);
        let textRight = range.getBoundingClientRect().right;
        for (let parent = text.parentElement; parent && parent !== left; parent = parent.parentElement) {
          if (getComputedStyle(parent).overflowX !== 'visible') {
            textRight = Math.min(textRight, parent.getBoundingClientRect().right);
          }
        }
        drawnRight = Math.max(drawnRight, textRight);
      }
      const hoursBox = hours.getBoundingClientRect();
      return { right: Math.round(box.right - hoursBox.right), clear: drawnRight <= hoursBox.left };
    }),
  );
  return rows.filter((row) => row !== null);
}
