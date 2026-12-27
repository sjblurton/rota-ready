import { addDays } from '@rota-ready/shared';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { openPageIn, screenshotCloseUp, screenshotStep } from '../journey-page';
import {
  addRole,
  addClosedSpecialDay,
  addShift,
  addStaffMember,
  addUnavailableDate,
  askForCoverAsStaffMember,
  changeShift,
  createVenue,
  deleteShift,
  giveManagerAccess,
  logIn,
  publishWeek,
  putVenueOnPlan,
  setOpeningHours,
  signUpManager,
  signUpOwner,
  staffLinkOf,
  thisWeekShownTo,
  type Owner,
} from '../seed';
import { resizeWindow } from '../resize-window';
import { expectNothingCutOffSideways } from './check';
import { helpTasks, openHelpTask, openPath } from './open-page';

const smallAndLargerText = [
  { width: 320, height: 640, textSize: '100%' },
  { width: 320, height: 640, textSize: '130%' },
  { width: 320, height: 640, textSize: '150%' },
  { width: 360, height: 740, textSize: '130%' },
  { width: 360, height: 740, textSize: '150%' },
  { width: 390, height: 844, textSize: '130%' },
  { width: 390, height: 844, textSize: '150%' },
];

const rotaSizes = [
  ...smallAndLargerText,
  { width: 360, height: 740, textSize: '100%' },
  { width: 360, height: 740, textSize: '115%' },
  { width: 384, height: 824, textSize: '100%' },
  { width: 384, height: 824, textSize: '115%' },
  { width: 384, height: 824, textSize: '130%' },
];

const headerRows = [
  { width: 320, height: 640, rows: 2 },
  { width: 360, height: 740, rows: 2 },
  { width: 375, height: 667, rows: 1 },
  { width: 390, height: 844, rows: 1 },
];

const timeZone = 'Europe/London';

const visitorScreens = [
  ...[
    '/',
    '/privacy',
    '/login',
    '/signup',
    '/forgot-password',
    '/reset-password',
    '/reset-password#token_hash=a-link',
    '/help',
  ].map((path) => ({
    name: path,
    open: (page: Page) => openPath(page, path),
  })),
  ...helpTasks.map((slug) => ({ name: `the ${slug} help page`, open: (page: Page) => openHelpTask(page, slug) })),
];

async function expectFitsAtEverySize(
  page: Page,
  {
    browserName,
    testInfo,
    sizes = smallAndLargerText,
  }: { browserName: string; testInfo: ReturnType<typeof test.info>; sizes?: typeof smallAndLargerText },
) {
  for (const { textSize, ...size } of sizes) {
    await test.step(`${size.width} px with ${textSize} text`, async () => {
      await resizeWindow(page, size);
      await page.evaluate((fontSize) => (document.documentElement.style.fontSize = fontSize), textSize);
      await screenshotStep(page, { browserName, testInfo, name: `${size.width}-${textSize}`, viewportOnly: true });
      await expectNothingCutOffSideways(page);
    });
  }
}

function rowsIn(header: Element) {
  const boxes = [...header.querySelectorAll('a')].map((link) => link.getBoundingClientRect());
  const middles = boxes.map((box) => box.top + box.height / 2).toSorted((a, b) => a - b);
  return middles.filter((middle, index) => index === 0 || middle - (middles[index - 1] ?? 0) > 10).length;
}

async function expectHeaderRows(page: Page, allowed: typeof headerRows) {
  for (const { rows, ...size } of allowed) {
    await test.step(`${size.width} px`, async () => {
      await resizeWindow(page, size);
      await expect.poll(() => page.getByRole('banner').evaluate(rowsIn)).toBeLessThanOrEqual(rows);
    });
  }
}

test.describe('Small phones and larger text', () => {
  let context: BrowserContext;
  let page: Page;

  test.beforeAll(async ({ browser }) => {
    context = await browser.newContext({ hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
    page = await openPageIn(context);
  });

  test.afterAll(async () => {
    await context.close();
  });

  test('the public header keeps to as few rows as it can for a visitor', async () => {
    await openPath(page, '/');
    await expectHeaderRows(page, headerRows);
  });

  for (const screen of visitorScreens) {
    test(`${screen.name} fits for a visitor`, async ({ browserName }, testInfo) => {
      await screen.open(page);
      await expectFitsAtEverySize(page, { browserName, testInfo });
    });
  }
});

test.describe('Small phones and larger text, logged in', () => {
  let context: BrowserContext;
  let page: Page;
  let owner: Owner;
  let venueId: string;

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venueName = 'The Old Coach House';
    venueId = (await createVenue(owner, { name: venueName, timeZone })).id;
    const chef = await addRole(owner, { venueId, name: 'Chef' });
    const ana = await addStaffMember(owner, venueId, { name: 'Ana Ash', roleId: chef.id });
    context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
      reducedMotion: 'reduce',
    });
    page = await openPageIn(context);
    await logIn(page, owner, venueName);
    await addShift(
      owner,
      { id: venueId, timeZone },
      { staffMemberId: ana.id, date: await thisWeekShownTo(page, venueId), startTime: '09:00', endTime: '13:00' },
    );
  });

  test.afterAll(async () => {
    await context.close();
    await owner.api.dispose();
  });

  test('the public header fits for someone logged in', async ({ browserName }, testInfo) => {
    await openPath(page, '/privacy');
    await expect(page.getByRole('link', { name: 'Back to your Venue' })).toBeVisible();
    await expectFitsAtEverySize(page, { browserName, testInfo });
  });

  test('the public header takes one row for someone logged in', async () => {
    await openPath(page, '/privacy');
    await expect(page.getByRole('link', { name: 'Back to your Venue' })).toBeVisible();
    await expectHeaderRows(
      page,
      headerRows.map((size) => ({ ...size, rows: 1 })),
    );
  });

  test('a Staff Member’s Weekends fit', async ({ browserName }, testInfo) => {
    await page.goto(`/venues/${venueId}/rota`);
    await page.getByRole('button', { name: /^Ana Ash/ }).click();
    const panel = page.getByRole('dialog', { name: 'Ana Ash' });
    await expect(panel.getByRole('columnheader', { name: 'Sunday' })).toBeVisible();
    await expectFitsAtEverySize(page, { browserName, testInfo });
  });
});

