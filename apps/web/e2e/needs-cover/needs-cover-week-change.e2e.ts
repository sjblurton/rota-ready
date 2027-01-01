import { addDays } from '@rota-ready/shared';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { screenshotStep } from '../journey-page';
import { settledBox } from '../phone-dialogs/setup';
import { resizeWindow } from '../resize-window';
import { addDepartment, clickWeekLinkWithoutWaiting, goToWeek, weekHeadingName } from '../seed';
import { centreOf } from '../swipe';
import { setUpNeedsCover, type NeedsCoverVenue } from './setup';

const phone360 = { width: 360, height: 740 };
const phone = { width: 390, height: 844 };
const slowRunnerMarginMs = 10_000;
const longEnoughToHaveOpenedMs = 300;

let venue: NeedsCoverVenue;
let page: Page;
let listedWeek: string;
let followingWeek: string;
let threeLine: Locator;
let names: Locator;
let editShift: Locator;

test.beforeAll(async ({ browser, baseURL }) => {
  venue = await setUpNeedsCover(browser, baseURL);
  page = venue.page;
  listedWeek = venue.firstWeek;
  followingWeek = addDays(listedWeek, 7);
  await venue.threeRequests(listedWeek);
  const needsCover = page.getByRole('region', { name: 'Needs cover' });
  threeLine = needsCover.getByRole('button', { name: /^3 Shifts need cover\. Tap to/ });
  names = needsCover.getByRole('listitem').getByRole('button');
  editShift = page.getByRole('dialog', { name: 'Edit Shift' });
});

test.afterEach(async ({ browserName }, testInfo) => {
  await screenshotStep(page, { browserName, testInfo });
});

test.afterAll(async () => {
  await page.close();
  await venue.owner.api.dispose();
});

test.describe.serial('when the next Week is loading with the list open', () => {
  let releaseWeek: () => void;

  test.beforeAll(async () => {
    releaseWeek = await pressNextWeekAndHoldIt();
  });

  test.afterAll(async () => {
    await letTheWeekArrive(releaseWeek);
  });

  test('focus stays on Next Week', async () => {
    await expect(page.getByRole('link', { name: 'Next Week' })).toBeFocused();
  });
});

test.describe.serial('when a request is tapped while the next Week loads', () => {
  let releaseWeek: () => void;

  test.beforeAll(async () => {
    releaseWeek = await pressNextWeekAndHoldIt();
  });

  test.afterAll(async () => {
    await letTheWeekArrive(releaseWeek);
  });

  test('the tap opens no Shift', async () => {
    const tap = await centreOf(names.filter({ hasText: 'Kim Lee' }));
    await page.mouse.click(tap.x, tap.y);
    await expect(editShift).toHaveCount(0, { timeout: longEnoughToHaveOpenedMs });
  });

  test('the Week being left still shows', async () => {
    await expect(page.getByRole('heading', { name: weekHeadingName(listedWeek) })).toBeVisible();
  });

  test('the next Week shows once it arrives', async () => {
    await page.clock.resume();
    releaseWeek();
    await expect(page.getByRole('heading', { name: weekHeadingName(followingWeek) })).toBeVisible();
  });
});

test.describe.serial('when Enter is pressed on a request while the next Week loads', () => {
  let releaseWeek: () => void;

  test.beforeAll(async () => {
    releaseWeek = await pressNextWeekAndHoldIt();
  });

  test.afterAll(async () => {
    await letTheWeekArrive(releaseWeek);
  });

  test('Enter opens no Shift', async () => {
    await names.filter({ hasText: 'Sam Jones' }).press('Enter');
    await expect(editShift).toHaveCount(0, { timeout: longEnoughToHaveOpenedMs });
  });

  test('the Week being left still shows', async () => {
    await expect(page.getByRole('heading', { name: weekHeadingName(listedWeek) })).toBeVisible();
  });
});

