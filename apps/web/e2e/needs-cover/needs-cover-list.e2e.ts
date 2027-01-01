import { addDays, formatLocalDate } from '@rota-ready/shared';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { screenshotCloseUp, screenshotStep } from '../journey-page';
import { resizeWindow } from '../resize-window';
import { setUpNeedsCover, type NeedsCoverVenue } from './setup';

const computer = { width: 1280, height: 800 };
const phone = { width: 390, height: 844 };

let venue: NeedsCoverVenue;
let page: Page;
let needsCover: Locator;
let requests: Locator;
let editShift: Locator;

test.beforeAll(async ({ browser, baseURL }) => {
  venue = await setUpNeedsCover(browser, baseURL);
  page = venue.page;
  needsCover = page.getByRole('region', { name: 'Needs cover' });
  requests = needsCover.getByRole('button');
  editShift = page.getByRole('dialog', { name: 'Edit Shift' });
});

test.afterEach(async ({ browserName }, testInfo) => {
  await screenshotStep(page, { browserName, testInfo });
});

test.afterAll(async () => {
  await page.close();
  await venue.owner.api.dispose();
});

test.describe.serial('when one Staff Member asks for cover', () => {
  let week: string;

  test.beforeAll(async () => {
    week = venue.firstWeek;
    const pair = await venue.publishedPair(week);
    await pair.samAsks();
    await page.goto(`/venues/${venue.venueId}/rota/${week}`);
  });

  test('the message names who, the Department and the day', async () => {
    await expect(requests).toHaveText([`Sam Jones needs cover in Bar on ${formatLocalDate(week)}`]);
  });

  test('the message is in view without scrolling', async ({ browserName }, testInfo) => {
    await expect(needsCover).toBeInViewport({ ratio: 1 });
    await screenshotCloseUp(needsCover, { name: 'one-request', browserName, testInfo });
  });
});

test.describe.serial('when a second Department asks while one request is on screen', () => {
  let week: string;

  test.beforeAll(async () => {
    week = addDays(venue.firstWeek, 7);
    const pair = await venue.publishedPair(week);
    await pair.samAsks();
    await page.goto(`/venues/${venue.venueId}/rota/${week}`);
    await expect(requests).toHaveCount(1);
    await pair.kimAsks();
  });

  test('reloading counts both requests', async () => {
    await page.reload();
    await expect(needsCover.getByText('2 Shifts need cover')).toBeVisible();
  });

  test('each is listed with its Department and day', async () => {
    await expect(requests).toHaveText([
      `Sam Jones, Bar, ${formatLocalDate(week)}`,
      `Kim Lee, Kitchen, ${formatLocalDate(addDays(week, 1))}`,
    ]);
  });

  test('both are in view without scrolling', async ({ browserName }, testInfo) => {
    await expect(needsCover).toBeInViewport({ ratio: 1 });
    await screenshotCloseUp(needsCover, { name: 'two-requests', browserName, testInfo });
  });
});

test.describe.serial("when another Department's request is pressed", () => {
  test.beforeAll(async () => {
    const week = addDays(venue.firstWeek, 14);
    const pair = await venue.publishedPair(week);
    await pair.samAsks();
    await pair.kimAsks();
    await page.goto(`/venues/${venue.venueId}/rota/${week}`);
  });

  test('its Shift opens', async () => {
    await requests.filter({ hasText: 'Kim Lee' }).click();
    await expect(editShift).toContainText('Kim Lee');
  });

  test('the Shift says it needs cover', async () => {
    await expect(editShift).toContainText('Needs cover');
  });

  test('the Rota moves to that Department', async () => {
    await expect(page).toHaveURL(/department=/);
  });

  test('Escape closes the Shift', async () => {
    await page.keyboard.press('Escape');
    await expect(editShift).toBeHidden();
  });

  test('focus returns to the request', async () => {
    await expect(requests.filter({ hasText: 'Kim Lee' })).toBeFocused();
  });
});

test.describe.serial('when requests are read at computer width', () => {
  test.beforeAll(async () => {
    const week = addDays(venue.firstWeek, 21);
    const pair = await venue.publishedPair(week);
    await pair.samAsks();
    await pair.kimAsks();
    await resizeWindow(page, computer);
    await page.goto(`/venues/${venue.venueId}/rota/${week}`);
  });

  test.afterAll(async () => {
    await resizeWindow(page, phone);
  });

  test('the message is in view', async () => {
    await expect(needsCover).toBeInViewport({ ratio: 1 });
  });

  test('pressing a request shows the reason in Edit Shift', async ({ browserName }, testInfo) => {
    await requests.filter({ hasText: 'Sam Jones' }).click();
    await expect(editShift).toContainText('Needs cover: “Dentist”');
    await screenshotStep(page, { browserName, testInfo, name: 'edit-shift-1280' });
  });
});

test.describe.serial('when the Shift that needs cover is given to someone else', () => {
  let week: string;

  test.beforeAll(async () => {
    week = addDays(venue.firstWeek, 28);
    const pair = await venue.publishedPair(week);
    await pair.samAsks();
    await pair.kimAsks();
    await resizeWindow(page, computer);
    await page.goto(`/venues/${venue.venueId}/rota/${week}`);
    await requests.filter({ hasText: 'Sam Jones' }).click();
  });

  test.afterAll(async () => {
    await resizeWindow(page, phone);
  });

  test('saving closes Edit Shift', async () => {
    await editShift.getByLabel('Staff Member').selectOption({ label: 'Alex Green' });
    await editShift.getByRole('button', { name: 'Save changes' }).click();
    await expect(editShift).toBeHidden();
  });

  test('only the other request is left', async () => {
    await expect(requests).toHaveText([`Kim Lee needs cover in Kitchen on ${formatLocalDate(addDays(week, 1))}`]);
  });

  test('focus moves to the request that is left', async () => {
    await expect(requests).toBeFocused();
  });
});
