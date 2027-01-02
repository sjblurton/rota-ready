import { addDays, departmentListSchema, weekDays } from '@rota-ready/shared';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { openPageIn, openSection, screenshotCloseUp, screenshotStep } from './journey-page';
import {
  addDepartment,
  addRole,
  addShift,
  addStaffMember,
  createVenue,
  giveManagerAccess,
  goToWeek,
  logIn,
  publishWeek,
  putVenueOnPlan,
  setStaffMemberHours,
  signUpManager,
  signUpOwner,
  thisWeekShownTo,
  weekHeadingName,
  type Owner,
} from './seed';
import { resizeWindow } from './resize-window';

const venueName = 'The Kestrel';
const timeZone = 'Europe/London';
const longDepartment = 'Front of house, the long bar and the garden';
const phone320 = { width: 320, height: 640 };
const phone360 = { width: 360, height: 740 };
const phone390 = { width: 390, height: 844 };
const people = ['Ann Archer', 'Ben Bright', 'Cat Cole', 'Dev Dunn', 'Eve Ellis', 'Fay Ford', 'Gus Gray', 'Hal Hart'];
const warningsButtonName = /^\d+ warnings?\. Tap to (see|hide)\.$/;
const gapAroundTheBanner = 8;

function nextWeekCrossingAYear(from: string) {
  let week = from;
  while (weekDays(week)[0]?.slice(0, 4) === weekDays(week)[6]?.slice(0, 4)) {
    week = addDays(week, 7);
  }
  return week;
}

