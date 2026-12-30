import { expect, test, type Page } from '@playwright/test';
import { addDays } from '@rota-ready/shared';
import { STUB_MARKUP_REPLY, STUB_REPLY, STUB_REPLY_WITH_MARKUP } from './anthropic-stub';
import { openJourneyPage, screenshotCloseUp, screenshotStep } from './journey-page';
import { resizeWindow } from './resize-window';
import {
  addRole,
  addShiftNeed,
  addStaffMember,
  addUnavailableDate,
  createVenue,
  logIn,
  putVenueOnPlan,
  signUpOwner,
  thisWeekShownTo,
  type Owner,
} from './seed';

let page: Page;
let owner: Owner;
let venueId: string;
let samId: string;
let plannedWeek: string;

test.beforeAll(async ({ browser, baseURL }) => {
  owner = await signUpOwner(baseURL);
  const venueName = 'The Reply Arms';
  venueId = (await createVenue(owner, { name: venueName, timeZone: 'Europe/London' })).id;
  await putVenueOnPlan(venueId, 'preview');
  const floor = await addRole(owner, { venueId, name: 'Floor' });
  samId = (await addStaffMember(owner, venueId, { name: 'Sam Jones', roleId: floor.id })).id;
  await addShiftNeed(owner, venueId, {
    roleId: floor.id,
    weekday: 1,
    startTime: '09:00',
    endTime: '17:00',
    headcount: 1,
  });
  page = await openJourneyPage(browser);
  await logIn(page, owner, venueName);
  plannedWeek = addDays(await thisWeekShownTo(page, venueId), 14);
});

test.afterEach(async ({ browserName }, testInfo) => {
  await screenshotStep(page, { browserName, testInfo });
});

test.afterAll(async () => {
  await page.close();
  await owner.api.dispose();
});

test.describe.serial("when the AI's draft covers every Shift Need", () => {
  test.beforeAll(async () => {
    await page.goto(`/venues/${venueId}/rota/${plannedWeek}`);
    await page.getByRole('button', { name: 'Draft with AI' }).click();
  });

  test("Draft shows the AI's reply under the finish line", async () => {
    const panel = page.getByRole('region', { name: 'Draft with AI' });
    await panel.getByRole('button', { name: 'Draft', exact: true }).click();
    await expect(panel.getByRole('status')).toHaveText(STUB_REPLY);
    await expect(panel.locator('p', { hasText: /^Finished: 3 Shifts added$/ })).toBeVisible();
  });
});

test.describe.serial('when the draft leaves a Shift Need uncovered', () => {
  test.beforeAll(async () => {
    const week = addDays(plannedWeek, 7);
    await addUnavailableDate(owner, { venueId, staffMemberId: samId, dates: { firstDate: week } });
    await page.goto(`/venues/${venueId}/rota/${week}`);
    await page.getByRole('button', { name: 'Draft with AI' }).click();
  });

  test('Draft counts the Shift Need not met on the finish line', async ({ browserName }, testInfo) => {
    const panel = page.getByRole('region', { name: 'Draft with AI' });
    await panel.getByRole('button', { name: 'Draft', exact: true }).click();
    await expect(panel.locator('p', { hasText: 'Finished: 2 Shifts added, 1 Shift Need not met' })).toBeVisible();
    await screenshotCloseUp(panel, { name: 'computer', browserName, testInfo });
  });
});

test.describe.serial("when the AI's reply has markup in it", () => {
  test.beforeAll(async () => {
    await page.goto(`/venues/${venueId}/rota/${addDays(plannedWeek, 14)}`);
    await page.getByRole('button', { name: 'Draft with AI' }).click();
    await page.getByLabel('Instructions for this Week (optional)').fill(STUB_REPLY_WITH_MARKUP);
  });

  test('Draft shows the tags as plain text', async () => {
    const panel = page.getByRole('region', { name: 'Draft with AI' });
    await panel.getByRole('button', { name: 'Draft', exact: true }).click();
    await expect(panel.getByRole('status')).toHaveText(STUB_MARKUP_REPLY);
    await expect(panel.getByRole('status').locator('b, img')).toHaveCount(0);
  });
});

test.describe.serial('when the Owner drafts on a phone', () => {
  test.beforeAll(async () => {
    const week = addDays(plannedWeek, 21);
    await addUnavailableDate(owner, { venueId, staffMemberId: samId, dates: { firstDate: week } });
    await resizeWindow(page, { width: 390, height: 844 });
    await page.goto(`/venues/${venueId}/rota/${week}`);
    await page.getByRole('main').getByRole('button', { name: 'Draft with AI' }).click();
  });

  test("Draft shows the AI's reply in the dialog", async ({ browserName }, testInfo) => {
    const dialog = page.getByRole('dialog', { name: 'Draft with AI' });
    await dialog.getByRole('button', { name: 'Draft', exact: true }).click();
    await expect(dialog.getByRole('status')).toHaveText(STUB_REPLY);
    await screenshotCloseUp(dialog, { name: 'phone', browserName, testInfo });
  });
});
