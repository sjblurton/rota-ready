import { expect, test, type Page } from '@playwright/test';
import { addDays, formatLocalDate } from '@rota-ready/shared';
import {
  STUB_DRAFT_SHIFT,
  STUB_FAIL_ONCE_AFTER_ONE_SHIFT,
  releaseHeldStub,
  STUB_HOLD_AFTER_ONE_SHIFT,
  STUB_HOLD_UNTIL_RELEASED,
  STUB_PROPOSE_FIRST_SHIFT_TWICE,
} from './anthropic-stub';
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

const venueName = 'The Draft Horse';
const stubTimes = `${STUB_DRAFT_SHIFT.startTime}–${STUB_DRAFT_SHIFT.endTime}`;

type SamsShiftArguments = { day: string; times?: string };

test.describe.serial('Draft with AI', () => {
  let page: Page;
  let owner: Owner;
  let venueId: string;
  let thisWeek: string;
  let plannedWeek: string;
  let floorRoleId: string;

  function panel() {
    return page.getByRole('region', { name: 'Draft with AI' });
  }

  function spokenBy() {
    return panel().locator('[aria-live="polite"]');
  }

  function samsShift({ day, times = stubTimes }: SamsShiftArguments) {
    return page.getByRole('button', { name: `Edit Sam Jones's Shift on ${formatLocalDate(day)}, ${times}` });
  }

  function aiBadges() {
    return page.getByRole('table').getByText('Drafted by AI', { exact: true });
  }

  function instructionsBox() {
    return panel().getByLabel('Instructions for this Week (optional)');
  }

  async function openPanel() {
    await page.getByRole('button', { name: 'Draft with AI' }).click();
    await expect(panel()).toBeVisible();
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone: 'Europe/London' });
    venueId = venue.id;
    page = await openJourneyPage(browser);
    await logIn(page, owner, venueName);
    thisWeek = await thisWeekShownTo(page, venue.id);
    plannedWeek = addDays(thisWeek, 14);
    const floor = await addRole(owner, { venueId: venue.id, name: 'Floor' });
    floorRoleId = floor.id;
    await addStaffMember(owner, venue.id, { name: 'Sam Jones', roleId: floor.id, email: 'sam@example.com' });
    await page.goto(`/venues/${venue.id}/rota/${plannedWeek}`);
    await expect(page.getByRole('button', { name: 'Copy Last Week' })).toBeVisible();
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo });
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test('shows no Draft with AI button while the Venue is on Free', async () => {
    await expect(page.getByRole('button', { name: 'Draft with AI' })).toHaveCount(0);
  });

  test('shows Draft with AI next to Copy Last Week once the Venue is on Preview', async () => {
    await putVenueOnPlan(venueId, 'preview');
    await page.reload();
    await expect(page.getByRole('button', { name: 'Draft with AI' })).toBeVisible();
  });

  test('shows no Draft with AI button on this Week, which has started', async () => {
    await page.goto(`/venues/${venueId}/rota/${thisWeek}`);
    await expect(page.getByRole('button', { name: 'Copy Last Week' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Draft with AI' })).toHaveCount(0);
    await page.goto(`/venues/${venueId}/rota/${plannedWeek}`);
  });

  test('disables Draft and says what to add while the Department has no Shift Needs and no Published Week', async ({
    browserName,
  }, testInfo) => {
    await openPanel();
    await expect(panel().getByRole('button', { name: 'Draft', exact: true })).toBeDisabled();
    await expect(
      panel().getByText('Add Shift Needs in Settings, or Publish a Week first, so the AI knows what cover you need.'),
    ).toBeVisible();
    await screenshotCloseUp(panel(), { name: 'needs-cover', browserName, testInfo });
  });

  test('shows how many drafts are left this month once there are Shift Needs', async () => {
    await addShiftNeed(owner, venueId, {
      roleId: floorRoleId,
      weekday: 1,
      startTime: '09:00',
      endTime: '17:00',
      headcount: 1,
    });
    await page.reload();
    await openPanel();
    await expect(panel().getByText('20 of 20 drafts left this month')).toBeVisible();
    await expect(panel().getByRole('button', { name: 'Draft', exact: true })).toBeEnabled();
    await page.reload();
  });

  test('adds Shifts to the grid one by one as they are saved, announcing the start and the outcome', async ({
    browserName,
  }, testInfo) => {
    await openPanel();
    const release = crypto.randomUUID();
    await instructionsBox().fill(`Sam can do the first three days. ${STUB_HOLD_UNTIL_RELEASED} ${release}`);
    await panel().getByRole('button', { name: 'Draft', exact: true }).click();
    await expect(spokenBy()).toHaveText('Reading your Rota…');
    await expect(samsShift({ day: plannedWeek })).toBeVisible();
    await expect(panel().getByText('1 Shift added')).toBeVisible();
    await expect(samsShift({ day: addDays(plannedWeek, 2) })).toHaveCount(0);
    await screenshotCloseUp(panel(), { name: 'drafting', browserName, testInfo });
    await releaseHeldStub(release);
    await expect(spokenBy()).toHaveText('Finished: 3 Shifts added');
    await expect(
      page
        .getByRole('table')
        .getByRole('row', { name: /Sam Jones/ })
        .getByRole('cell')
        .first(),
    ).toContainText('24h');
    await expect(panel().getByText('19 of 20 drafts left this month')).toBeVisible();
    await expect(samsShift({ day: addDays(plannedWeek, 1) })).toBeVisible();
    await expect(samsShift({ day: addDays(plannedWeek, 2) })).toBeVisible();
    await expect(panel().getByRole('button', { name: 'Stop' })).toHaveCount(0);
    await screenshotCloseUp(panel(), { name: 'finished', browserName, testInfo });
  });

  test('keeps the drafted Shifts after a reload, each marked as drafted by AI', async () => {
    await page.reload();
    await expect(samsShift({ day: addDays(plannedWeek, 2) })).toBeVisible();
    await expect(aiBadges()).toHaveCount(3);
  });

  test("makes a Shift the Owner's once they edit it", async () => {
    await samsShift({ day: plannedWeek }).click();
    const dialog = page.getByRole('dialog', { name: 'Edit Shift' });
    await dialog.getByLabel('End').selectOption('16:00');
    await dialog.getByRole('button', { name: 'Save changes' }).click();
    await expect(dialog).toHaveCount(0);
    await expect(samsShift({ day: plannedWeek, times: `${STUB_DRAFT_SHIFT.startTime}–16:00` })).toBeVisible();
    await expect(aiBadges()).toHaveCount(2);
  });

  test('stops a draft partway through, keeping the Shifts added so far, back in the instructions box', async () => {
    const weekAfter = addDays(plannedWeek, 7);
    await page.goto(`/venues/${venueId}/rota/${weekAfter}`);
    await openPanel();
    await instructionsBox().fill(STUB_HOLD_AFTER_ONE_SHIFT);
    await panel().getByRole('button', { name: 'Draft', exact: true }).click();
    await expect(samsShift({ day: weekAfter })).toBeVisible();
    await expect(
      page
        .getByRole('table')
        .getByRole('row', { name: /Sam Jones/ })
        .getByRole('cell')
        .first(),
    ).toContainText('8h');
    await panel().getByRole('button', { name: 'Stop' }).click();
    await expect(spokenBy()).toHaveText('Stopped: 1 Shift added');
    await expect(panel().getByText('18 of 20 drafts left this month')).toBeVisible();
    await expect(instructionsBox()).toBeFocused();
    await expect(panel().getByRole('button', { name: 'Stop' })).toHaveCount(0);
    await page.reload();
    await expect(samsShift({ day: weekAfter })).toBeVisible();
    await expect(samsShift({ day: addDays(weekAfter, 1) })).toHaveCount(0);
  });

  test('shows the error with Retry when a draft fails partway through', async () => {
    await openPanel();
    await instructionsBox().fill(`${STUB_FAIL_ONCE_AFTER_ONE_SHIFT} ${crypto.randomUUID()}`);
    await panel().getByRole('button', { name: 'Draft', exact: true }).click();
    await expect(
      panel().getByRole('paragraph').filter({ hasText: 'The draft stopped because something went wrong.' }),
    ).toBeVisible();
    await expect(panel().getByRole('button', { name: 'Retry' })).toBeVisible();
  });

  test('carries on with Retry, filling around the Shift already there', async () => {
    const weekAfter = addDays(plannedWeek, 7);
    await panel().getByRole('button', { name: 'Retry' }).click();
    await expect(spokenBy()).toHaveText('Finished: 2 Shifts added, 1 skipped');
    await expect(samsShift({ day: addDays(weekAfter, 2) })).toBeVisible();
    await expect(panel().getByText('17 of 20 drafts left this month')).toBeVisible();
  });

  test('counts a Shift the rules skip and lists why, without putting it on the grid', async ({
    browserName,
  }, testInfo) => {
    const lastWeek = addDays(plannedWeek, 21);
    await page.goto(`/venues/${venueId}/rota/${lastWeek}`);
    await openPanel();
    await instructionsBox().fill(`${STUB_PROPOSE_FIRST_SHIFT_TWICE} ${crypto.randomUUID()}`);
    await panel().getByRole('button', { name: 'Draft', exact: true }).click();
    await expect(spokenBy()).toHaveText('Finished: 3 Shifts added, 1 skipped');
    await panel().getByText('1 skipped', { exact: true }).click();
    await expect(panel().getByRole('listitem').filter({ hasText: 'already has a Shift at that time in' })).toHaveCount(
      1,
    );
    await expect(samsShift({ day: lastWeek })).toHaveCount(1);
    await screenshotCloseUp(panel(), { name: 'skipped', browserName, testInfo });
  });

  test('loads the Week again on return after leaving it mid-draft, even if an answer sent as the Owner left was too old', async () => {
    const farWeek = addDays(plannedWeek, 28);
    const rotaGet = `**/rotas/${farWeek}`;
    let isTooOld = false;
    await page.goto(`/venues/${venueId}/rota/${farWeek}`);
    await page.route(rotaGet, async (route) => {
      if (!isTooOld || route.request().method() !== 'GET') {
        return route.continue();
      }
      const response = await route.fetch();
      const rota = (await response.json()) as { shifts: unknown[]; hours: { workedMinutes: number }[] };
      return route.fulfill({
        response,
        json: { ...rota, shifts: [], hours: rota.hours.map((each) => ({ ...each, workedMinutes: 0 })) },
      });
    });
    await openPanel();
    await instructionsBox().fill(STUB_HOLD_AFTER_ONE_SHIFT);
    await panel().getByRole('button', { name: 'Draft', exact: true }).click();
    await expect(samsShift({ day: farWeek })).toBeVisible();
    isTooOld = true;
    await page.getByRole('link', { name: 'Next Week' }).click();
    const weekAfterFarWeek = addDays(farWeek, 7);
    await expect(
      page.getByRole('heading', { name: `Week of ${formatLocalDate(weekAfterFarWeek, { withYear: true })}` }),
    ).toBeVisible();
    isTooOld = false;
    await page.getByRole('link', { name: 'Previous Week' }).click();
    await expect(
      page.getByRole('heading', { name: `Week of ${formatLocalDate(farWeek, { withYear: true })}` }),
    ).toBeVisible();
    await expect(samsShift({ day: farWeek })).toBeVisible();
    await expect(
      page
        .getByRole('table')
        .getByRole('row', { name: /Sam Jones/ })
        .getByRole('cell')
        .first(),
    ).toContainText('8h');
    await page.unroute(rotaGet);
  });

  test('keeps the grid on screen when the Owner closes the panel mid-draft, while the Rota is asked for again', async () => {
    const lateWeek = addDays(plannedWeek, 35);
    const rotaGet = `**/rotas/${lateWeek}`;
    await page.goto(`/venues/${venueId}/rota/${lateWeek}`);
    await openPanel();
    await instructionsBox().fill(STUB_HOLD_AFTER_ONE_SHIFT);
    await panel().getByRole('button', { name: 'Draft', exact: true }).click();
    await expect(samsShift({ day: lateWeek })).toBeVisible();
    const { promise: gate, resolve: release }: PromiseWithResolvers<void> = Promise.withResolvers();
    await page.route(rotaGet, async (route) => {
      if (route.request().method() === 'GET') {
        await gate;
      }
      await route.continue();
    });
    const asked = page.waitForRequest((request) => request.method() === 'GET' && request.url().endsWith(lateWeek));
    await page.getByRole('button', { name: 'Draft with AI' }).click();
    await asked;
    await expect(panel()).toHaveCount(0);
    await expect(samsShift({ day: lateWeek })).toBeVisible();
    release();
    await expect(samsShift({ day: lateWeek })).toBeVisible();
    await page.unroute(rotaGet);
  });
});