test.describe.serial('The top of the phone Rota', () => {
  let context: BrowserContext;
  let page: Page;
  let owner: Owner;
  let venueId: string;
  let thisWeek: string;
  let departmentId: string;

  function grid() {
    return page.getByRole('table', { name: 'Rota' });
  }

  function heading(week: string) {
    return page.getByRole('heading', { level: 2, name: weekHeadingName(week) });
  }

  function goToThisWeek() {
    return page.getByRole('link', { name: /Go to this Week$/ });
  }

  function warnings() {
    return page.getByRole('status').getByRole('button', { name: warningsButtonName });
  }

  function banner() {
    return page.getByRole('status').filter({ has: page.getByRole('button', { name: warningsButtonName }) });
  }

  function departmentDropdown() {
    return page.getByRole('combobox', { name: 'Departments' });
  }

  async function sidewaysScroll() {
    return page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  }

  async function openWeek(week: string) {
    await page.goto(`/venues/${venueId}/rota/${week}`);
    await expect(grid()).toBeVisible();
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone });
    venueId = venue.id;
    const chef = await addRole(owner, { venueId, name: 'Chef' });
    const staffIds: string[] = [];
    for (const name of people) {
      const email = `${staffIds.length}@example.com`;
      staffIds.push((await addStaffMember(owner, venueId, { name, roleId: chef.id, email })).id);
    }
    context = await browser.newContext({ viewport: phone390, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
    page = await openPageIn(context);
    await logIn(page, owner, venueName);
    thisWeek = await thisWeekShownTo(page, venueId);
    for (const staffMemberId of staffIds) {
      await setStaffMemberHours(owner, { venueId, staffMemberId, hours: { targetHours: null, maximumHours: 1 } });
      await addShift(owner, venue, { staffMemberId, date: thisWeek, startTime: '11:00', endTime: '19:00' });
    }
    await publishWeek(owner, { venueId, weekStart: thisWeek });
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo, viewportOnly: true });
  });

  test.afterAll(async () => {
    await context.close();
    await owner.api.dispose();
  });

  test('shows the Week as a large heading with no button to go to this Week while on it', async () => {
    await openWeek(thisWeek);
    await expect(heading(thisWeek)).toBeVisible();
    await expect(goToThisWeek()).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Today' })).toHaveCount(0);
  });

  test('has no dropdown with one Department, only the badge', async () => {
    await expect(departmentDropdown()).toHaveCount(0);
    await expect(page.getByRole('main').getByText('Published', { exact: true })).toBeVisible();
  });

  test('changes Week with the arrows, and the heading then goes back to this Week', async ({
    browserName,
  }, testInfo) => {
    await goToWeek(page, { link: 'Next Week', weekStart: addDays(thisWeek, 7) });
    await goToWeek(page, { link: 'Next Week', weekStart: addDays(thisWeek, 14) });
    await goToWeek(page, { link: 'Previous Week', weekStart: addDays(thisWeek, 7) });
    await screenshotCloseUp(page.getByRole('main'), { name: 'heading-another-week', browserName, testInfo });

    await goToThisWeek().click();

    await expect(page).toHaveURL(new RegExp(`/rota/${thisWeek}`));
    await expect(goToThisWeek()).toHaveCount(0);
  });

  test('runs the grid from one edge of the screen to the other, with seven equal days', async () => {
    for (const size of [phone360, phone390]) {
      await resizeWindow(page, size);
      await openWeek(thisWeek);
      const table = await boxOf(grid());
      expect(table.x).toBe(0);
      expect(table.width).toBe(size.width);
      const widths = await grid()
        .getByRole('columnheader')
        .evaluateAll((cells) => cells.map((cell) => Math.round(cell.getBoundingClientRect().width)));
      expect(widths).toHaveLength(7);
      expect(Math.min(...widths)).toBe(Math.floor((size.width - 12) / 7 + 0.5));
      expect(await sidewaysScroll()).toBeLessThanOrEqual(0);
    }
  });

  test('puts the warnings banner edge to edge, straight above the day headings', async () => {
    const line = await boxOf(banner());
    const badge = await boxOf(page.getByRole('main').getByText('Published', { exact: true }).locator('../..'));
    const dayHeading = await boxOf(grid().getByRole('columnheader').first());
    expect(line.x).toBe(0);
    expect(line.width).toBe(phone390.width);
    expect(Math.round(line.y - (badge.y + badge.height))).toBe(gapAroundTheBanner);
    expect(Math.round(dayHeading.y - (line.y + line.height))).toBeLessThanOrEqual(gapAroundTheBanner + 1);
  });

  test('lists every warning, each starting with a name, and can scroll to the last one above the bar', async ({
    browserName,
  }, testInfo) => {
    await openSection(warnings(), page.locator('body'));
    const lines = page.getByRole('list', { name: 'Other warnings' }).getByRole('listitem');
    await expect(lines).toHaveText(people.map((name) => `${name} has 8h, over their maximum of 1h`));
    const last = page.getByText('You can still save and Publish.');
    await last.evaluate((line) => line.scrollIntoView({ block: 'end' }));
    await page.mouse.wheel(0, 100);
    await expect
      .poll(async () => {
        const line = await boxOf(last);
        const bar = await boxOf(page.getByRole('region', { name: 'Rota actions' }));
        return line.y >= 0 && line.y + line.height <= bar.y;
      })
      .toBe(true);
    await screenshotCloseUp(banner(), {
      name: 'warnings-open',
      browserName,
      testInfo,
    });
  });

  test('keeps the day headings at the top while the Rota scrolls', async () => {
    await openWeek(thisWeek);
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await expect.poll(async () => Math.round((await boxOf(grid().getByRole('columnheader').first())).y)).toBe(0);
  });

  test('cuts a long Department name short and keeps the badge on screen', async ({ browserName }, testInfo) => {
    await resizeWindow(page, phone360);
    await addDepartment(owner, venueId, { name: longDepartment, currentDepartmentName: 'Kitchen' });
    await openWeek(addDays(thisWeek, 7));
    const departments = departmentListSchema.parse(
      await (await owner.api.get(`/api/venues/${venueId}/departments`)).json(),
    );
    departmentId = departments.find(({ name }) => name === longDepartment)?.id ?? '';
    await page.goto(`/venues/${venueId}/rota/${addDays(thisWeek, 7)}?department=${departmentId}`);
    await expect(departmentDropdown()).toHaveValue(departmentId);
    await expect(departmentDropdown().locator('option:checked')).toHaveText(longDepartment);
    const badge = await boxOf(page.getByRole('main').getByText('Draft', { exact: true }));
    const dropdown = await boxOf(departmentDropdown());
    expect(badge.x + badge.width).toBeLessThanOrEqual(phone360.width);
    expect(badge.x).toBeGreaterThanOrEqual(dropdown.x + dropdown.width);
    expect(await sidewaysScroll()).toBeLessThanOrEqual(0);
    await screenshotCloseUp(page.getByRole('main'), { name: 'long-department', browserName, testInfo });
  });

  test('stays in the chosen Department when the heading goes to this Week', async () => {
    await goToThisWeek().click();
    await expect(heading(thisWeek)).toBeVisible();
    await expect(page).toHaveURL(new RegExp(String.raw`/rota/${thisWeek}\?department=${departmentId}`));
  });

  test('shows the chosen Department its own status while its Rota is still loading', async () => {
    await openWeek(thisWeek);
    await expect(page.getByRole('main').getByText('Published', { exact: true })).toBeVisible();
    const { promise: held, resolve: release } = Promise.withResolvers<null>();
    const isChosenRota = (url: URL) => url.pathname.includes(`/departments/${departmentId}/rotas/`);
    await page.route(isChosenRota, async (route) => {
      await held;
      await route.continue();
    });

    await departmentDropdown().selectOption(departmentId);

    await expect(departmentDropdown()).toHaveValue(departmentId);
    await expect(page.getByRole('main').getByText('Draft', { exact: true })).toBeVisible();
    await expect(page.getByRole('main').getByText('Published', { exact: true })).toHaveCount(0);
    release(null);
    await expect(warnings()).toHaveCount(0);
    await page.unroute(isChosenRota);
  });

  test('gives a Manager with Can view the same edge-to-edge grid and heading', async ({ browser, baseURL }) => {
    await putVenueOnPlan(venueId, 'pro');
    const departments = departmentListSchema.parse(
      await (await owner.api.get(`/api/venues/${venueId}/departments`)).json(),
    );
    const kitchen = departments.find(({ name }) => name === 'Kitchen');
    const manager = await signUpManager({ baseURL, venueId });
    await giveManagerAccess(manager, kitchen?.id ?? '', 'view');
    const managerContext = await browser.newContext({ viewport: phone390, hasTouch: true, isMobile: true });
    const owners = page;
    page = await openPageIn(managerContext);
    await logIn(page, manager, venueName);
    await openWeek(thisWeek);
    await expect(heading(thisWeek)).toBeVisible();
    await expect(page.getByRole('main').getByText('Published', { exact: true })).toBeVisible();
    const table = await boxOf(grid());
    expect(table.x).toBe(0);
    expect(table.width).toBe(phone390.width);
    expect(await sidewaysScroll()).toBeLessThanOrEqual(0);
    await expect(page.getByRole('button', { name: 'Key', exact: true })).toHaveCount(0);
    await screenshotCloseUp(page.getByRole('main'), {
      name: 'viewer',
      browserName: 'chromium',
      testInfo: test.info(),
    });
    await managerContext.close();
    await manager.api.dispose();
    page = owners;
  });
});

