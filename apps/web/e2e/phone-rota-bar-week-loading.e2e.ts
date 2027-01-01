import { addDays } from '@rota-ready/shared';
import { expect, test, type BrowserContext, type Locator, type Page } from '@playwright/test';
import { openPageIn } from './journey-page';
import {
  addRole,
  addShift,
  addStaffMember,
  clickWeekLinkWithoutWaiting,
  createVenue,
  logIn,
  signUpOwner,
  thisWeekShownTo,
  weekHeadingName,
  type Owner,
} from './seed';

const venueName = 'The Bell';
const timeZone = 'Europe/London';
const phone360 = { width: 360, height: 740 };
const slowRunnerMarginMs = 10_000;
const longEnoughToHaveOpenedMs = 300;

let context: BrowserContext;
let page: Page;
let owner: Owner;
let venueId: string;
let shownWeek: string;
let nextWeek: string;
let more: Locator;

test.beforeAll(async ({ browser, baseURL }) => {
  owner = await signUpOwner(baseURL);
  venueId = (await createVenue(owner, { name: venueName, timeZone })).id;
  const chef = await addRole(owner, { venueId, name: 'Chef' });
  const ana = await addStaffMember(owner, venueId, { name: 'Ana Ash', roleId: chef.id, email: 'ana@example.com' });
  context = await browser.newContext({ viewport: phone360, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
  page = await openPageIn(context);
  await logIn(page, owner, venueName);
  shownWeek = addDays(await thisWeekShownTo(page, venueId), 7);
  nextWeek = addDays(shownWeek, 7);
  await addShift(
    owner,
    { id: venueId, timeZone },
    { staffMemberId: ana.id, date: addDays(shownWeek, 2), startTime: '09:00', endTime: '13:00' },
  );
  more = page.getByRole('region', { name: 'Rota actions' }).getByRole('button', { name: 'More' });
});

test.afterAll(async () => {
  await context.close();
  await owner.api.dispose();
});

test.describe.serial('when More is tapped while the next Week loads', () => {
  let releaseWeek: () => void;

  test.beforeAll(async () => {
    releaseWeek = await pressNextWeekAndHoldIt();
  });

  test.afterAll(async () => {
    await letTheWeekArrive(releaseWeek);
  });

  test('More opens nothing', async () => {
    await more.click();
    await expect(page.getByRole('dialog')).toHaveCount(0, { timeout: longEnoughToHaveOpenedMs });
  });

  test('the Week being left still shows', async () => {
    await expect(page.getByRole('heading', { name: weekHeadingName(shownWeek) })).toBeVisible();
  });

  test('More opens once the next Week has arrived', async () => {
    await page.clock.resume();
    releaseWeek();
    await page.getByRole('heading', { name: weekHeadingName(nextWeek) }).waitFor();
    await more.click();
    await expect(page.getByRole('dialog', { name: 'More' })).toBeVisible();
  });
});

test.describe.serial('when Enter is pressed on More while the next Week loads', () => {
  let releaseWeek: () => void;

  test.beforeAll(async () => {
    releaseWeek = await pressNextWeekAndHoldIt();
  });

  test.afterAll(async () => {
    await letTheWeekArrive(releaseWeek);
  });

  test('Enter opens nothing', async () => {
    await more.press('Enter');
    await expect(page.getByRole('dialog')).toHaveCount(0, { timeout: longEnoughToHaveOpenedMs });
  });

  test('the Week being left still shows', async () => {
    await expect(page.getByRole('heading', { name: weekHeadingName(shownWeek) })).toBeVisible();
  });
});

async function pressNextWeekAndHoldIt() {
  const { promise: weekHeld, resolve: releaseWeek }: PromiseWithResolvers<void> = Promise.withResolvers();
  await page.clock.install();
  await page.goto(`/venues/${venueId}/rota/${shownWeek}`);
  await expect(page.getByRole('heading', { name: weekHeadingName(shownWeek) })).toBeVisible();
  await page.route(new RegExp(`/api/.*/${nextWeek}`), async (route) => {
    await weekHeld;
    await route.continue();
  });
  await pauseClockWhereItIs();
  await clickWeekLinkWithoutWaiting(page, { link: 'Next Week' });
  return releaseWeek;
}

async function pauseClockWhereItIs() {
  const shownTime = await page.evaluate(() => Date.now());
  await page.clock.pauseAt(shownTime + slowRunnerMarginMs);
}

async function letTheWeekArrive(releaseWeek: () => void) {
  releaseWeek();
  await page.unrouteAll({ behavior: 'wait' });
  await page.clock.resume();
}
