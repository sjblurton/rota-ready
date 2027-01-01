import { addDays } from '@rota-ready/shared';
import { expect, test, type BrowserContext, type Locator, type Page } from '@playwright/test';
import { openPageIn, pickTime, screenshotStep } from './journey-page';
import { resizeWindow } from './resize-window';
import {
  addRole,
  addShift,
  addStaffMember,
  createVenue,
  logIn,
  publishWeek,
  signUpOwner,
  thisWeekShownTo,
  weekHeadingName,
  type Owner,
} from './seed';

const venueName = 'The Bell';
const timeZone = 'Europe/London';
const phone360 = { width: 360, height: 740 };
const computer = { width: 1280, height: 800 };
const minimumTapHeight = 44;
const barPadding = 16;

let context: BrowserContext;
let page: Page;
let owner: Owner;
let venueId: string;
let draftWeek: string;
let publishedWeek: string;
let bar: Locator;
let publish: Locator;
let sendUpdates: Locator;
let more: Locator;

test.beforeAll(async ({ browser, baseURL }) => {
  owner = await signUpOwner(baseURL);
  venueId = (await createVenue(owner, { name: venueName, timeZone })).id;
  const chef = await addRole(owner, { venueId, name: 'Chef' });
  const ana = await addStaffMember(owner, venueId, { name: 'Ana Ash', roleId: chef.id, email: 'ana@example.com' });
  await addStaffMember(owner, venueId, { name: 'Bo Birch', roleId: chef.id, email: 'bo@example.com' });
  context = await browser.newContext({ viewport: phone360, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
  page = await openPageIn(context);
  await logIn(page, owner, venueName);
  draftWeek = addDays(await thisWeekShownTo(page, venueId), 7);
  publishedWeek = addDays(draftWeek, 7);
  for (const week of [draftWeek, publishedWeek]) {
    await addShift(
      owner,
      { id: venueId, timeZone },
      { staffMemberId: ana.id, date: addDays(week, 2), startTime: '09:00', endTime: '13:00' },
    );
  }
  await publishWeek(owner, { venueId, weekStart: publishedWeek });
  bar = page.getByRole('region', { name: 'Rota actions' });
  publish = bar.getByRole('button', { name: 'Publish' });
  sendUpdates = bar.getByRole('button', { name: 'Send Updates' });
  more = bar.getByRole('button', { name: 'More' });
});

test.afterAll(async () => {
  await context.close();
  await owner.api.dispose();
});

test.describe.serial('when the Owner opens a Draft Week on a phone', () => {
  test.beforeAll(async () => {
    await openWeek(draftWeek);
  });

  test('the bar offers Publish', async ({ browserName }, testInfo) => {
    await expect(publish).toBeVisible();
    await screenshotStep(page, { browserName, testInfo });
  });

  test('the page has no second Publish button', async () => {
    await expect(page.getByRole('button', { name: 'Publish' })).toHaveCount(1);
  });

  test('Publish is tall enough to tap', async () => {
    await expect.poll(async () => (await publish.boundingBox())?.height).toBeGreaterThanOrEqual(minimumTapHeight);
  });

  test('More is tall enough to tap', async () => {
    await expect.poll(async () => (await more.boundingBox())?.height).toBeGreaterThanOrEqual(minimumTapHeight);
  });

  test('More is as wide as Publish', async () => {
    const moreBox = await more.boundingBox();
    const publishBox = await publish.boundingBox();
    expect(moreBox?.width).toBe(publishBox?.width);
  });

  test('the bar sits at the bottom of the screen', async () => {
    const box = await bar.boundingBox();
    expect((box?.y ?? 0) + (box?.height ?? 0)).toBeCloseTo(phone360.height, 0);
  });

  test('scrolling to the end leaves the last row above the bar', async () => {
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    const barBox = await bar.boundingBox();
    const lastRow = await page.getByRole('table', { name: 'Rota' }).locator('tbody tr').last().boundingBox();
    expect((lastRow?.y ?? 0) + (lastRow?.height ?? 0)).toBeLessThanOrEqual(barBox?.y ?? 0);
  });
});

test.describe.serial('when the Owner asks to Publish from the bar', () => {
  test.beforeAll(async () => {
    await openWeek(draftWeek);
  });

  test('Publish opens its confirmation over the bar', async () => {
    await publish.click();
    await expect(page.getByRole('alertdialog')).toBeVisible();
  });

  test('the confirmation has its own Publish button', async () => {
    await expect(page.getByRole('alertdialog').getByRole('button', { name: 'Publish' })).toBeVisible();
  });

  test('Back returns focus to Publish', async () => {
    await page.getByRole('alertdialog').getByRole('button', { name: 'Back' }).click();
    await expect(publish).toBeFocused();
  });
});

test.describe.serial('when a Shift on a Published Week is changed', () => {
  test.beforeAll(async () => {
    await openWeek(publishedWeek);
  });

  test('the bar has no Publish before the change', async () => {
    await expect(publish).toHaveCount(0);
  });

  test('the bar has no Send Updates before the change', async () => {
    await expect(sendUpdates).toHaveCount(0);
  });

  test('More fills the bar on its own', async ({ browserName }, testInfo) => {
    await expect.poll(async () => (await more.boundingBox())?.width).toBe(phone360.width - barPadding * 2);
    await screenshotStep(page, { browserName, testInfo, name: 'more-alone' });
  });

  test('pressing the Shift opens Edit Shift', async () => {
    await page
      .getByRole('table', { name: 'Rota' })
      .getByRole('button', { name: /Ana Ash's Shift on .*09:00–13:00/ })
      .click();
    await expect(page.getByRole('dialog', { name: 'Edit Shift' })).toBeVisible();
  });

  test('saving a later start closes Edit Shift', async () => {
    const edit = page.getByRole('dialog', { name: 'Edit Shift' });
    await pickTime(edit, 'Start', '10:00');
    await edit.getByRole('button', { name: 'Save changes' }).click();
    await expect(edit).toBeHidden();
  });

  test('the bar then offers Send Updates', async ({ browserName }, testInfo) => {
    await expect(sendUpdates).toBeVisible();
    await screenshotStep(page, { browserName, testInfo });
  });

  test('Send Updates asks to confirm', async () => {
    await sendUpdates.click();
    await expect(page.getByRole('alertdialog')).toBeVisible();
  });

  test('confirming sends them', async () => {
    await page.getByRole('alertdialog').getByRole('button', { name: 'Send Updates' }).click();
    await expect(page.getByRole('alertdialog').getByRole('button', { name: 'Done' })).toBeVisible();
  });

  test('Done leaves no Send Updates in the bar', async () => {
    await page.getByRole('alertdialog').getByRole('button', { name: 'Done' }).click();
    await expect(sendUpdates).toHaveCount(0);
  });
});

test.describe.serial('when the window is as wide as a computer', () => {
  test.beforeAll(async () => {
    await resizeWindow(page, computer);
    await openWeek(draftWeek);
  });

  test.afterAll(async () => {
    await resizeWindow(page, phone360);
  });

  test('there is no bar', async () => {
    await expect(bar).toHaveCount(0);
  });

  test('Publish is still on the page', async () => {
    await expect(page.getByRole('button', { name: 'Publish' })).toBeVisible();
  });
});

async function openWeek(week: string) {
  await page.goto(`/venues/${venueId}/rota/${week}`);
  await expect(page.getByRole('heading', { name: weekHeadingName(week) })).toBeVisible();
}
