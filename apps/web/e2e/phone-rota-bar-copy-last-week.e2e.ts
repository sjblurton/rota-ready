import { addDays } from '@rota-ready/shared';
import { expect, test, type BrowserContext, type Locator, type Page } from '@playwright/test';
import { openPageIn, screenshotStep } from './journey-page';
import {
  addRole,
  addShift,
  addStaffMember,
  createVenue,
  logIn,
  signUpOwner,
  thisWeekShownTo,
  weekHeadingName,
  type Owner,
} from './seed';

const venueName = 'The Bell';
const timeZone = 'Europe/London';
const phone360 = { width: 360, height: 740 };
const bigButtonHeight = 64;
const copiedShiftName = /Ana Ash's Shift on .*09:00–13:00/;

let context: BrowserContext;
let page: Page;
let owner: Owner;
let venueId: string;
let emptyWeek: string;
let filledByButtonWeek: string;
let filledFromMoreWeek: string;
let slowCopyWeek: string;
let weekWithNothingBefore: string;
let more: Locator;
let moreScreen: Locator;
let copyInMore: Locator;
let bigCopy: Locator;

test.beforeAll(async ({ browser, baseURL }) => {
  owner = await signUpOwner(baseURL);
  venueId = (await createVenue(owner, { name: venueName, timeZone })).id;
  const chef = await addRole(owner, { venueId, name: 'Chef' });
  const ana = await addStaffMember(owner, venueId, { name: 'Ana Ash', roleId: chef.id, email: 'ana@example.com' });
  context = await browser.newContext({ viewport: phone360, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
  page = await openPageIn(context);
  await logIn(page, owner, venueName);
  const thisWeek = await thisWeekShownTo(page, venueId);
  weekWithNothingBefore = addDays(thisWeek, -7);
  emptyWeek = addDays(thisWeek, 7);
  filledByButtonWeek = addDays(thisWeek, 21);
  filledFromMoreWeek = addDays(thisWeek, 35);
  slowCopyWeek = addDays(thisWeek, 49);
  for (const week of [emptyWeek, filledByButtonWeek, filledFromMoreWeek, slowCopyWeek]) {
    await addShift(
      owner,
      { id: venueId, timeZone },
      { staffMemberId: ana.id, date: addDays(week, -5), startTime: '09:00', endTime: '13:00' },
    );
  }
  more = page.getByRole('region', { name: 'Rota actions' }).getByRole('button', { name: 'More' });
  moreScreen = page.getByRole('dialog', { name: 'More' });
  copyInMore = moreScreen.getByRole('button', { name: 'Copy Last Week' });
  bigCopy = page.getByRole('main').getByRole('button', { name: 'Copy Last Week' });
});

test.afterAll(async () => {
  await context.close();
  await owner.api.dispose();
});

test.describe.serial('when the Week is empty and last Week has Shifts', () => {
  test.beforeAll(async () => {
    await openWeek(emptyWeek);
  });

  test('one Copy Last Week button is on the Rota', async ({ browserName }, testInfo) => {
    await expect(bigCopy).toHaveCount(1);
    await screenshotStep(page, { browserName, testInfo });
  });

  test('it is a big button', async () => {
    await expect.poll(async () => (await bigCopy.boundingBox())?.height).toBe(bigButtonHeight);
  });

  test('its block runs the width of the phone', async () => {
    const ruledBlock = await bigCopy.locator('..').boundingBox();
    expect(ruledBlock).toMatchObject({ x: 0, width: phone360.width });
  });

  test('there is no Draft with AI button', async () => {
    await expect(page.getByRole('main').getByRole('button', { name: 'Draft with AI' })).toHaveCount(0);
  });

  test('More offers Copy Last Week too', async () => {
    await more.click();
    await expect(copyInMore).toBeVisible();
  });

  test('More offers Add someone to the Rota', async () => {
    await expect(moreScreen.getByRole('button', { name: 'Add someone to the Rota' })).toBeVisible();
  });

  test('Escape closes More', async () => {
    await page.keyboard.press('Escape');
    await expect(moreScreen).toBeHidden();
  });
});

test.describe.serial('when no earlier Week has Shifts', () => {
  test.beforeAll(async () => {
    await openWeek(weekWithNothingBefore);
  });

  test('the bar still has More', async () => {
    await expect(more).toBeVisible();
  });

  test('there is no Copy Last Week button', async () => {
    await expect(page.getByRole('button', { name: 'Copy Last Week' })).toHaveCount(0);
  });
});

test.describe.serial('when Copy Last Week is chosen with the big button', () => {
  test.beforeAll(async () => {
    await openWeek(filledByButtonWeek);
  });

  test("last Week's Shift is copied in", async () => {
    await bigCopy.click();
    await expect(page.getByRole('button', { name: copiedShiftName })).toBeVisible();
  });

  test('the Copy Last Week button goes', async () => {
    await expect(page.getByRole('button', { name: 'Copy Last Week' })).toHaveCount(0);
  });

  test('focus moves to the Week heading', async () => {
    await expect(page.getByRole('heading', { level: 2 })).toBeFocused();
  });
});

test.describe.serial('when Copy Last Week is chosen in More', () => {
  test.beforeAll(async () => {
    await openWeek(filledFromMoreWeek);
    await more.click();
  });

  test('More closes', async () => {
    await copyInMore.click();
    await expect(moreScreen).toBeHidden();
  });

  test("last Week's Shift is copied in", async () => {
    await expect(page.getByRole('button', { name: copiedShiftName })).toBeVisible();
  });

  test('focus returns to More', async () => {
    await expect(more).toBeFocused();
  });
});

test.describe.serial('when Copy Last Week, chosen in More, is still running', () => {
  const { promise: copyHeld, resolve: releaseCopy }: PromiseWithResolvers<void> = Promise.withResolvers();

  test.beforeAll(async () => {
    await openWeek(slowCopyWeek);
    await page.route(/\/copy-last-week$/, async (route) => {
      await copyHeld;
      await route.continue();
    });
    await more.click();
  });

  test.afterAll(async () => {
    releaseCopy();
    await page.unrouteAll({ behavior: 'wait' });
  });

  test('More closes without waiting', async () => {
    await copyInMore.click();
    await expect(moreScreen).toBeHidden();
  });

  test('the big button is disabled', async () => {
    await expect(bigCopy).toBeDisabled();
  });

  test('the Shift arrives once the copy finishes', async () => {
    releaseCopy();
    await expect(page.getByRole('button', { name: copiedShiftName })).toBeVisible();
  });
});

async function openWeek(week: string) {
  await page.goto(`/venues/${venueId}/rota/${week}`);
  await expect(page.getByRole('heading', { name: weekHeadingName(week) })).toBeVisible();
}
