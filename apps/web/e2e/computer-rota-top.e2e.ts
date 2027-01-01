import { addDays, formatLocalDate, unavailableDaysSchema, unavailableTimeSchema } from '@rota-ready/shared';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { openJourneyPage, openSection, pickTime, screenshotCloseUp, screenshotStep } from './journey-page';
import { resizeWindow } from './resize-window';
import {
  addClosedSpecialDay,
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
let venue: Awaited<ReturnType<typeof createVenue>>;
let week: string;
let alexId: string;
let boId: string;
let longId: string;

test.beforeAll(async ({ browser, baseURL }) => {
  owner = await signUpOwner(baseURL);
  venue = await createVenue(owner, { name: venueName, timeZone: 'Europe/London' });
  venueId = venue.id;
  const bar = await addRole(owner, { venueId, name: 'Bar' });
  const add = (name: string) => addStaffMember(owner, venueId, { name, roleId: bar.id });
  alexId = (await add('Alex Smith')).id;
  boId = (await add('Bo Jones')).id;
  for (const name of others) {
    await add(name);
  }
  longId = (await add(longName)).id;
  for (const staffMemberId of [alexId, boId, longId]) {
    await setStaffMemberHours(owner, { venueId, staffMemberId, hours: { targetHours: null, maximumHours: 4 } });
  }
  await addUnavailableEveryWeek(owner, {
    venueId,
    staffMemberId: longId,
    entry: { days: unavailableDaysSchema.enum.tuesday, time: unavailableTimeSchema.enum.before, endsAt: '12:00' },
  });
  page = await openJourneyPage(browser);
  await logIn(page, owner, venueName);
  week = addDays(await thisWeekShownTo(page, venueId), 14);
});

test.afterEach(async ({ browserName }, testInfo) => {
  await screenshotStep(page, { browserName, testInfo });
});

test.afterAll(async () => {
  await page.close();
  await owner.api.dispose();
});

test.describe.serial('when a Week with one warning gets a second', () => {
  let gridTop: number;
  let lineTop: number;

  test.beforeAll(async () => {
    await shift({ staffMemberId: alexId, date: week });
    await resizeWindow(page, { width: 1280, height: 720 });
    await page.goto(`/venues/${venueId}/rota/${week}`);
  });

  test('shows the only warning in its own words', async ({ browserName }, testInfo) => {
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
});

test.describe.serial('when the window is a pixel too narrow for the only warning', () => {
  test.beforeAll(async () => {
    await shift({ staffMemberId: longId, date: addDays(week, 7) });
    await resizeWindow(page, { width: 1280, height: 720 });
    await page.goto(`/venues/${venueId}/rota/${addDays(week, 7)}`);
  });

  test('shows a short title once the window leaves the only warning a pixel short', async () => {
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
});

test.describe.serial('when the only warning is far too long for the line', () => {
  test.beforeAll(async () => {
    await shift({ staffMemberId: longId, date: addDays(week, 49) });
    await resizeWindow(page, { width: 1024, height: 720 });
    await page.goto(`/venues/${venueId}/rota/${addDays(week, 49)}`);
  });

  test('shows a short title for one warning far too long for the line', async ({ browserName }, testInfo) => {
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
});

test.describe.serial('when the long warning shares the line with another', () => {
  test.beforeAll(async () => {
    await shift({ staffMemberId: alexId, date: addDays(week, 14) });
    await shift({ staffMemberId: longId, date: addDays(week, 14) });
    await resizeWindow(page, { width: 1024, height: 720 });
    await page.goto(`/venues/${venueId}/rota/${addDays(week, 14)}`);
  });

  test("shows that Week's two warnings", async () => {
    await expect(page.getByRole('button', { name: '2 warnings', expanded: false })).toBeVisible();
  });

  test('opens the Shift behind the other warning', async () => {
    await page
      .getByRole('table', { name: 'Rota' })
      .getByRole('button', { name: /^Edit Alex Smith's Shift/ })
      .click();
    await expect(page.getByRole('dialog', { name: 'Edit Shift' })).toContainText('Alex Smith');
  });

  test('asks before deleting that Shift', async () => {
    await page.getByRole('dialog', { name: 'Edit Shift' }).getByRole('button', { name: 'Delete Shift' }).click();
    await expect(page.getByRole('alertdialog')).toContainText('Alex Smith');
  });

  test('shows the short title once only the long warning is left', async () => {
    await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click();
    await expect(page.getByRole('button', { name: longTitle, expanded: false })).toBeVisible();
  });
});

test.describe.serial('when an Overnight Shift runs into a day Unavailable', () => {
  test.beforeAll(async () => {
    await shift({ staffMemberId: longId, date: addDays(week, 21), startTime: '22:00', endTime: '02:00' });
    await resizeWindow(page, { width: 1024, height: 720 });
    await page.goto(`/venues/${venueId}/rota/${addDays(week, 21)}`);
  });

  test("titles an Overnight Shift's clash with the day Unavailable", async () => {
    const tuesday = formatLocalDate(addDays(week, 22));
    await expect(page.getByRole('button', { name: `${longName}: Unavailable on ${tuesday}` })).toBeVisible();
  });
});

test.describe.serial("when a warning's title is wider than the line", () => {
  test.beforeAll(async () => {
    await shift({ staffMemberId: longId, date: addDays(week, 35), endTime: '13:00' });
    await addClosedSpecialDay(owner, { venueId, date: addDays(week, 35) });
    await resizeWindow(page, { width: 1024, height: 720 });
    await page.goto(`/venues/${venueId}/rota/${addDays(week, 35)}`);
  });

  test('keeps a title wider than the line inside it', async ({ browserName }, testInfo) => {
    const line = page.getByRole('button', { name: `${longName}: Shift on a closed day` });
    await expect(line).toBeVisible();
    await screenshotCloseUp(line.locator('../..'), { name: 'title-wider-than-line', browserName, testInfo });
    const key = page.getByRole('button', { name: 'Key' });
    const [titleBox, keyBox] = await Promise.all([line.boundingBox(), key.boundingBox()]);
    expect(titleBox?.width).toBe(keyBox?.width);
    expect(await line.evaluate((button) => button.scrollWidth - button.clientWidth)).toBe(0);
  });
});

test.describe.serial('when the Owner wants the key', () => {
  test.beforeAll(async () => {
    await resizeWindow(page, { width: 1024, height: 720 });
    await page.goto(`/venues/${venueId}/rota/${addDays(week, 42)}`);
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
});

test.describe.serial("when the Owner presses a Staff Member's warning", () => {
  test.beforeAll(async () => {
    await shift({ staffMemberId: alexId, date: addDays(week, 56) });
    await shift({ staffMemberId: boId, date: addDays(week, 56) });
    await resizeWindow(page, { width: 1024, height: 720 });
    await page.goto(`/venues/${venueId}/rota/${addDays(week, 56)}`);
  });

  test('opens the warnings from their line', async () => {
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

  test("rings Bo's name after a mouse press", async () => {
    const name = page.getByRole('table', { name: 'Rota' }).getByRole('button', { name: 'Bo Jones' }).first();
    expect(await name.evaluate((button) => button.matches(':focus-visible'))).toBe(true);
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

test.describe.serial("when the Owner's browser uses Large text", () => {
  test.beforeAll(async () => {
    const browserSettings = await page.context().newCDPSession(page);
    await browserSettings.send('Page.setFontSizes', { fontSizes: { standard: 20 } });
    await resizeWindow(page, { width: 1100, height: 720 });
    await page.goto(`/venues/${venueId}/rota/${addDays(week, 42)}`);
  });

  test('keeps the whole Week inside the page', async ({ browserName }, testInfo) => {
    const rota = page.getByRole('table', { name: 'Rota' });
    await expect(rota).toBeVisible();
    await screenshotCloseUp(rota, { name: 'large-text', browserName, testInfo });
    const sideways = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(sideways).toBe(0);
    await expect(rota.getByRole('columnheader').last()).toBeInViewport({ ratio: 1 });
  });
});

function shift({ staffMemberId, date, startTime = '09:00', endTime = '17:00' }: ShiftArguments) {
  return addShift(owner, venue, { staffMemberId, date, startTime, endTime });
}

async function topOf(locator: Locator) {
  return Math.round(await locator.evaluate((element) => element.getBoundingClientRect().top + window.scrollY));
}
