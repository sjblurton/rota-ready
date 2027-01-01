import { addDays, apiErrorCode, plan } from '@rota-ready/shared';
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
    await expect(
      page.getByRole('region', { name: 'Draft with AI' }).getByRole('paragraph').filter({ hasText: failedMessage }),
    ).toBeVisible();
  });

  test('Retry adds the Shifts left', async () => {
    await page.getByRole('region', { name: 'Draft with AI' }).getByRole('button', { name: 'Retry' }).click();
    await expect(page.getByRole('region', { name: 'Draft with AI' }).locator('[aria-live="polite"]')).toContainText(
      'Finished: 2 Shifts added',
    );
  });

  test('it counts the Shift Need not met', async () => {
    await expect(page.getByRole('region', { name: 'Draft with AI' }).locator('[aria-live="polite"]')).toContainText(
      '1 Shift Need not met',
    );
  });

  test('it counts the skip from before Retry', async () => {
    await expect(page.getByRole('region', { name: 'Draft with AI' }).locator('[aria-live="polite"]')).toContainText(
      '1 skipped',
    );
  });

  test('the Shift skipped before Retry is still listed', async ({ browserName }, testInfo) => {
    await expect(
      page.getByRole('region', { name: 'Draft with AI' }).locator('summary', { hasText: '1 skipped' }),
    ).toBeVisible();
    await screenshotCloseUp(page.getByRole('region', { name: 'Draft with AI' }), {
      name: 'kept-skip',
      browserName,
      testInfo,
    });
  });

  test('the cursor is back in the instructions box', async () => {
    await expect(
      page.getByRole('region', { name: 'Draft with AI' }).getByLabel('Instructions for this Week (optional)'),
    ).toBeFocused();
  });
});

test.describe.serial('when a draft fails on a small phone', () => {
  let draftTop: number | undefined;
  let gif: Awaited<ReturnType<typeof startGif>>;

  test.beforeAll(async () => {
    await resizeWindow(page, smallPhone);
    await page.goto(`/venues/${venueId}/rota/${addDays(firstWeek, 7)}`);
    await page.getByRole('main').getByRole('button', { name: 'Draft with AI' }).click();
    draftTop = await topOf(
      page.getByRole('dialog', { name: 'Draft with AI' }).getByRole('button', { name: 'Draft', exact: true }),
    );
    await draftWith(`${STUB_SKIP_THEN_FAIL_ONCE} ${crypto.randomUUID()}`);
    await expect(
      page.getByRole('dialog', { name: 'Draft with AI' }).getByRole('button', { name: 'Retry' }),
    ).toBeVisible();
  });

  test.afterAll(async () => {
    await resizeWindow(page, computer);
  });

  test('the message is in view', async ({ browserName }, testInfo) => {
    await screenshotCloseUp(page.getByRole('dialog', { name: 'Draft with AI' }), {
      name: 'failed-small-phone',
      browserName,
      testInfo,
    });
    await expect(
      page.getByRole('dialog', { name: 'Draft with AI' }).getByRole('paragraph').filter({ hasText: failedMessage }),
    ).toBeInViewport({ ratio: 1 });
  });

  test('Retry is in view', async () => {
    await expect(
      page.getByRole('dialog', { name: 'Draft with AI' }).getByRole('button', { name: 'Retry' }),
    ).toBeInViewport({ ratio: 1 });
  });

  test('Draft is where it was', async () => {
    expect(
      await topOf(
        page.getByRole('dialog', { name: 'Draft with AI' }).getByRole('button', { name: 'Draft', exact: true }),
      ),
    ).toBe(draftTop);
  });

  test('Retry keeps the skipped line', async () => {
    gif = await startGif(page.getByRole('dialog', { name: 'Draft with AI' }), { name: 'retry-keeps-skips' });
    await gif.press(page.getByRole('dialog', { name: 'Draft with AI' }).getByRole('button', { name: 'Retry' }));
    await expect(
      page.getByRole('dialog', { name: 'Draft with AI' }).locator('summary', { hasText: '1 skipped' }),
    ).toBeVisible();
  });

  test('opening the skipped line shows why', async () => {
    await gif.press(page.getByRole('dialog', { name: 'Draft with AI' }).locator('summary', { hasText: '1 skipped' }));
    await expect(
      page
        .getByRole('dialog', { name: 'Draft with AI' })
        .getByRole('listitem')
        .filter({ hasText: 'already has a Shift' }),
    ).toBeVisible();
    await gif.stop();
  });
});

