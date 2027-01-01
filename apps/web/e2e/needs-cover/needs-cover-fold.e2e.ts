import { addDays, formatLocalDate } from '@rota-ready/shared';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { expectFullyShown, fastForwardOnceApiIsIdle, screenshotCloseUp, screenshotStep } from '../journey-page';
import { resizeWindow } from '../resize-window';
import { weekHeadingName } from '../seed';
import { setUpNeedsCover, type NeedsCoverVenue } from './setup';

const computer = { width: 1280, height: 800 };
const phone = { width: 390, height: 844 };
const refreshMs = 30_000;

let venue: NeedsCoverVenue;
let page: Page;
let needsCover: Locator;
let buttons: Locator;
let names: Locator;
let threeLine: Locator;
let twoLine: Locator;
let editShift: Locator;

test.beforeAll(async ({ browser, baseURL }) => {
  venue = await setUpNeedsCover(browser, baseURL);
  page = venue.page;
  needsCover = page.getByRole('region', { name: 'Needs cover' });
  buttons = needsCover.getByRole('button');
  names = needsCover.getByRole('listitem').getByRole('button');
  threeLine = needsCover.getByRole('button', { name: /^3 Shifts need cover\. Tap to (see|hide)\.$/ });
  twoLine = needsCover.getByRole('button', { name: /^2 Shifts need cover\. Tap to (see|hide)\.$/ });
  editShift = page.getByRole('dialog', { name: 'Edit Shift' });
});

test.afterEach(async ({ browserName }, testInfo) => {
  await screenshotStep(page, { browserName, testInfo });
});

test.afterAll(async () => {
  await page.close();
  await venue.owner.api.dispose();
});

test.describe.serial('when three requests are on a Week at phone width', () => {
  test.beforeAll(async () => {
    const week = venue.firstWeek;
    await venue.threeRequests(week);
    await page.goto(`/venues/${venue.venueId}/rota/${week}`);
  });

  test('they fold into a closed line', async () => {
    await expect(threeLine).toHaveAttribute('aria-expanded', 'false');
  });

  test('the line is the only thing to press', async () => {
    await expect(buttons).toHaveCount(1);
  });

  test('the line is in view', async ({ browserName }, testInfo) => {
    await expect(needsCover).toBeInViewport({ ratio: 1 });
    await screenshotCloseUp(needsCover, { name: 'folded-phone', browserName, testInfo });
    await screenshotStep(page, { browserName, testInfo, name: 'folded-390' });
  });

  test('pressing the line opens the list', async () => {
    await threeLine.click();
    await expect(threeLine).toHaveAttribute('aria-expanded', 'true');
  });

  test('the line then says Tap to hide', async () => {
    await expect(threeLine).toHaveText(/Tap to hide\.$/);
  });

  test('all three requests are listed', async () => {
    await expect(names).toHaveCount(3);
  });

  test('the last name is fully shown', async ({ browserName }, testInfo) => {
    await expectFullyShown(names.last().getByText(/^Alex Green/));
    await screenshotStep(page, { browserName, testInfo, name: 'open-390' });
  });
});

test.describe.serial("when another Department's Shift is opened from the open list", () => {
  test.beforeAll(async () => {
    const week = addDays(venue.firstWeek, 7);
    await venue.threeRequests(week);
    await page.goto(`/venues/${venue.venueId}/rota/${week}`);
    await threeLine.click();
  });

  test('pressing the name opens that Shift', async () => {
    await names.filter({ hasText: 'Kim Lee' }).click();
    await expect(editShift).toContainText('Kim Lee');
  });

  test('Escape closes it', async () => {
    await page.keyboard.press('Escape');
    await expect(editShift).toBeHidden();
  });

  test('focus returns to the name', async () => {
    await expect(names.filter({ hasText: 'Kim Lee' })).toBeFocused();
  });

  test('the list is still open', async () => {
    await expect(threeLine).toHaveAttribute('aria-expanded', 'true');
  });
});

test.describe.serial('when a refresh leaves two requests on an open list', () => {
  let kimTakesBack: () => Promise<void>;

  test.beforeAll(async () => {
    const week = addDays(venue.firstWeek, 14);
    ({ kimTakesBack } = await venue.threeRequests(week));
    await page.goto(`/venues/${venue.venueId}/rota/${week}`);
    await threeLine.click();
    await names.filter({ hasText: 'Kim Lee' }).focus();
  });

  test('the list stays open', async () => {
    await kimTakesBack();
    await fastForwardOnceApiIsIdle(page, refreshMs);
    await expect(twoLine).toHaveAttribute('aria-expanded', 'true');
  });

  test('two names are left', async () => {
    await expect(names).toHaveCount(2);
  });

  test('focus moves off the name that went, to the line', async () => {
    await expect(twoLine).toBeFocused();
  });
});

