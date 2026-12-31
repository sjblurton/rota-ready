import { addDays, formatLocalDate } from '@rota-ready/shared';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { openJourneyPage, openSection, pickTime, screenshotCloseUp, screenshotStep } from './journey-page';
import { resizeWindow } from './resize-window';
import {
  addRole,
  addShift,
  addStaffMember,
  addUnavailableEveryWeek,
  createVenue,
  logIn,
  setStaffMemberHours,
  signUpOwner,
  thisWeekShownTo,
  type Owner,
} from './seed';

const venueName = 'The Bell';
const longName = 'Wilhelmina Mawdsley-Wintringham Wordsworth-Wolstenholme of Much Wymondham and the Western Meadows Wa';
const longTitle = `${longName}: over Maximum Hours`;
const others = ['Cat Ng', 'Dee Park', 'Eve Ross', 'Fay Hall', 'Gus Webb', 'Hal Cole', 'Ian Ward', 'Jo Bloggs'];

type ShiftArguments = { staffMemberId: string; date: string; startTime?: string; endTime?: string };

let page: Page;
let owner: Owner;
let venueId: string;
let week: string;

test.beforeAll(async ({ browser, baseURL }) => {
  owner = await signUpOwner(baseURL);
  const venue = await createVenue(owner, { name: venueName, timeZone: 'Europe/London' });
  venueId = venue.id;
  const bar = await addRole(owner, { venueId, name: 'Bar' });
  const add = (name: string) => addStaffMember(owner, venueId, { name, roleId: bar.id });
  const alex = await add('Alex Smith');
  const bo = await add('Bo Jones');
  for (const name of others) {
    await add(name);
  }
  const long = await add(longName);
  for (const staffMember of [alex, bo, long]) {
    await setStaffMemberHours(owner, {
      venueId,
      staffMemberId: staffMember.id,
      hours: { targetHours: null, maximumHours: 4 },
    });
  }
  await addUnavailableEveryWeek(owner, {
    venueId,
    staffMemberId: long.id,
    entry: { days: 'tuesday', time: 'before', endsAt: '12:00' },
  });
  page = await openJourneyPage(browser);
  await logIn(page, owner, venueName);
  week = addDays(await thisWeekShownTo(page, venueId), 7);
  const shift = ({ staffMemberId, date, startTime = '09:00', endTime = '17:00' }: ShiftArguments) =>
    addShift(owner, venue, { staffMemberId, date, startTime, endTime });
  await shift({ staffMemberId: alex.id, date: week });
  await shift({ staffMemberId: long.id, date: addDays(week, 7) });
  await shift({ staffMemberId: alex.id, date: addDays(week, 14) });
  await shift({ staffMemberId: long.id, date: addDays(week, 14) });
  await shift({ staffMemberId: long.id, date: addDays(week, 21), startTime: '22:00', endTime: '02:00' });
  await shift({ staffMemberId: alex.id, date: addDays(week, 28) });
  await shift({ staffMemberId: bo.id, date: addDays(week, 28) });
});

test.afterEach(async ({ browserName }, testInfo) => {
  await screenshotStep(page, { browserName, testInfo });
});

test.afterAll(async () => {
  await page.close();
  await owner.api.dispose();
});

