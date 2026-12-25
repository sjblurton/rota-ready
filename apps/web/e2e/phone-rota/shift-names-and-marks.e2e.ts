import { formatLocalDate } from '@rota-ready/shared';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { screenshotStep } from '../journey-page';
import { type Owner } from '../seed';
import { setUpPhoneRota, type PhoneRota, day, phone360, phone390, longNames } from './setup';
import { resizeWindow } from '../resize-window';

test.describe.serial('The phone Rota', () => {
  let context: BrowserContext;
  let page: Page;
  let owner: Owner;
  let draftWeek: string;
  let publishedWeek: string;
  let roleWeek: string;
  let grid: PhoneRota['grid'];
  let openWeek: PhoneRota['openWeek'];

  test.beforeAll(async ({ browser, baseURL }) => {
    ({ context, page, owner, draftWeek, publishedWeek, roleWeek, grid, openWeek } = await setUpPhoneRota(
      browser,
      baseURL,
    ));
  });

  test.afterAll(async () => {
    await context.close();
    await owner.api.dispose();
  });

  test('names each Shift with its warning, note, and answer', async ({ browserName }, testInfo) => {
    await resizeWindow(page, phone360);
    await openWeek(draftWeek);
    const third = longNames[2] ?? '';
    const tuesdayShown = formatLocalDate(day(draftWeek, 1));
    await expect(
      grid().getByRole('button', {
        name: new RegExp(
          String.raw`^Edit ${third}'s Shift on ${tuesdayShown}, 09:00–22:00\. has a warning, has a note`,
        ),
      }),
    ).toBeVisible();
    await openWeek(publishedWeek);
    await expect(
      grid().getByRole('button', {
        name: new RegExp(String.raw`^Edit ${longNames[0] ?? ''}'s Shift on .*\. Seen`),
      }),
    ).toBeVisible();
    await expect(
      grid().getByRole('button', {
        name: new RegExp(String.raw`^Edit ${longNames[5] ?? ''}'s Shift on .*\. Needs cover`),
      }),
    ).toBeVisible();
    await screenshotStep(page, { browserName, testInfo, name: 'published' });
  });

  test('marks Off, part-day Unavailable and a closed day, each with a name', async () => {
    await resizeWindow(page, phone360);
    await openWeek(draftWeek);
    const fourth = longNames[3] ?? '';
    await expect(grid().getByRole('button', { name: new RegExp(`^Add Shift for ${fourth}.*Unavailable$`) })).toHaveText(
      'Off',
    );
    const fridayShown = formatLocalDate(day(draftWeek, 4));
    await expect(
      grid().getByRole('button', {
        name: new RegExp(String.raw`^Add Shift for ${longNames[4] ?? ''}, ${fridayShown}\. Unavailable until 12:00`),
      }),
    ).toBeVisible();
    await expect(grid().getByRole('columnheader').nth(6).getByRole('img', { name: 'Closed' })).toBeVisible();
    await resizeWindow(page, phone390);
  });

  test('draws the Not seen mark, and does not name it as Seen', async () => {
    await openWeek(publishedWeek);
    const pending = grid().getByRole('button', {
      name: new RegExp(String.raw`^Edit ${longNames[1] ?? ''}'s Shift on .*\. Not seen`),
    });
    await expect(pending).toBeVisible();
    await expect(pending.locator('svg')).toHaveCount(1);
    await expect(
      grid().getByRole('button', { name: new RegExp(`^Edit ${longNames[1] ?? ''}'s Shift on .*Seen`) }),
    ).toHaveCount(0);
  });

  test('names a Role that is not the usual one in the Shift name', async () => {
    await openWeek(roleWeek);
    await expect(
      grid().getByRole('button', { name: new RegExp(`^Edit ${longNames[5] ?? ''}'s Shift on .*Waiter`) }),
    ).toBeVisible();
  });
});
