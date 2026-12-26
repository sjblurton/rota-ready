import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { openPageIn, screenshotStep } from '../journey-page';
import {
  addRole,
  addShift,
  addStaffMember,
  createVenue,
  logIn,
  signUpOwner,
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
  { browserName, testInfo }: { browserName: string; testInfo: ReturnType<typeof test.info> },
) {
  for (const { textSize, ...size } of smallAndLargerText) {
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
