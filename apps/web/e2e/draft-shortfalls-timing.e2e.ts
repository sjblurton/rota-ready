import { expect, test, type Page, type Response, type Route } from '@playwright/test';
import { addDays, formatLocalDate, plan } from '@rota-ready/shared';
import pg from 'pg';
import { releaseHeldStub, STUB_HOLD_AFTER_ONE_SHIFT, STUB_HOLD_UNTIL_RELEASED } from './anthropic-stub';
import { openJourneyPage, pickTime, screenshotCloseUp, screenshotStep } from './journey-page';
import { required } from './required';
import {
  addRole,
  addShiftNeed,
  addStaffMember,
  createVenue,
  goToWeek,
  logIn,
  putVenueOnPlan,
  signUpOwner,
  thisWeekShownTo,
  type Owner,
} from './seed';

const SHORTFALLS = '**/shift-need-shortfalls';
const LONG_ENOUGH_TO_SHOW_MS = 1000;

let page: Page;
let owner: Owner;
let venueId: string;
let samId: string;
let firstWeek: string;

test.beforeAll(async ({ browser, baseURL }) => {
  owner = await signUpOwner(baseURL);
  const venueName = 'The Slow Arms';
  venueId = (await createVenue(owner, { name: venueName, timeZone: 'Europe/London' })).id;
  await putVenueOnPlan(venueId, plan.preview);
  const floor = await addRole(owner, { venueId, name: 'Floor' });
  samId = (await addStaffMember(owner, venueId, { name: 'Sam Jones', roleId: floor.id })).id;
  const tuesday = { roleId: floor.id, weekday: 2, startTime: '09:00', endTime: '17:00', headcount: 1 } as const;
  await addShiftNeed(owner, venueId, tuesday);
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

test.describe.serial('when the Shift Needs are slow to arrive after Stop', () => {
  let held: HeldRoute;
  let retryTop: number;

  test.beforeAll(async () => {
    held = await holdShortfalls();
    await openPanelOn(firstWeek);
    await page.getByLabel('Instructions for this Week (optional)').fill(STUB_HOLD_AFTER_ONE_SHIFT);
    await page
      .getByRole('region', { name: 'Draft with AI' })
      .getByRole('button', { name: 'Draft', exact: true })
      .click();
    await expect(page.getByRole('region', { name: 'Draft with AI' }).getByText('1 Shift added')).toBeVisible();
  });

  test.afterAll(async () => {
    await page.unroute(SHORTFALLS);
  });

  test('Stop offers Retry at once', async ({ browserName }, testInfo) => {
    await page.getByRole('region', { name: 'Draft with AI' }).getByRole('button', { name: 'Stop' }).click();
    await expect(
      page.getByRole('region', { name: 'Draft with AI' }).getByRole('button', { name: 'Retry' }),
    ).toBeVisible();
    await screenshotCloseUp(page.getByRole('region', { name: 'Draft with AI' }), {
      name: 'loading',
      browserName,
      testInfo,
    });
  });

  test('says the Shift Needs are being checked, where the count will be', async () => {
    await expect(
      page
        .getByRole('region', { name: 'Draft with AI' })
        .getByText('Stopped: 1 Shift added, checking your Shift Needs'),
    ).toBeVisible();
  });

  test('announces nothing new before the list arrives', async () => {
    await expect(page.getByRole('region', { name: 'Draft with AI' }).locator('[aria-live="polite"]')).toHaveText(
      'Reading your Rota…',
    );
    retryTop = await retryTopInPanel();
  });

  test('the arriving list is announced once, as a count', async ({ browserName }, testInfo) => {
    await held.release();
    await expect(page.getByRole('region', { name: 'Draft with AI' }).locator('[aria-live="polite"]')).toHaveText(
      'Stopped: 1 Shift added, 2 Shift Needs not met',
    );
    await screenshotCloseUp(page.getByRole('region', { name: 'Draft with AI' }), {
      name: 'loaded',
      browserName,
      testInfo,
    });
  });

  test('leaves Retry where it was', async () => {
    expect(await retryTopInPanel()).toBe(retryTop);
  });
});

test.describe.serial('when the Owner fills a listed Shift Need by hand', () => {
  const weeksOn = 14;
  let tuesday: string;
  let friday: string;

  test.beforeAll(async () => {
    const week = addDays(firstWeek, weeksOn);
    tuesday = formatLocalDate(addDays(week, 1));
    friday = formatLocalDate(addDays(week, 4));
    await openPanelOn(week);
    await page.getByLabel('Instructions for this Week (optional)').fill(STUB_HOLD_AFTER_ONE_SHIFT);
    await page
      .getByRole('region', { name: 'Draft with AI' })
      .getByRole('button', { name: 'Draft', exact: true })
      .click();
    await expect(page.getByRole('region', { name: 'Draft with AI' }).getByText('1 Shift added')).toBeVisible();
    await page.getByRole('region', { name: 'Draft with AI' }).getByRole('button', { name: 'Stop' }).click();
    await expect(
      page
        .getByRole('region', { name: 'Draft with AI' })
        .getByRole('list', { name: 'Shift Needs still short' })
        .locator('summary'),
    ).toHaveCount(2);
  });

  test('Add Shift on a listed day opens the dialog', async () => {
    await page.getByRole('button', { name: `Add Shift for Sam Jones, ${friday}` }).click();
    await expect(page.getByRole('dialog', { name: 'Add a Shift' })).toBeVisible();
  });

  test('adding its Shift closes the dialog', async () => {
    const dialog = page.getByRole('dialog', { name: 'Add a Shift' });
    await pickTime(dialog, 'Start', '18:00');
    await pickTime(dialog, 'End', '23:00');
    await dialog.getByRole('button', { name: 'Add Shift' }).click();
    await expect(dialog).toBeHidden();
  });

  test('takes its Shift Need from the list', async () => {
    await expect(
      page
        .getByRole('region', { name: 'Draft with AI' })
        .getByRole('list', { name: 'Shift Needs still short' })
        .locator('summary'),
    ).toHaveText([`Floor, ${tuesday}, 09:00–17:00: 1 short`]);
  });

  test('it goes from the count', async () => {
    await expect(
      page.getByRole('region', { name: 'Draft with AI' }).getByText('Stopped: 1 Shift added, 1 Shift Need not met'),
    ).toBeVisible();
  });

  test('the outcome is not announced again', async () => {
    await expect(page.getByRole('region', { name: 'Draft with AI' }).locator('[aria-live="polite"]')).toHaveText(
      'Stopped: 1 Shift added, 2 Shift Needs not met',
    );
  });
});

test.describe.serial('when the Owner changes Week before the Shift Needs arrive', () => {
  const weeksOn = 7;
  let held: HeldRoute;

  test.beforeAll(async () => {
    held = await holdShortfalls();
    await openPanelOn(addDays(firstWeek, weeksOn));
    const asked = page.waitForRequest(SHORTFALLS);
    await page
      .getByRole('region', { name: 'Draft with AI' })
      .getByRole('button', { name: 'Draft', exact: true })
      .click();
    await asked;
    await goToWeek(page, { link: 'Next Week', weekStart: addDays(firstWeek, weeksOn + 7) });
  });

  test.afterAll(async () => {
    await page.unroute(SHORTFALLS);
  });

  test('says nothing about the old Week when they do', async () => {
    const answered = page.waitForResponse(SHORTFALLS);
    await held.release();
    await answered;
    await new Promise((resolve) => setTimeout(resolve, LONG_ENOUGH_TO_SHOW_MS));
    await expect(page.locator('[data-sonner-toast]')).toHaveCount(0, { timeout: 1 });
  });
});

test.describe.serial('when the Owner stops while the server is saving a Shift', () => {
  const weeksOn = 35;
  let lock: Awaited<ReturnType<typeof holdStaffMember>>;

  test.beforeAll(async () => {
    const release = crypto.randomUUID();
    await openPanelOn(addDays(firstWeek, weeksOn));
    await page.getByLabel('Instructions for this Week (optional)').fill(`${STUB_HOLD_UNTIL_RELEASED} ${release}`);
    await page
      .getByRole('region', { name: 'Draft with AI' })
      .getByRole('button', { name: 'Draft', exact: true })
      .click();
    await expect(page.getByRole('region', { name: 'Draft with AI' }).getByText('1 Shift added')).toBeVisible();
    lock = await holdStaffMember(samId);
    await releaseHeldStub(release);
    await lock.waitUntilWaitedOn();
  });

  test('Stop lists only what is still short once that Shift is saved', async () => {
    await page.getByRole('region', { name: 'Draft with AI' }).getByRole('button', { name: 'Stop' }).click();
    await new Promise((resolve) => setTimeout(resolve, LONG_ENOUGH_TO_SHOW_MS));
    await lock.release();
    const friday = formatLocalDate(addDays(firstWeek, weeksOn + 4));
    await expect(
      page
        .getByRole('region', { name: 'Draft with AI' })
        .getByRole('list', { name: 'Shift Needs still short' })
        .locator('summary'),
    ).toHaveText([`Floor, ${friday}, 18:00–23:00: 1 short`]);
  });

  test('shows that Shift on the Rota', async () => {
    const day = formatLocalDate(addDays(firstWeek, weeksOn + 1));
    await expect(page.getByRole('button', { name: `Edit Sam Jones's Shift on ${day}, 09:00–17:00` })).toBeVisible();
  });
});

test.describe.serial('when the Owner clears the drafted Shifts', () => {
  const weeksOn = 42;

  test.beforeAll(async () => {
    const release = crypto.randomUUID();
    await openPanelOn(addDays(firstWeek, weeksOn));
    await page.getByLabel('Instructions for this Week (optional)').fill(`${STUB_HOLD_UNTIL_RELEASED} ${release}`);
    await page
      .getByRole('region', { name: 'Draft with AI' })
      .getByRole('button', { name: 'Draft', exact: true })
      .click();
    await expect(page.getByRole('region', { name: 'Draft with AI' }).getByText('1 Shift added')).toBeVisible();
    const lock = await holdStaffMember(samId);
    await releaseHeldStub(release);
    await lock.waitUntilWaitedOn();
    await page.getByRole('region', { name: 'Draft with AI' }).getByRole('button', { name: 'Stop' }).click();
    await lock.release();
    await expect(
      page
        .getByRole('region', { name: 'Draft with AI' })
        .getByRole('list', { name: 'Shift Needs still short' })
        .locator('summary'),
    ).toHaveCount(1);
  });

  test('Clear asks first', async () => {
    await page
      .getByRole('region', { name: 'Draft with AI' })
      .getByRole('button', { name: 'Clear Shifts drafted by AI' })
      .click();
    await expect(page.getByRole('alertdialog')).toBeVisible();
  });

  test('Remove Shifts lists their Shift Need again', async () => {
    await page.getByRole('alertdialog').getByRole('button', { name: 'Remove Shifts' }).click();
    await expect(
      page
        .getByRole('region', { name: 'Draft with AI' })
        .getByRole('list', { name: 'Shift Needs still short' })
        .locator('summary'),
    ).toHaveCount(2);
  });
});

test.describe.serial('when the Shift Needs keep failing to arrive after Stop', () => {
  const weeksOn = 49;
  const heldAfterTheFirst: Route[] = [];
  let rotaFetched: Promise<Response>;

  test.beforeAll(async () => {
    let asked = 0;
    await page.route(SHORTFALLS, async (route) => {
      asked += 1;
      if (asked === 1) {
        await route.abort();
        return;
      }
      heldAfterTheFirst.push(route);
    });
    const week = addDays(firstWeek, weeksOn);
    await openPanelOn(week);
    await page.getByLabel('Instructions for this Week (optional)').fill(STUB_HOLD_AFTER_ONE_SHIFT);
    await page
      .getByRole('region', { name: 'Draft with AI' })
      .getByRole('button', { name: 'Draft', exact: true })
      .click();
    await expect(page.getByRole('region', { name: 'Draft with AI' }).getByText('1 Shift added')).toBeVisible();
    rotaFetched = page.waitForResponse((response) => response.url().endsWith(`/rotas/${week}`));
  });

  test.afterAll(async () => {
    await page.unroute(SHORTFALLS);
  });

  test('Stop fetches the Rota after the first failure', async () => {
    await page.getByRole('region', { name: 'Draft with AI' }).getByRole('button', { name: 'Stop' }).click();
    expect((await rotaFetched).ok()).toBe(true);
  });

  test('goes on saying they could not be checked while asking again', async () => {
    await expect.poll(() => heldAfterTheFirst.length).toBe(1);
    await expect(
      page
        .getByRole('region', { name: 'Draft with AI' })
        .locator('p')
        .getByText("Stopped: 1 Shift added, your Shift Needs couldn't be checked"),
    ).toBeVisible();
  });
});

test.describe.serial('when the Shift Needs fail to arrive once after Stop', () => {
  const weeksOn = 56;

  test.beforeAll(async () => {
    let asked = 0;
    await page.route(SHORTFALLS, async (route) => {
      asked += 1;
      await (asked === 1 ? route.abort() : route.continue());
    });
    await openPanelOn(addDays(firstWeek, weeksOn));
    await page.getByLabel('Instructions for this Week (optional)').fill(STUB_HOLD_AFTER_ONE_SHIFT);
    await page
      .getByRole('region', { name: 'Draft with AI' })
      .getByRole('button', { name: 'Draft', exact: true })
      .click();
    await expect(page.getByRole('region', { name: 'Draft with AI' }).getByText('1 Shift added')).toBeVisible();
  });

  test.afterAll(async () => {
    await page.unroute(SHORTFALLS);
  });

  test('Stop announces the count the second answer gives', async () => {
    await page.getByRole('region', { name: 'Draft with AI' }).getByRole('button', { name: 'Stop' }).click();
    await expect(page.getByRole('region', { name: 'Draft with AI' }).locator('[aria-live="polite"]')).toHaveText(
      'Stopped: 1 Shift added, 2 Shift Needs not met',
    );
  });
});

test.describe.serial('when the Owner presses Retry before the Shift Needs arrive', () => {
  const weeksOn = 63;
  let isFailing = false;

  test.beforeAll(async () => {
    let asked = 0;
    await page.route(SHORTFALLS, async (route) => {
      asked += 1;
      if (asked > 1) {
        await (isFailing ? route.abort() : route.fulfill({ json: [] }));
      }
    });
    await openPanelOn(addDays(firstWeek, weeksOn));
    await page.getByLabel('Instructions for this Week (optional)').fill(STUB_HOLD_AFTER_ONE_SHIFT);
    await page
      .getByRole('region', { name: 'Draft with AI' })
      .getByRole('button', { name: 'Draft', exact: true })
      .click();
    await expect(page.getByRole('region', { name: 'Draft with AI' }).getByText('1 Shift added')).toBeVisible();
    await page.getByRole('region', { name: 'Draft with AI' }).getByRole('button', { name: 'Stop' }).click();
    await expect.poll(() => asked).toBe(1);
    await page.getByRole('region', { name: 'Draft with AI' }).getByRole('button', { name: 'Retry' }).click();
    await expect(
      page.getByRole('region', { name: 'Draft with AI' }).locator('summary', { hasText: '1 skipped' }),
    ).toBeVisible();
    isFailing = true;
  });

  test.afterAll(async () => {
    await page.unroute(SHORTFALLS);
  });

  test('the new draft shows no list from the one before', async () => {
    await page.getByRole('region', { name: 'Draft with AI' }).getByRole('button', { name: 'Stop' }).click();
    await expect(
      page
        .getByRole('region', { name: 'Draft with AI' })
        .locator('p')
        .getByText("Stopped: 0 Shifts added, your Shift Needs couldn't be checked"),
    ).toBeVisible();
  });
});

async function retryTopInPanel() {
  const retry = await page
    .getByRole('region', { name: 'Draft with AI' })
    .getByRole('button', { name: 'Retry' })
    .boundingBox();
  const top = await page.getByRole('region', { name: 'Draft with AI' }).boundingBox();
  return (retry?.y ?? 0) - (top?.y ?? 0);
}

async function openPanelOn(week: string) {
  await page.goto(`/venues/${venueId}/rota/${week}`);
  await page.getByRole('button', { name: 'Draft with AI' }).click();
}

type HeldRoute = { release: () => Promise<void> };

async function holdShortfalls(): Promise<HeldRoute> {
  const held: Route[] = [];
  await page.route(SHORTFALLS, (route) => {
    held.push(route);
  });
  return {
    async release() {
      await expect.poll(() => held.length).toBeGreaterThan(0);
      await Promise.all(held.splice(0).map((route) => route.continue()));
    },
  };
}

async function holdStaffMember(staffMemberId: string) {
  const db = new pg.Client({ connectionString: required(process.env.DATABASE_URL, 'The journey has no DATABASE_URL') });
  await db.connect();
  await db.query('BEGIN');
  await db.query('SELECT 1 FROM staff_members WHERE id = $1 FOR UPDATE', [staffMemberId]);
  return {
    async waitUntilWaitedOn() {
      const blocked = 'SELECT 1 FROM pg_locks WHERE NOT granted AND pg_backend_pid() = ANY(pg_blocking_pids(pid))';
      await expect.poll(async () => (await db.query(blocked)).rowCount).toBeGreaterThan(0);
    },
    async release() {
      await db.query('COMMIT');
      await db.end();
    },
  };
}
