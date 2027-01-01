import { addDays } from '@rota-ready/shared';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { screenshotCloseUp, screenshotStep } from '../journey-page';
import { resizeWindow } from '../resize-window';
import { addShift, type Owner } from '../seed';
import {
  addMorningShift,
  addTeam,
  logInOn,
  longName,
  openWeek,
  phone,
  phone360,
  SATURDAY,
  setUpVenue,
  timeZone,
} from './setup';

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

for (const size of [phone360, { width: 384, height: 832 }]) {
  test.describe.serial(`when a Staff Member has a long name on a ${size.width} px phone`, () => {
    test.beforeAll(async () => {
      await resizeWindow(page, size);
      await openWeek(page, { venueId, week: draftWeek });
    });

    test(`the long name keeps to one line at ${size.width} px`, async () => {
      const short = await page.getByRole('table', { name: 'Rota' }).getByText('Ana Ash', { exact: true }).boundingBox();
      const long = await page.getByRole('table', { name: 'Rota' }).getByText(longName, { exact: true }).boundingBox();
      expect(long?.height ?? 0).toBeLessThanOrEqual((short?.height ?? 0) + 2);
    });

    test(`the panel is titled with the full name at ${size.width} px`, async ({ browserName }, testInfo) => {
      await page.getByRole('button', { name: /^Bartholomew/ }).click();
      await expect(page.getByRole('dialog', { name: longName })).toBeVisible();
      await screenshotCloseUp(page.getByRole('dialog', { name: longName }), {
        name: 'long-name-panel',
        browserName,
        testInfo,
      });
    });

    test(`the Staff Link button is wholly on screen at ${size.width} px`, async () => {
      await expect(page.getByRole('button', { name: `Staff Link for ${longName}` })).toBeInViewport({ ratio: 1 });
    });

    test(`the button opens the Staff Link at ${size.width} px`, async ({ browserName }, testInfo) => {
      await page.getByRole('button', { name: `Staff Link for ${longName}` }).click();
      await expect(
        page.getByRole('dialog', { name: 'Staff Link', exact: true }).getByRole('link', { name: 'Open' }),
      ).toBeVisible();
      await screenshotStep(page, { browserName, testInfo, viewportOnly: true });
    });

    test(`the Staff Link does not scroll sideways at ${size.width} px`, async () => {
      await expect
        .poll(() =>
          page
            .getByRole('dialog', { name: 'Staff Link', exact: true })
            .evaluate((dialog) =>
              [dialog, ...dialog.querySelectorAll('[data-slot="dialog-body"]')].map(
                (box) => box.scrollWidth - box.clientWidth,
              ),
            ),
        )
        .toEqual([0, 0]);
    });
  });
}

test.describe.serial('when the Owner points a mouse at a name', () => {
  let mouse: Awaited<ReturnType<typeof logInOn>>;

  test.beforeAll(async ({ browser }) => {
    mouse = await logInOn(browser, owner, { viewport: phone360 });
    await openWeek(mouse.page, { venueId, week: draftWeek });
  });

  test.afterAll(async () => {
    await mouse.context.close();
  });

  test('a name shown whole gets no tooltip', async () => {
    await mouse.page.getByRole('table', { name: 'Rota' }).getByText('Ana Ash', { exact: true }).hover();
    await expect(mouse.page.getByRole('tooltip')).toHaveCount(0);
  });

  test('a cut name is shown whole in a tooltip', async () => {
    await mouse.page.getByRole('table', { name: 'Rota' }).getByText(longName, { exact: true }).hover();
    await expect(mouse.page.getByRole('tooltip')).toHaveText(longName);
  });
});
