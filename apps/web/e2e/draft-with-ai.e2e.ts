import { expect, test, type Page } from '@playwright/test';
import { addDays, formatLocalDate } from '@rota-ready/shared';
import { STUB_DRAFT_SHIFT, STUB_FAIL_ONCE_AFTER_ONE_SHIFT } from './anthropic-stub';
import { openJourneyPage, screenshotCloseUp, screenshotStep } from './journey-page';
import { addRole, addStaffMember, createVenue, logIn, putVenueOnPlan, signUpOwner, thisWeekShownTo, type Owner } from './seed';

const venueName = 'The Draft Horse';
const stubTimes = `${STUB_DRAFT_SHIFT.startTime}–${STUB_DRAFT_SHIFT.endTime}`;

test.describe.serial('Draft with AI', () => {
  let page: Page;
  let owner: Owner;
  let venueId: string;
  let thisWeek: string;
  let plannedWeek: string;

  function panel() {
    return page.getByRole('region', { name: 'Draft with AI' });
  }

  function spokenBy() {
    return panel().locator('[aria-live="polite"]');
  }

  function samsShift(day: string, times = stubTimes) {
    return page.getByRole('button', { name: `Edit Sam Jones's Shift on ${formatLocalDate(day)}, ${times}` });
  }

  function aiBadges() {
    return page.getByRole('table').getByText('Drafted by AI. Revise replaces it unless you edit it.');
  }

  function instructionsBox() {
    return panel().getByLabel('Instructions for this Week (optional)');
  }

  function savedInstructions() {
    return panel().getByRole('region', { name: 'Instructions for this Week' }).getByRole('listitem');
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
    const floor = await addRole(owner, venue.id, 'Floor');
    await addStaffMember(owner, venue.id, { name: 'Sam Jones', roleId: floor.id, email: 'sam@example.com' });
    await page.goto(`/venues/${venue.id}/rota/${plannedWeek}`);
    await expect(page.getByRole('button', { name: 'Copy Last Week' })).toBeVisible();
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, browserName, testInfo);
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

  test('adds Shifts to the grid one by one as they are saved, announcing the start and the outcome', async ({ browserName }, testInfo) => {
    await openPanel();
    await panel().getByLabel('Instructions for this Week (optional)').fill('Sam can do the first three days.');
    await panel().getByRole('button', { name: 'Draft', exact: true }).click();
    await expect(spokenBy()).toHaveText('Reading your Rota…');
    await expect(samsShift(plannedWeek)).toBeVisible();
    await expect(panel().getByText('1 Shift added')).toBeVisible();
    await expect(samsShift(addDays(plannedWeek, 2))).toHaveCount(0);
    await screenshotCloseUp(panel(), 'drafting', browserName, testInfo);
    await expect(spokenBy()).toHaveText('Finished: 3 Shifts added');
    await expect(samsShift(addDays(plannedWeek, 1))).toBeVisible();
    await expect(samsShift(addDays(plannedWeek, 2))).toBeVisible();
    await expect(panel().getByRole('button', { name: 'Stop' })).toHaveCount(0);
    await screenshotCloseUp(panel(), 'finished', browserName, testInfo);
  });

  test('keeps the drafted Shifts after a reload, each marked as drafted by AI', async () => {
    await page.reload();
    await expect(samsShift(addDays(plannedWeek, 2))).toBeVisible();
    await expect(aiBadges()).toHaveCount(3);
  });

  test("makes a Shift the Owner's once they edit it", async () => {
    await samsShift(plannedWeek).click();
    const dialog = page.getByRole('dialog', { name: 'Edit Shift' });
    await dialog.getByLabel('End').selectOption('16:00');
    await dialog.getByRole('button', { name: 'Save changes' }).click();
    await expect(dialog).toHaveCount(0);
    await expect(samsShift(plannedWeek, `${STUB_DRAFT_SHIFT.startTime}–16:00`)).toBeVisible();
    await expect(aiBadges()).toHaveCount(2);
  });

  test("Revises the draft, replacing only the AI's Shifts and keeping every instruction", async ({ browserName }, testInfo) => {
    await openPanel();
    await expect(panel().getByText('Revise replaces 2 AI Shifts and keeps your 1')).toBeVisible();
    await expect(savedInstructions()).toHaveText(['Sam can do the first three days.']);
    await panel().getByLabel('Instructions for this Week (optional)').fill('Give Sam a short Monday.');
    await panel().getByRole('button', { name: 'Revise', exact: true }).click();
    await expect(spokenBy()).toHaveText('Finished: 2 Shifts added');
    await expect(samsShift(plannedWeek, `${STUB_DRAFT_SHIFT.startTime}–16:00`)).toBeVisible();
    await expect(samsShift(addDays(plannedWeek, 1))).toBeVisible();
    await expect(samsShift(addDays(plannedWeek, 2))).toBeVisible();
    await expect(aiBadges()).toHaveCount(2);
    await expect(savedInstructions()).toHaveText(['Sam can do the first three days.', 'Give Sam a short Monday.']);
    await expect(instructionsBox()).toHaveValue('');
    await screenshotCloseUp(panel(), 'revised', browserName, testInfo);
  });

  test('empties the box and keeps the next instruction typed in turn, without reopening', async () => {
    await instructionsBox().fill('Keep Sam off Sunday.');
    await panel().getByRole('button', { name: 'Revise', exact: true }).click();
    await expect(instructionsBox()).toHaveValue('');
    await expect(spokenBy()).toHaveText('Finished: 2 Shifts added');
    await expect(savedInstructions()).toHaveText([
      'Sam can do the first three days.',
      'Give Sam a short Monday.',
      'Keep Sam off Sunday.',
    ]);
  });

  test('removes an instruction with its ✕', async () => {
    await panel().getByRole('button', { name: 'Remove instruction: Sam can do the first three days.' }).click();
    await expect(savedInstructions()).toHaveText(['Give Sam a short Monday.', 'Keep Sam off Sunday.']);
  });

  test('stops a draft partway through, keeping the Shifts added so far, back in the instructions box', async () => {
    const weekAfter = addDays(plannedWeek, 7);
    await page.goto(`/venues/${venueId}/rota/${weekAfter}`);
    await openPanel();
    await panel().getByRole('button', { name: 'Draft', exact: true }).click();
    await expect(samsShift(weekAfter)).toBeVisible();
    await panel().getByRole('button', { name: 'Stop' }).click();
    await expect(spokenBy()).toHaveText('Stopped: 1 Shift added');
    await expect(panel().getByLabel('Instructions for this Week (optional)')).toBeFocused();
    await expect(panel().getByRole('button', { name: 'Stop' })).toHaveCount(0);
    await page.reload();
    await expect(samsShift(weekAfter)).toBeVisible();
    await expect(samsShift(addDays(weekAfter, 1))).toHaveCount(0);
  });

  test('shows the error with Retry when a draft fails partway through', async () => {
    await openPanel();
    await panel().getByLabel('Instructions for this Week (optional)').fill(`${STUB_FAIL_ONCE_AFTER_ONE_SHIFT} ${crypto.randomUUID()}`);
    await panel().getByRole('button', { name: 'Revise', exact: true }).click();
    await expect(panel().getByRole('paragraph').filter({ hasText: 'The draft stopped because something went wrong.' })).toBeVisible();
    await expect(panel().getByRole('button', { name: 'Retry' })).toBeVisible();
  });

  test('carries on with Retry, filling around the Shift already there', async () => {
    const weekAfter = addDays(plannedWeek, 7);
    await panel().getByRole('button', { name: 'Retry' }).click();
    await expect(spokenBy()).toHaveText('Finished: 2 Shifts added');
    await expect(samsShift(addDays(weekAfter, 2))).toBeVisible();
  });
});
