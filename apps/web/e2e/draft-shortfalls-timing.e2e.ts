import { expect, test, type Page, type Route } from '@playwright/test';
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
    await instructionsBox().fill(STUB_HOLD_AFTER_ONE_SHIFT);
    await panel().getByRole('button', { name: 'Draft', exact: true }).click();
    await expect(panel().getByText('1 Shift added')).toBeVisible();
  });

  test.afterAll(async () => {
    await page.unroute(SHORTFALLS);
  });

  test('Stop offers Retry at once', async ({ browserName }, testInfo) => {
    await panel().getByRole('button', { name: 'Stop' }).click();
    await expect(panel().getByRole('button', { name: 'Retry' })).toBeVisible();
    await screenshotCloseUp(panel(), { name: 'loading', browserName, testInfo });
  });

  test('says the Shift Needs are being checked, where the count will be', async () => {
    await expect(panel().getByText('Stopped: 1 Shift added, checking your Shift Needs')).toBeVisible();
  });

  test('announces nothing new before the list arrives', async () => {
    await expect(spokenBy()).toHaveText('Reading your Rota…');
    retryTop = await retryTopInPanel();
  });

  test('the arriving list is announced once, as a count', async ({ browserName }, testInfo) => {
    await held.release();
    await expect(spokenBy()).toHaveText('Stopped: 1 Shift added, 2 Shift Needs not met');
    await screenshotCloseUp(panel(), { name: 'loaded', browserName, testInfo });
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
    await instructionsBox().fill(STUB_HOLD_AFTER_ONE_SHIFT);
    await panel().getByRole('button', { name: 'Draft', exact: true }).click();
    await expect(panel().getByText('1 Shift added')).toBeVisible();
    await panel().getByRole('button', { name: 'Stop' }).click();
    await expect(shortfalls()).toHaveCount(2);
    await page.getByRole('button', { name: `Add Shift for Sam Jones, ${friday}` }).click();
    const dialog = page.getByRole('dialog', { name: 'Add a Shift' });
    await pickTime(dialog, 'Start', '18:00');
    await pickTime(dialog, 'End', '23:00');
    await dialog.getByRole('button', { name: 'Add Shift' }).click();
    await expect(dialog).toBeHidden();
  });

  test('it goes from the list', async () => {
    await expect(shortfalls()).toHaveText([`Floor, ${tuesday}, 09:00–17:00: 1 short`]);
  });

  test('it goes from the count', async () => {
    await expect(panel().getByText('Stopped: 1 Shift added, 1 Shift Need not met')).toBeVisible();
  });

  test('the outcome is not announced again', async () => {
    await expect(spokenBy()).toHaveText('Stopped: 1 Shift added, 2 Shift Needs not met');
  });
});

test.describe.serial('when the Owner changes Week before the Shift Needs arrive', () => {
  const weeksOn = 7;
  let held: HeldRoute;

  test.beforeAll(async () => {
    held = await holdShortfalls();
    await openPanelOn(addDays(firstWeek, weeksOn));
    const asked = page.waitForRequest(SHORTFALLS);
    await panel().getByRole('button', { name: 'Draft', exact: true }).click();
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
    await instructionsBox().fill(`${STUB_HOLD_UNTIL_RELEASED} ${release}`);
    await panel().getByRole('button', { name: 'Draft', exact: true }).click();
    await expect(panel().getByText('1 Shift added')).toBeVisible();
    lock = await holdStaffMember(samId);
    await releaseHeldStub(release);
    await lock.waitUntilWaitedOn();
  });

  test('Stop lists only what is still short once that Shift is saved', async () => {
    await panel().getByRole('button', { name: 'Stop' }).click();
    await new Promise((resolve) => setTimeout(resolve, LONG_ENOUGH_TO_SHOW_MS));
    await lock.release();
    const friday = formatLocalDate(addDays(firstWeek, weeksOn + 4));
    await expect(shortfalls()).toHaveText([`Floor, ${friday}, 18:00–23:00: 1 short`]);
  });

  test('shows that Shift on the Rota', async () => {
    const day = formatLocalDate(addDays(firstWeek, weeksOn + 1));
    await expect(page.getByRole('button', { name: `Edit Sam Jones's Shift on ${day}, 09:00–17:00` })).toBeVisible();
  });

  test('clearing the drafted Shifts lists their Shift Need again', async () => {
    await panel().getByRole('button', { name: 'Clear Shifts drafted by AI' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Remove Shifts' }).click();
    await expect(shortfalls()).toHaveCount(2);
  });
});

function panel() {
  return page.getByRole('region', { name: 'Draft with AI' });
}

async function retryTopInPanel() {
  const retry = await panel().getByRole('button', { name: 'Retry' }).boundingBox();
  const top = await panel().boundingBox();
  return (retry?.y ?? 0) - (top?.y ?? 0);
}

function spokenBy() {
  return panel().locator('[aria-live="polite"]');
}

function instructionsBox() {
  return panel().getByLabel('Instructions for this Week (optional)');
}

function shortfalls() {
  return panel().getByRole('list', { name: 'Shift Needs still short' }).getByRole('listitem');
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