test.describe.serial('when a refresh leaves no requests on an open list', () => {
  let week: string;
  let takeTheLastTwoBack: () => Promise<void>;
  let noneLine: Locator;

  test.beforeAll(async () => {
    week = addDays(venue.firstWeek, 21);
    const asked = await venue.threeRequests(week);
    takeTheLastTwoBack = async () => {
      await asked.samTakesBack();
      await asked.alexTakesBack();
    };
    await page.goto(`/venues/${venue.venueId}/rota/${week}`);
    await threeLine.click();
    await asked.kimTakesBack();
    await fastForwardOnceApiIsIdle(page, refreshMs);
    await expect(twoLine).toHaveAttribute('aria-expanded', 'true');
    noneLine = needsCover.getByRole('button', { name: 'No Shifts need cover.' });
  });

  test('the open list stays', async () => {
    await takeTheLastTwoBack();
    await fastForwardOnceApiIsIdle(page, refreshMs);
    await expect(names).toHaveCount(0);
    await expect(needsCover.getByRole('button', { expanded: true })).toBeVisible();
  });

  test('the line says there are none', async () => {
    await expect(needsCover.getByRole('button', { expanded: true })).toHaveText('No Shifts need cover.');
  });

  test('closing it takes the message away', async () => {
    await noneLine.click();
    await expect(needsCover).toHaveCount(0);
  });

  test('focus moves to the Week heading', async () => {
    await expect(page.getByRole('heading', { name: weekHeadingName(week) })).toBeFocused();
  });
});

test.describe.serial('when a refresh turns the focused closed line into a list', () => {
  let alexTakesBack: () => Promise<void>;

  test.beforeAll(async () => {
    const week = addDays(venue.firstWeek, 28);
    ({ alexTakesBack } = await venue.threeRequests(week));
    await page.goto(`/venues/${venue.venueId}/rota/${week}`);
    await threeLine.focus();
  });

  test('the two left are listed', async () => {
    await alexTakesBack();
    await fastForwardOnceApiIsIdle(page, refreshMs);
    await expect(buttons).toHaveCount(2);
  });

  test('focus moves to the first request', async () => {
    await expect(buttons.first()).toBeFocused();
  });
});

test.describe.serial('when the Owner closes a list that has two left', () => {
  test.beforeAll(async () => {
    const week = addDays(venue.firstWeek, 35);
    const asked = await venue.threeRequests(week);
    await page.goto(`/venues/${venue.venueId}/rota/${week}`);
    await threeLine.click();
    await asked.alexTakesBack();
    await fastForwardOnceApiIsIdle(page, refreshMs);
    await expect(twoLine).toHaveAttribute('aria-expanded', 'true');
  });

  test('the two are listed with no line over them', async () => {
    await twoLine.click();
    await expect(buttons).toHaveCount(2);
  });

  test('focus moves to the first request', async () => {
    await expect(buttons.first()).toBeFocused();
  });
});

test.describe.serial('when only two requests are on a Week', () => {
  let week: string;

  test.beforeAll(async () => {
    week = addDays(venue.firstWeek, 42);
    const asked = await venue.threeRequests(week);
    await asked.alexTakesBack();
    await page.goto(`/venues/${venue.venueId}/rota/${week}`);
  });

  test('the message counts them', async () => {
    await expect(needsCover.getByText('2 Shifts need cover')).toBeVisible();
  });

  test('both are listed with their Departments', async () => {
    await expect(buttons).toHaveText([`Sam Jones, Bar, ${formatLocalDate(week)}`, /^Kim Lee, Kitchen/]);
  });

  test('there is no fold', async ({ browserName }, testInfo) => {
    await expect(needsCover).not.toContainText('Tap to see');
    await screenshotStep(page, { browserName, testInfo, name: 'two-390' });
  });
});

test.describe.serial('when three requests are on a Week at computer width', () => {
  let line: Locator;

  test.beforeAll(async () => {
    const week = addDays(venue.firstWeek, 49);
    await venue.threeRequests(week);
    await resizeWindow(page, computer);
    await page.goto(`/venues/${venue.venueId}/rota/${week}`);
    line = needsCover.getByRole('button', { name: /^3 Shifts need cover/ });
  });

  test.afterAll(async () => {
    await resizeWindow(page, phone);
  });

  test('the folded line offers Show all', async ({ browserName }, testInfo) => {
    await expect(line).toHaveAccessibleName('3 Shifts need cover Show all');
    await screenshotStep(page, { browserName, testInfo, name: 'folded-1280' });
  });

  test('pressing it offers Hide', async () => {
    await line.click();
    await expect(line).toHaveAccessibleName('3 Shifts need cover Hide');
  });

  test('all three requests are listed', async ({ browserName }, testInfo) => {
    await expect(names).toHaveCount(3);
    await screenshotStep(page, { browserName, testInfo, name: 'open-1280' });
  });
});
