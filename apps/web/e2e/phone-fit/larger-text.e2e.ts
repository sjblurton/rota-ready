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

const smallAndLargerText = [
  { width: 320, height: 640, textSize: '100%' },
  { width: 320, height: 640, textSize: '130%' },
  { width: 320, height: 640, textSize: '150%' },
  { width: 360, height: 740, textSize: '130%' },
  { width: 360, height: 740, textSize: '150%' },
  { width: 390, height: 844, textSize: '130%' },
  { width: 390, height: 844, textSize: '150%' },
];

const timeZone = 'Europe/London';

const helpPaths = [
  '/help',
  '/help/set-up-your-venue',
  '/help/add-your-staff',
  '/help/build-a-week',
  '/help/copy-last-week',
  '/help/publish-and-send-staff-links',
  '/help/see-whos-confirmed',
  '/help/change-a-published-week',
  '/help/draft-a-week-with-ai',
];

const visitorPaths = ['/', '/privacy', '/login', '/signup', ...helpPaths];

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

async function openPath(page: Page, path: string) {
  await page.goto(path);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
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

  for (const path of visitorPaths) {
    test(`${path} fits for a visitor`, async ({ browserName }, testInfo) => {
      await openPath(page, path);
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

  test('a Staff Member’s Weekends fit', async ({ browserName }, testInfo) => {
    await page.goto(`/venues/${venueId}/rota`);
    await page.getByRole('button', { name: /^Ana Ash/ }).click();
    const panel = page.getByRole('dialog', { name: 'Ana Ash' });
    await expect(panel.getByRole('columnheader', { name: 'Sunday' })).toBeVisible();
    await expectFitsAtEverySize(page, { browserName, testInfo });
  });
});