test.describe.serial('Small phones and larger text, on a week’s Rota', () => {
  const venueName = 'The Old Coach House';
  let context: BrowserContext;
  let page: Page;
  let owner: Owner;
  let manager: Owner;
  let venueId: string;
  let week: string;

  function openRota(viewer: Page) {
    return viewer.goto(`/venues/${venueId}/rota/${week}`);
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    venueId = (await createVenue(owner, { name: venueName, timeZone })).id;
    const venue = { id: venueId, timeZone };
    await setOpeningHours(owner, venueId, {
      weekdays: [1, 2, 3, 4, 5, 6, 7],
      periods: [{ opensAt: '09:00', closesAt: '23:00' }],
    });
    const chef = await addRole(owner, { venueId, name: 'Chef' });
    context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
      reducedMotion: 'reduce',
    });
    page = await openPageIn(context);
    await logIn(page, owner, venueName);
    week = addDays(await thisWeekShownTo(page, venueId), 14);

    const ana = await addStaffMember(owner, venueId, { name: 'Ana Ash', roleId: chef.id, email: 'ana@example.com' });
    const ben = await addStaffMember(owner, venueId, { name: 'Ben Birch', roleId: chef.id, email: 'ben@example.com' });
    function shiftFor(
      staffMemberId: string,
      shift: { day: number; startTime: string; endTime: string; notes?: string },
    ) {
      const { day, ...details } = shift;
      return addShift(owner, venue, { staffMemberId, date: addDays(week, day), ...details });
    }
    await shiftFor(ana.id, { day: 0, startTime: '09:00', endTime: '13:00' });
    await addShift(owner, venue, {
      staffMemberId: ana.id,
      date: week,
      startTime: '17:00',
      endTime: '',
      untilClose: true,
    });
    const removed = await shiftFor(ana.id, { day: 1, startTime: '10:00', endTime: '18:00' });
    const asked = await shiftFor(ben.id, {
      day: 0,
      startTime: '11:00',
      endTime: '19:00',
      notes: 'Ask about the late bus',
    });
    const moved = await shiftFor(ben.id, { day: 1, startTime: '12:00', endTime: '20:00', notes: 'Deliveries' });
    await addClosedSpecialDay(owner, { venueId, date: addDays(week, 6) });
    await publishWeek(owner, { venueId, weekStart: week });
    await deleteShift(owner, { venueId, shift: removed });
    await askForCoverAsStaffMember(owner, {
      staffLink: await staffLinkOf(owner, { venueId, staffMemberId: ben.id }),
      shiftId: asked.id,
    });
    await changeShift(owner, {
      venueId,
      shift: moved,
      changes: { endsAt: new Date(Date.parse(moved.endsAt) + 60 * 60 * 1000).toISOString() },
    });
    await addUnavailableDate(owner, { venueId, staffMemberId: ben.id, dates: { firstDate: addDays(week, 1) } });
    await addUnavailableDate(owner, { venueId, staffMemberId: ben.id, dates: { firstDate: addDays(week, 2) } });

    await putVenueOnPlan(venueId, 'pro');
    manager = await signUpManager({ baseURL, venueId });
    const [department] = (await (await owner.api.get(`/api/venues/${venueId}/departments`)).json()) as { id: string }[];
    await giveManagerAccess(manager, department?.id ?? '', 'view');
  });

  test.afterAll(async () => {
    await context.close();
    await owner.api.dispose();
    await manager.api.dispose();
  });

  test('the Owner’s Rota fits', async ({ browserName }, testInfo) => {
    await openRota(page);
    await expect(page.getByRole('button', { name: 'Send Updates' })).toBeVisible();
    await expect(page.getByRole('img', { name: 'Removed Shift, 10:00–18:00' })).toBeVisible();
    await screenshotCloseUp(page.getByRole('table', { name: 'Rota' }), { name: 'grid', browserName, testInfo });
    await expectFitsAtEverySize(page, { browserName, testInfo, sizes: rotaSizes });
  });

  test('a view-only Manager’s Rota fits', async ({ browser, browserName }, testInfo) => {
    const managerContext = await browser.newContext({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
      reducedMotion: 'reduce',
    });
    const managerPage = await openPageIn(managerContext);
    await managerPage.goto('/login');
    await managerPage.getByLabel('Email').fill(manager.email);
    await managerPage.getByLabel('Password').fill(manager.password);
    await managerPage.getByRole('button', { name: 'Log in' }).click();
    await expect(managerPage.getByRole('heading', { level: 1 })).toHaveText(venueName, { timeout: 15_000 });
    await openRota(managerPage);
    await expect(managerPage.getByRole('button', { name: /^View Ana Ash's Shift on .*, 09:00/ })).toBeVisible();
    await screenshotCloseUp(managerPage.getByRole('table', { name: 'Rota' }), { name: 'grid', browserName, testInfo });
    await expectFitsAtEverySize(managerPage, { browserName, testInfo, sizes: rotaSizes });
    await managerContext.close();
  });
});
