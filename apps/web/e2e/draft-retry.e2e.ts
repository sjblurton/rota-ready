import { addDays, plan } from '@rota-ready/shared';
import { expect, test, type Locator, type Page, type Route } from '@playwright/test';
import { STUB_SKIP_THEN_FAIL_ONCE } from './anthropic-stub';
import { openJourneyPage, screenshotCloseUp, screenshotStep } from './journey-page';
import {
  addRole,
  addShiftNeed,
  addStaffMember,
  createVenue,
  logIn,
  putVenueOnPlan,
  signUpOwner,
  thisWeekShownTo,
  type Owner,
} from './seed';
import { startGif } from './record-gif';
import { resizeWindow } from './resize-window';

const SHORTFALLS = '**/shift-need-shortfalls';
const EVERY_API_REQUEST = '**/api/**';
const NINETY_SECONDS_MS = 90_000;
const cantReach = "Can't reach Rota Ready. Trying again…";
const failedMessage = 'The draft stopped because something went wrong.';
const smallPhone = { width: 320, height: 640 };
const computer = { width: 1280, height: 720 };
const tallComputer = { width: 1280, height: 1100 };

let page: Page;
let owner: Owner;
let venueId: string;
let firstWeek: string;

function panel() {
  return page.getByRole('region', { name: 'Draft with AI' }).or(page.getByRole('dialog', { name: 'Draft with AI' }));
}

function instructionsBox() {
  return panel().getByLabel('Instructions for this Week (optional)');
}

function retryButton() {
  return panel().getByRole('button', { name: 'Retry' });
}

function skippedLine() {
  return panel().locator('summary', { hasText: '1 skipped' });
}

function checkAgain() {
  return panel().getByRole('button', { name: 'Check Shift Needs again' });
}

async function openPanelOn(weeksOn: number) {
  await page.goto(`/venues/${venueId}/rota/${addDays(firstWeek, weeksOn * 7)}`);
  await page.getByRole('button', { name: 'Draft with AI' }).click();
  await expect(panel()).toBeVisible();
}

async function draftWith(instructions: string) {
  await instructionsBox().fill(instructions);
  await panel().getByRole('button', { name: 'Draft', exact: true }).click();
}

async function topOf(locator: Locator) {
  const box = await locator.boundingBox();
  return box?.y;
}

test.beforeAll(async ({ browser, baseURL }) => {
  owner = await signUpOwner(baseURL);
  const venueName = 'The Second Go';
  venueId = (await createVenue(owner, { name: venueName, timeZone: 'Europe/London' })).id;
  await putVenueOnPlan(venueId, plan.preview);
  const floor = await addRole(owner, { venueId, name: 'Floor' });
  await addStaffMember(owner, venueId, { name: 'Sam Jones', roleId: floor.id });
  const friday = { roleId: floor.id, weekday: 5, startTime: '18:00', endTime: '23:00', headcount: 1 } as const;
  await addShiftNeed(owner, venueId, friday);
  page = await openJourneyPage(browser);
  await logIn(page, owner, venueName);
  firstWeek = addDays(await thisWeekShownTo(page, venueId), 14);
});

test.afterEach(async ({ browserName }, testInfo) => {
  await screenshotStep(page, { browserName, testInfo });
});

test.afterAll(async () => {
  await page.close();
  await owner.api.dispose();
});

test.describe.serial('when a draft fails after skipping a Shift', () => {
  test.beforeAll(async () => {
    await openPanelOn(0);
    await draftWith(`${STUB_SKIP_THEN_FAIL_ONCE} ${crypto.randomUUID()}`);
  });

  test('the panel says it failed', async () => {
    await expect(panel().getByRole('paragraph').filter({ hasText: failedMessage })).toBeVisible();
  });

  test('Retry carries on, adding what is left', async () => {
    await retryButton().click();
    await expect(panel().locator('[aria-live="polite"]')).toHaveText(
      'Finished: 2 Shifts added, 1 Shift Need not met, 1 skipped',
    );
  });

  test('the Shift skipped before Retry is still listed', async ({ browserName }, testInfo) => {
    await expect(skippedLine()).toBeVisible();
    await screenshotCloseUp(panel(), { name: 'kept-skip', browserName, testInfo });
  });

  test('the cursor is back in the instructions box', async () => {
    await expect(instructionsBox()).toBeFocused();
  });
});

