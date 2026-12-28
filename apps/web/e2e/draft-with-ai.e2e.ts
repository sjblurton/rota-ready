import { expect, test, type Page, type Request } from '@playwright/test';
import { addDays, formatLocalDate } from '@rota-ready/shared';
import {
  STUB_DRAFT_SHIFT,
  STUB_FAIL_ONCE_AFTER_ONE_SHIFT,
  releaseHeldStub,
  STUB_HOLD_AFTER_ONE_SHIFT,
  STUB_HOLD_UNTIL_RELEASED,
  STUB_PROPOSE_FIRST_SHIFT_TWICE,
} from './anthropic-stub';
import { fastForwardOnceApiIsIdle, openJourneyPage, screenshotCloseUp, screenshotStep, pickTime } from './journey-page';
import {
  addDepartment,
  addRole,
  addRoleToDepartment,
  addShift,
  addShiftNeed,
  addStaffMember,
  createVenue,
  logIn,
  publishWeek,
  putVenueOnPlan,
  signUpOwner,
  thisWeekShownTo,
  type Owner,
  weekHeadingName,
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
  let kitchenId: string;
  let chefId: string;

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
    await expect(page.getByRole('heading', { level: 2, name: /^Week of/ })).toBeVisible();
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

  test('shows no Copy Last Week button while no earlier Week has Shifts', async () => {
    await expect(page.getByRole('button', { name: 'Publish' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Copy Last Week' })).toHaveCount(0);
  });

  test('shows the Draft with AI button once the Venue is on Preview', async () => {
    await putVenueOnPlan(venueId, 'preview');
    await page.reload();
    await expect(page.getByRole('button', { name: 'Draft with AI' })).toBeVisible();
  });

  test('shows no Draft with AI button on this Week, which has started', async () => {
    await page.goto(`/venues/${venueId}/rota/${thisWeek}`);
    await expect(page.getByRole('button', { name: 'Publish' })).toBeVisible();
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
    await pickTime(dialog, 'End', '16:00');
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
    await expect(page.getByRole('heading', { name: weekHeadingName(weekAfterFarWeek) })).toBeVisible();
    isTooOld = false;
    await page.getByRole('link', { name: 'Previous Week' }).click();
    await expect(page.getByRole('heading', { name: weekHeadingName(farWeek) })).toBeVisible();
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

  test('keeps drafting when the Owner closes the panel mid-draft, and shows Stop when it is opened again', async () => {
    const lateWeek = addDays(plannedWeek, 35);
    await page.goto(`/venues/${venueId}/rota/${lateWeek}`);
    await openPanel();
    await instructionsBox().fill(STUB_HOLD_AFTER_ONE_SHIFT);
    await panel().getByRole('button', { name: 'Draft', exact: true }).click();
    await expect(samsShift({ day: lateWeek })).toBeVisible();
    await page.getByRole('button', { name: 'Draft with AI' }).click();
    await expect(panel()).toHaveCount(0);
    await expect(samsShift({ day: lateWeek })).toBeVisible();
    await openPanel();
    await expect(panel().getByText('1 Shift added')).toBeVisible();
    await panel().getByRole('button', { name: 'Stop' }).click();
    await expect(spokenBy()).toHaveText('Stopped: 1 Shift added');
  });

  async function kitchenRotaRequestsDuring(weekStart: string, draft: () => Promise<void>) {
    await addShift(
      owner,
      { id: venueId, timeZone: 'Europe/London' },
      {
        staffMemberId: chefId,
        date: weekStart,
        startTime: '12:00',
        endTime: '18:00',
        departmentName: 'Kitchen',
      },
    );
    await publishWeek(owner, { venueId, weekStart, departmentName: 'Kitchen' });
    await page.goto(`/venues/${venueId}/rota/${weekStart}`);
    await openPanel();
    await fastForwardOnceApiIsIdle(page, 0);
    let asked = 0;
    const count = (request: Request) => {
      if (request.url().endsWith(`/departments/${kitchenId}/rotas/${weekStart}`)) {
        asked += 1;
      }
    };
    page.on('request', count);
    await draft();
    await fastForwardOnceApiIsIdle(page, 0);
    page.off('request', count);
    return asked;
  }

  async function draftWith(instructions: string) {
    await instructionsBox().fill(`${instructions} ${crypto.randomUUID()}`);
    await panel().getByRole('button', { name: 'Draft', exact: true }).click();
  }

  test("asks for another Department's Rota once when a draft finishes", async () => {
    const kitchen = await addDepartment(owner, venueId, { name: 'Kitchen', currentDepartmentName: 'Bar' });
    kitchenId = kitchen.id;
    const chef = await addRoleToDepartment(owner, { venueId, name: 'Chef', departmentName: 'Kitchen' });
    chefId = (await addStaffMember(owner, venueId, { name: 'Kim Lee', roleId: chef.id })).id;
    const asked = await kitchenRotaRequestsDuring(addDays(plannedWeek, 42), async () => {
      await draftWith('Three days.');
      await expect(spokenBy()).toHaveText('Finished: 3 Shifts added');
    });
    expect(asked).toBe(1);
  });

  test("asks for another Department's Rota once when a draft is stopped", async () => {
    const asked = await kitchenRotaRequestsDuring(addDays(plannedWeek, 49), async () => {
      await draftWith(STUB_HOLD_AFTER_ONE_SHIFT);
      await expect(panel().getByText('1 Shift added')).toBeVisible();
      await panel().getByRole('button', { name: 'Stop' }).click();
      await expect(spokenBy()).toHaveText('Stopped: 1 Shift added');
    });
    expect(asked).toBe(1);
  });

  test("asks for another Department's Rota once when a draft fails", async () => {
    const asked = await kitchenRotaRequestsDuring(addDays(plannedWeek, 56), async () => {
      await draftWith(STUB_FAIL_ONCE_AFTER_ONE_SHIFT);
      await expect(panel().getByRole('button', { name: 'Retry' })).toBeVisible();
    });
    expect(asked).toBe(1);
  });
});

test.describe('when Stop is clicked on a draft while the next Week loads', () => {
  let page: Page;
  let owner: Owner;
  let releaseWeek: () => void;

  function panel() {
    return page.getByRole('region', { name: 'Draft with AI' });
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone: 'Europe/London' });
    const floor = await addRole(owner, { venueId: venue.id, name: 'Floor' });
    await addStaffMember(owner, venue.id, { name: 'Sam Jones', roleId: floor.id });
    await putVenueOnPlan(venue.id, 'preview');
    await addShiftNeed(owner, venue.id, {
      roleId: floor.id,
      weekday: 1,
      startTime: '09:00',
      endTime: '17:00',
      headcount: 1,
    });
    page = await openJourneyPage(browser);
    await logIn(page, owner, venueName);
    const draftingWeek = addDays(await thisWeekShownTo(page, venue.id), 14);
    const followingWeek = addDays(draftingWeek, 7);
    await page.goto(`/venues/${venue.id}/rota/${draftingWeek}`);
    await page.getByRole('button', { name: 'Draft with AI' }).click();
    await panel().getByLabel('Instructions for this Week (optional)').fill(STUB_HOLD_AFTER_ONE_SHIFT);
    await panel().getByRole('button', { name: 'Draft', exact: true }).click();
    await panel().getByText('1 Shift added').waitFor();
    const { promise: weekHeld, resolve }: PromiseWithResolvers<void> = Promise.withResolvers();
    releaseWeek = resolve;
    await page.route(new RegExp(`/api/.*/${followingWeek}`), async (route) => {
      await weekHeld;
      await route.continue();
    });
    await page.getByRole('link', { name: 'Next Week' }).click();
    await panel().getByRole('button', { name: 'Stop' }).click();
  });

  test.afterAll(async () => {
    releaseWeek();
    await page.close();
    await owner.api.dispose();
  });

  test('stops the draft', async () => {
    await expect(panel().locator('[aria-live="polite"]')).toHaveText('Stopped: 1 Shift added', { timeout: 500 });
  });
});