test.describe.serial('when the Week has warnings above the grid', () => {
  let gridTop: number;
  let lineTop: number;

  test.beforeAll(async () => {
    await resizeWindow(page, { width: 1280, height: 720 });
  });

  test('shows the only warning in its own words', async ({ browserName }, testInfo) => {
    await page.goto(`/venues/${venueId}/rota/${week}`);
    const list = page.getByRole('list', { name: 'Other warnings' });
    await expect(list).toHaveText('Alex Smith: 8h this Week, over the Maximum of 4h');
    await screenshotCloseUp(list.locator('../..'), { name: 'one-warning', browserName, testInfo });
    gridTop = await topOf(page.getByRole('table', { name: 'Rota' }));
  });

  test('has nothing to open for one warning that fits', async () => {
    await expect(page.getByRole('button', { name: /warning|Maximum/, expanded: false })).toHaveCount(0);
  });

  test('folds a second warning into the same line', async ({ browserName }, testInfo) => {
    await page
      .getByRole('button', { name: /^Add Shift for Bo Jones/ })
      .first()
      .click();
    const dialog = page.getByRole('dialog', { name: 'Add a Shift' });
    await pickTime(dialog, 'Start', '09:00');
    await pickTime(dialog, 'End', '17:00');
    await dialog.getByRole('button', { name: 'Add Shift' }).click();
    const line = page.getByRole('button', { name: '2 warnings', expanded: false });
    await expect(line).toBeVisible();
    await screenshotCloseUp(line, { name: 'two-warnings', browserName, testInfo });
  });

  test('announces the new number', async () => {
    await expect(page.getByRole('status').filter({ hasText: /\d+ warnings?\./ })).toHaveText(
      '2 warnings. You can still save and Publish.',
    );
  });

  test('leaves the grid where it was', async () => {
    expect(await topOf(page.getByRole('table', { name: 'Rota' }))).toBe(gridTop);
  });

  test('opens the warnings from the line', async ({ browserName }, testInfo) => {
    const line = page.getByRole('button', { name: '2 warnings' });
    const list = page.getByRole('list', { name: 'Other warnings' });
    lineTop = await topOf(line);
    await openSection(line, list);
    await expect(list.getByRole('listitem')).toHaveCount(2);
    await screenshotCloseUp(line.locator('../..'), { name: 'open-warnings', browserName, testInfo });
  });

  test('keeps the pressed line where it was', async () => {
    expect(await topOf(page.getByRole('button', { name: '2 warnings' }))).toBe(lineTop);
  });

  test('shows a short title once the window leaves the only warning a pixel short', async () => {
    await page.goto(`/venues/${venueId}/rota/${addDays(week, 7)}`);
    const words = page.getByRole('list', { name: 'Other warnings' }).getByRole('button');
    const spare = await words.evaluate((button) => {
      const line = button.closest('ul')?.parentElement;
      if (!line) {
        return 0;
      }
      const { paddingRight, borderRightWidth } = getComputedStyle(line);
      const edge = Number(paddingRight.replace('px', '')) + Number(borderRightWidth.replace('px', ''));
      return line.getBoundingClientRect().right - edge - button.getBoundingClientRect().right;
    });
    await resizeWindow(page, { width: 1280 - Math.floor(spare) - 2, height: 720 });
    await expect(page.getByRole('button', { name: longTitle, expanded: false })).toBeVisible();
  });

  test('shows a short title for one warning far too long for the line', async ({ browserName }, testInfo) => {
    await resizeWindow(page, { width: 1024, height: 720 });
    const line = page.getByRole('button', { name: longTitle, expanded: false });
    await expect(line).toBeVisible();
    await screenshotCloseUp(line, { name: 'long-warning', browserName, testInfo });
  });

  test('opens the long warning', async ({ browserName }, testInfo) => {
    const line = page.getByRole('button', { name: longTitle });
    const list = page.getByRole('list', { name: 'Other warnings' });
    await openSection(line, list);
    await expect(list).toHaveText(`${longName}: 8h this Week, over the Maximum of 4h`);
    await screenshotCloseUp(line.locator('../..'), { name: 'open-long-warning', browserName, testInfo });
  });

  test('keeps the long title on one line once open', async () => {
    const title = page.getByRole('button', { name: longTitle }).getByText(longTitle);
    expect((await title.boundingBox())?.height).toBeLessThan(30);
  });

  test('asks about the Shift behind the other warning', async () => {
    await page.goto(`/venues/${venueId}/rota/${addDays(week, 14)}`);
    await page
      .getByRole('table', { name: 'Rota' })
      .getByRole('button', { name: /^Edit Alex Smith's Shift/ })
      .click();
    await page.getByRole('dialog', { name: 'Edit Shift' }).getByRole('button', { name: 'Delete Shift' }).click();
    await expect(page.getByRole('alertdialog')).toContainText('Alex Smith');
  });

  test('shows the short title once only the long warning is left', async () => {
    await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click();
    await expect(page.getByRole('button', { name: longTitle, expanded: false })).toBeVisible();
  });

  test("titles an Overnight Shift's clash with the day Unavailable", async () => {
    await resizeWindow(page, { width: 1024, height: 720 });
    await page.goto(`/venues/${venueId}/rota/${addDays(week, 21)}`);
    const tuesday = formatLocalDate(addDays(week, 22));
    await expect(page.getByRole('button', { name: `${longName}: Unavailable on ${tuesday}` })).toBeVisible();
  });
});

test.describe.serial('when the Owner wants the key', () => {
  test.beforeAll(async () => {
    await page.goto(`/venues/${venueId}/rota/${week}`);
  });

  test('shows the whole key when its line is pressed', async ({ browserName }, testInfo) => {
    const list = page.getByRole('list', { name: 'Key' });
    await openSection(page.getByRole('button', { name: 'Key' }), list);
    await expect(list.getByRole('listitem')).toHaveCount(6);
    await screenshotCloseUp(page.getByRole('table', { name: 'Rota' }), { name: 'grid', browserName, testInfo });
  });
});

test.describe.serial('when the Owner is far down a long Rota', () => {
  test.beforeAll(async () => {
    await resizeWindow(page, { width: 1024, height: 720 });
    await page.goto(`/venues/${venueId}/rota/${addDays(week, 28)}`);
  });

  test('keeps the day names in view at the bottom of the Rota', async ({ browserName }, testInfo) => {
    await page
      .getByRole('button', { name: /^Add Shift for Jo Bloggs/ })
      .last()
      .scrollIntoViewIfNeeded();
    const dayName = page.getByRole('table', { name: 'Rota' }).getByRole('columnheader').nth(1);
    await expect(dayName).toBeInViewport({ ratio: 1 });
    await screenshotCloseUp(dayName.locator('..'), { name: 'day-names', browserName, testInfo });
  });

  test('has left the key off the screen', async () => {
    await expect(page.getByRole('button', { name: 'Key' })).not.toBeInViewport();
  });

  test('opens the warnings back at the top', async () => {
    await page.evaluate(() => window.scrollTo(0, 0));
    const list = page.getByRole('list', { name: 'Other warnings' });
    await openSection(page.getByRole('button', { name: '2 warnings' }), list);
    await expect(list.getByRole('listitem')).toHaveCount(2);
  });

  test("goes to Bo's row when Bo's warning is pressed", async () => {
    await page
      .getByRole('list', { name: 'Other warnings' })
      .getByRole('button', { name: /^Bo Jones/ })
      .click();
    await expect(
      page.getByRole('table', { name: 'Rota' }).getByRole('button', { name: 'Bo Jones' }).first(),
    ).toBeFocused();
  });

  test("leaves Bo's name clear of the day names", async () => {
    const headings = await page.getByRole('table', { name: 'Rota' }).getByRole('columnheader').nth(1).boundingBox();
    const name = await page
      .getByRole('table', { name: 'Rota' })
      .getByRole('button', { name: 'Bo Jones' })
      .first()
      .boundingBox();
    expect(name?.y ?? 0).toBeGreaterThanOrEqual((headings?.y ?? 0) + (headings?.height ?? 0));
  });
});

async function topOf(locator: Locator) {
  return Math.round(await locator.evaluate((element) => element.getBoundingClientRect().top + window.scrollY));
}