test.describe.serial('when the Shift Needs cannot be checked', () => {
  test.beforeAll(async () => {
    await page.route(SHORTFALLS, (route) =>
      route.fulfill({ status: 500, json: { code: apiErrorCode.internal_error } }),
    );
    await openPanelOn(2);
    await draftWith('Three days.');
  });

  test.afterAll(async () => {
    await page.unroute(SHORTFALLS);
  });

  test('the panel offers to check them again', async ({ browserName }, testInfo) => {
    await expect(
      page.getByRole('region', { name: 'Draft with AI' }).getByRole('button', { name: 'Check Shift Needs again' }),
    ).toBeVisible();
    await screenshotCloseUp(page.getByRole('region', { name: 'Draft with AI' }), {
      name: 'check-again',
      browserName,
      testInfo,
    });
  });

  test('checking again lists what is short', async () => {
    await page.unroute(SHORTFALLS);
    await page
      .getByRole('region', { name: 'Draft with AI' })
      .getByRole('button', { name: 'Check Shift Needs again' })
      .click();
    await expect(
      page
        .getByRole('region', { name: 'Draft with AI' })
        .getByRole('list', { name: 'Shift Needs still short' })
        .locator('summary'),
    ).toHaveText([/: 1 short$/]);
  });

  test('it announces the Shifts added', async () => {
    await expect(page.getByRole('region', { name: 'Draft with AI' }).locator('[aria-live="polite"]')).toContainText(
      'Finished: 3 Shifts added',
    );
  });

  test('it announces the Shift Need not met', async () => {
    await expect(page.getByRole('region', { name: 'Draft with AI' }).locator('[aria-live="polite"]')).toContainText(
      '1 Shift Need not met',
    );
  });

  test('the cursor goes to the instructions box as the button goes', async () => {
    await expect(
      page.getByRole('region', { name: 'Draft with AI' }).getByLabel('Instructions for this Week (optional)'),
    ).toBeFocused();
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
    await expect(page.getByRole('region', { name: 'Draft with AI' }).getByText(cantReach)).toBeVisible();
    await screenshotCloseUp(page.getByRole('region', { name: 'Draft with AI' }), {
      name: 'cant-reach',
      browserName,
      testInfo,
    });
  });
});

test.describe.serial('when the Owner removes the drafted Shifts before Retry', () => {
  test.beforeAll(async () => {
    await openPanelOn(4);
    await draftWith(`${STUB_SKIP_THEN_FAIL_ONCE} ${crypto.randomUUID()}`);
    await expect(
      page.getByRole('region', { name: 'Draft with AI' }).locator('summary', { hasText: '1 skipped' }),
    ).toBeVisible();
    await expect(
      page.getByRole('region', { name: 'Draft with AI' }).getByRole('button', { name: 'Retry' }),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Clear Shifts drafted by AI' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Remove Shift' }).click();
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
  });

  test('the skipped line goes with them', async () => {
    await expect(
      page.getByRole('region', { name: 'Draft with AI' }).locator('summary', { hasText: '1 skipped' }),
    ).toHaveCount(0);
  });

  test('Retry adds both Shifts again', async () => {
    await page.getByRole('region', { name: 'Draft with AI' }).getByRole('button', { name: 'Retry' }).click();
    await expect(page.getByRole('region', { name: 'Draft with AI' }).locator('[aria-live="polite"]')).toContainText(
      'Finished: 2 Shifts added',
    );
  });

  test('it counts the Shift Need not met', async () => {
    await expect(page.getByRole('region', { name: 'Draft with AI' }).locator('[aria-live="polite"]')).toContainText(
      '1 Shift Need not met',
    );
  });

  test('it announces no skip', async () => {
    await expect(page.getByRole('region', { name: 'Draft with AI' }).locator('[aria-live="polite"]')).not.toContainText(
      'skipped',
    );
  });
});

async function openPanelOn(weeksOn: number) {
  await page.goto(`/venues/${venueId}/rota/${addDays(firstWeek, weeksOn * 7)}`);
  await page.getByRole('button', { name: 'Draft with AI' }).click();
  await expect(page.getByRole('region', { name: 'Draft with AI' })).toBeVisible();
}

async function draftWith(instructions: string) {
  await page.getByLabel('Instructions for this Week (optional)').fill(instructions);
  await page.getByRole('button', { name: 'Draft', exact: true }).click();
}

async function topOf(locator: Locator) {
  const box = await locator.boundingBox();
  return box?.y;
}