test.describe.serial('when a phone 360 px wide with 130% text shows a Week across a year', () => {
  let context: BrowserContext;
  let page: Page;
  let owner: Owner;
  let week: string;

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venueId = (await createVenue(owner, { name: venueName, timeZone })).id;
    const chef = await addRole(owner, { venueId, name: 'Chef' });
    await addStaffMember(owner, venueId, { name: 'Ann Archer', roleId: chef.id });
    context = await browser.newContext({ viewport: phone360, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
    page = await openPageIn(context);
    await logIn(page, owner, venueName);
    week = nextWeekCrossingAYear(await thisWeekShownTo(page, venueId));
    await page.goto(`/venues/${venueId}/rota/${week}`);
    await expect(page.getByRole('table', { name: 'Rota' })).toBeVisible();
    await setTextSize(page, { percent: 130, pixels: '20.8px' });
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo, viewportOnly: true });
  });

  test.afterAll(async () => {
    await context.close();
    await owner.api.dispose();
  });

  test('keeps the Week between the arrows in one row', async () => {
    const { previous, title, next } = await headingRow(page, week);
    const middle = title.y + title.height / 2;
    expect(previous.x).toBeGreaterThanOrEqual(0);
    expect(title.x).toBeGreaterThanOrEqual(previous.x + previous.width);
    expect(title.x + title.width).toBeLessThanOrEqual(next.x);
    expect(next.x + next.width).toBeLessThanOrEqual(phone360.width);
    expect(middle).toBeGreaterThan(previous.y);
    expect(middle).toBeLessThan(previous.y + previous.height);
    expect(middle).toBeGreaterThan(next.y);
    expect(middle).toBeLessThan(next.y + next.height);
  });

  test('has no sideways scroll', async () => {
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  });

  test('shows the whole Week', async ({ browserName }, testInfo) => {
    const cutOff = await page
      .getByRole('heading', { level: 2, name: weekHeadingName(week) })
      .evaluate((heading) =>
        Math.max(...[heading, ...heading.querySelectorAll('span')].map((part) => part.scrollWidth - part.clientWidth)),
      );
    expect(cutOff).toBe(0);
    await screenshotCloseUp(page.getByRole('main'), { name: 'heading-across-a-year', browserName, testInfo });
  });
});