test.describe.serial("when the Owner goes Back after closing another Department's Shift", () => {
  test.beforeAll(async () => {
    const week = addDays(venue.firstWeek, 14);
    await venue.threeRequests(week);
    await page.goto(`/venues/${venue.venueId}/rota/${week}`);
    await threeLine.click();
    await names.filter({ hasText: 'Kim Lee' }).click();
    await editShift.waitFor();
    await page.keyboard.press('Escape');
    await editShift.waitFor({ state: 'hidden' });
  });

  test('focus stays on the request', async () => {
    await page.goBack();
    await page.getByRole('button', { name: /Edit Sam Jones's Shift/ }).waitFor();
    await expect(names.filter({ hasText: 'Kim Lee' })).toBeFocused();
  });
});

test.describe.serial('when the Owner goes Back to another Week with requests', () => {
  let earlierWeek: string;

  test.beforeAll(async () => {
    earlierWeek = addDays(venue.firstWeek, 28);
    await venue.threeRequests(earlierWeek);
    await venue.threeRequests(addDays(earlierWeek, 7));
    await page.goto(`/venues/${venue.venueId}/rota/${earlierWeek}`);
    await threeLine.waitFor();
    await goToWeek(page, { link: 'Next Week', weekStart: addDays(earlierWeek, 7) });
    await threeLine.focus();
  });

  test('focus moves to the requests of that Week', async () => {
    await page.goBack();
    await page.getByRole('heading', { name: weekHeadingName(earlierWeek) }).waitFor();
    await expect(threeLine).toBeFocused();
  });
});

test.describe.serial('when a request is tapped while a Draft Department loads', () => {
  let releaseDepartment: () => void;

  test.beforeAll(async () => {
    const week = addDays(venue.firstWeek, 42);
    await venue.threeRequests(week);
    const cellar = await addDepartment(venue.owner, venue.venueId, { name: 'Cellar' });
    const { promise: departmentHeld, resolve }: PromiseWithResolvers<void> = Promise.withResolvers();
    releaseDepartment = resolve;
    await resizeWindow(page, phone);
    await page.goto(`/venues/${venue.venueId}/rota/${week}`);
    await threeLine.click();
    await settledBox(names.last());
    await page.route(`**/departments/${cellar.id}/rotas/${week}`, async (route) => {
      await departmentHeld;
      await route.continue();
    });
    await pauseClockWhereItIs();
    await page.getByRole('combobox', { name: 'Department' }).selectOption(cellar.id);
  });

  test.afterAll(async () => {
    releaseDepartment();
    await page.unrouteAll({ behavior: 'wait' });
    await page.clock.resume();
  });

  test('its Shift opens', async () => {
    await names.filter({ hasText: 'Kim Lee' }).click();
    await page.clock.resume();
    await expect(editShift).toContainText('Kim Lee');
  });
});

async function pauseClockWhereItIs() {
  const shownTime = await page.evaluate(() => Date.now());
  await page.clock.pauseAt(shownTime + slowRunnerMarginMs);
}

async function pressNextWeekAndHoldIt() {
  const { promise: weekHeld, resolve: releaseWeek }: PromiseWithResolvers<void> = Promise.withResolvers();
  await resizeWindow(page, phone360);
  await page.goto(`/venues/${venue.venueId}/rota/${listedWeek}`);
  await threeLine.click();
  await settledBox(names.last());
  await page.route(new RegExp(`/api/.*/${followingWeek}`), async (route) => {
    await weekHeld;
    await route.continue();
  });
  await pauseClockWhereItIs();
  await clickWeekLinkWithoutWaiting(page, { link: 'Next Week', by: 'enter' });
  return releaseWeek;
}

async function letTheWeekArrive(releaseWeek: () => void) {
  releaseWeek();
  await page.unrouteAll({ behavior: 'wait' });
  await page.clock.resume();
  await resizeWindow(page, phone);
}