test.describe.serial('when a draft fails on a small phone', () => {
  let draftTop: number | undefined;

  test.beforeAll(async () => {
    await resizeWindow(page, smallPhone);
    await page.goto(`/venues/${venueId}/rota/${addDays(firstWeek, 7)}`);
    await page.getByRole('main').getByRole('button', { name: 'Draft with AI' }).click();
    draftTop = await topOf(panel().getByRole('button', { name: 'Draft', exact: true }));
    await draftWith(`${STUB_SKIP_THEN_FAIL_ONCE} ${crypto.randomUUID()}`);
    await expect(retryButton()).toBeVisible();
  });

  test.afterAll(async () => {
    await resizeWindow(page, computer);
  });

  test('the message is in view', async ({ browserName }, testInfo) => {
    await screenshotCloseUp(panel(), { name: 'failed-small-phone', browserName, testInfo });
    await expect(panel().getByRole('paragraph').filter({ hasText: failedMessage })).toBeInViewport({ ratio: 1 });
  });

  test('Retry is in view', async () => {
    await expect(retryButton()).toBeInViewport({ ratio: 1 });
  });

  test('Draft is where it was', async () => {
    expect(await topOf(panel().getByRole('button', { name: 'Draft', exact: true }))).toBe(draftTop);
  });

  test('Retry keeps the Shift skipped before it listed', async () => {
    const gif = await startGif(page.getByRole('dialog', { name: 'Draft with AI' }), { name: 'retry-keeps-skips' });
    await gif.press(retryButton());
    await gif.press(skippedLine());
    await expect(panel().getByRole('listitem').filter({ hasText: 'already has a Shift' })).toBeVisible();
    await gif.stop();
  });
});

test.describe.serial('when the Shift Needs cannot be checked', () => {
  test.beforeAll(async () => {
    await page.route(SHORTFALLS, (route) => route.fulfill({ status: 500, json: { code: 'internal_error' } }));
    await openPanelOn(2);
    await draftWith('Three days.');
  });

  test.afterAll(async () => {
    await page.unroute(SHORTFALLS);
  });

  test('the panel offers to check them again', async ({ browserName }, testInfo) => {
    await expect(checkAgain()).toBeVisible();
    await screenshotCloseUp(panel(), { name: 'check-again', browserName, testInfo });
  });

  test('checking again lists what is short and announces the count', async () => {
    await page.unroute(SHORTFALLS);
    await checkAgain().click();
    await expect(panel().locator('[aria-live="polite"]')).toHaveText('Finished: 3 Shifts added, 1 Shift Need not met');
  });

  test('the cursor goes to the instructions box as the button goes', async () => {
    await expect(instructionsBox()).toBeFocused();
  });
});

test.describe.serial('when nothing answers', () => {
  const held: Route[] = [];

  test.beforeAll(async () => {
    await resizeWindow(page, tallComputer);
    await openPanelOn(3);
    await page.route(EVERY_API_REQUEST, (route) => {
      held.push(route);
    });
    await draftWith('Three days.');
    await expect.poll(() => held.length).toBeGreaterThan(0);
  });

  test.afterAll(async () => {
    await page.unrouteAll({ behavior: 'ignoreErrors' });
    await resizeWindow(page, computer);
  });

  test('the panel says it cannot reach Rota Ready after 90 seconds', async ({ browserName }, testInfo) => {
    await page.clock.fastForward(NINETY_SECONDS_MS);
    await expect(panel().getByText(cantReach)).toBeVisible();
    await screenshotCloseUp(panel(), { name: 'cant-reach', browserName, testInfo });
  });
});