test.describe.serial('when a phone 320 px wide with 200% text shows a Week across a year', () => {
  let context: BrowserContext;
  let page: Page;
  let owner: Owner;
  let week: string;

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venueId = (await createVenue(owner, { name: venueName, timeZone })).id;
    const chef = await addRole(owner, { venueId, name: 'Chef' });
    await addStaffMember(owner, venueId, { name: 'Ann Archer', roleId: chef.id });
    context = await browser.newContext({ viewport: phone320, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
    page = await openPageIn(context);
    await logIn(page, owner, venueName);
    week = nextWeekCrossingAYear(await thisWeekShownTo(page, venueId));
    await page.goto(`/venues/${venueId}/rota/${week}`);
    await expect(page.getByRole('table', { name: 'Rota' })).toBeVisible();
    await setTextSize(page, { percent: 200, pixels: '32px' });
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo, viewportOnly: true });
  });

  test.afterAll(async () => {
    await context.close();
    await owner.api.dispose();
  });

  test('keeps the Week between the arrows in one row', async () => {
    const { previous, title, next } = await headingRow(page, week);
    const middle = title.y + title.height / 2;
    expect(previous.x).toBeGreaterThanOrEqual(0);
    expect(title.x).toBeGreaterThanOrEqual(previous.x + previous.width);
    expect(title.x + title.width).toBeLessThanOrEqual(next.x);
    expect(next.x + next.width).toBeLessThanOrEqual(phone320.width);
    expect(middle).toBeGreaterThan(previous.y);
    expect(middle).toBeLessThan(previous.y + previous.height);
    expect(middle).toBeGreaterThan(next.y);
    expect(middle).toBeLessThan(next.y + next.height);
  });

  test('keeps both arrows at least 44 px wide', async () => {
    const { previous, next } = await headingRow(page, week);
    expect(Math.min(previous.width, next.width)).toBeGreaterThanOrEqual(44);
  });

  test('shows the whole Week', async ({ browserName }, testInfo) => {
    const cutOff = await page
      .getByRole('heading', { level: 2, name: weekHeadingName(week) })
      .evaluate((heading) =>
        Math.max(...[heading, ...heading.querySelectorAll('span')].map((part) => part.scrollWidth - part.clientWidth)),
      );
    expect(cutOff).toBe(0);
    await screenshotCloseUp(page.getByRole('main'), { name: 'heading-large-text', browserName, testInfo });
  });
});

test.describe.serial('when a phone opens a help page with the Key', () => {
  let context: BrowserContext;
  let page: Page;

  test.beforeAll(async ({ browser }) => {
    context = await browser.newContext({ viewport: phone360, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
    page = await openPageIn(context);
    await page.goto('/help/build-a-week');
    await expect(page.getByRole('button', { name: 'Key', exact: true })).toBeVisible();
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo, viewportOnly: true });
  });

  test.afterAll(async () => {
    await context.close();
  });

  test('has the Key folded to one line', async () => {
    await expect(page.getByRole('button', { name: 'Key', exact: true })).toHaveAttribute('aria-expanded', 'false');
    await expect(page.getByRole('list', { name: 'Key' })).toHaveCount(0);
    await expect(page.getByRole('list', { name: 'Marks on Shift boxes' })).toHaveCount(0);
  });

  test('has the overview picture on the first screen, under the Key', async () => {
    const line = await boxOf(page.getByRole('button', { name: 'Key', exact: true }));
    const picture = await boxOf(page.getByRole('main').getByRole('img').first());
    expect(picture.y).toBeGreaterThanOrEqual(line.y + line.height);
    expect(picture.y).toBeLessThan(phone360.height);
  });

  test('keeps the Key line where it is when a tap opens it', async () => {
    const line = page.getByRole('button', { name: 'Key', exact: true });
    const closed = await boxOf(line);
    await openSection(line, page.getByRole('main'));
    expect(await boxOf(line)).toEqual(closed);
  });

  test('explains every day mark in the open Key', async () => {
    await expect(page.getByRole('list', { name: 'Key' }).getByRole('listitem')).toHaveText([
      'Today',
      'Past day: Shifts can still be added and edited',
      'Closed: no Opening Hours that weekday, or a closed Special Day',
      'Bank Holiday: hours stay the same unless you add a Special Day',
      'Unavailable all day: dates off, or all day every week',
      'Unavailable part of the day: tap the day to see the times',
    ]);
  });

  test('explains every Shift mark in the open Key', async ({ browserName }, testInfo) => {
    await expect(page.getByRole('list', { name: 'Marks on Shift boxes' }).getByRole('listitem')).toHaveText([
      'Needs cover',
      "Not seen yet: it isn't marked Seen. Once the Shift has started it is No reply",
      'Not sent to staff yet',
      'Has a note',
      'Seen',
      '+1More marks: tap the Shift to see them all',
      'Has a warning',
      'Drafted by AI',
      '9–5Removed: staff still see the Shift until you Send Updates',
    ]);
    await screenshotCloseUp(page.getByRole('main'), { name: 'help-open-key', browserName, testInfo });
  });

  test('closes the Key when its line is tapped again', async () => {
    await page.getByRole('button', { name: 'Key', exact: true }).click();
    await expect(page.getByRole('list', { name: 'Key' })).toHaveCount(0);
    await expect(page.getByRole('list', { name: 'Marks on Shift boxes' })).toHaveCount(0);
  });

  test('has the Key folded on the help page for a Published Week', async () => {
    await page.goto('/help/see-whos-confirmed');
    await expect(page.getByRole('button', { name: 'Key', exact: true })).toHaveAttribute('aria-expanded', 'false');
    await expect(page.getByRole('list', { name: 'Key' })).toHaveCount(0);
    await expect(page.getByRole('list', { name: 'Marks on Shift boxes' })).toHaveCount(0);
  });
});

async function boxOf(locator: ReturnType<Page['locator']>) {
  const box = await locator.boundingBox();
  if (!box) {
    throw new Error('Nothing to measure');
  }
  return box;
}

type SetTextSizeArguments = { percent: number; pixels: string };

async function setTextSize(page: Page, { percent, pixels }: SetTextSizeArguments) {
  await page.addStyleTag({ content: `html { font-size: ${percent}%; }` });
  await expect(page.locator('html')).toHaveCSS('font-size', pixels);
  await expect.poll(() => page.evaluate(() => document.getAnimations().length)).toBe(0);
}

async function headingRow(page: Page, week: string) {
  const elements = {
    previous: await page.getByRole('link', { name: 'Previous Week' }).elementHandle(),
    title: await page.getByRole('heading', { level: 2, name: weekHeadingName(week) }).elementHandle(),
    next: await page.getByRole('link', { name: 'Next Week' }).elementHandle(),
  };
  return page.evaluate(
    ({ previous, title, next }) => ({
      previous: previous.getBoundingClientRect().toJSON() as DOMRect,
      title: title.getBoundingClientRect().toJSON() as DOMRect,
      next: next.getBoundingClientRect().toJSON() as DOMRect,
    }),
    elements,
  );
}
