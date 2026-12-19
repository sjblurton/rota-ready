import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { addDays, departmentListSchema, formatLocalDate, type Shift } from '@rota-ready/shared';
import { openJourneyPage, phoneOptions, screenshotStep } from './journey-page';
import {
  addRole,
  addShift,
  addStaffMember,
  createVenue,
  logIn,
  publishWeek,
  signUpOwner,
  staffLinkOf,
  thisWeekShownTo,
  type Owner,
} from './seed';

const venueName = 'The Rose & Crown';
const HOUR_IN_MS = 60 * 60 * 1000;

test.describe.serial('Staff Link: confirm all of a Week at once, on a phone', () => {
  let page: Page;
  let owner: Owner;
  let venueId: string;
  let plannedWeek: string;
  let nextWeek: string;
  let tuesday: Shift;
  let privateWindow: BrowserContext;
  let staffLinkPage: Page;

  function staffLinkShift(day: string) {
    return staffLinkPage.getByRole('listitem').filter({ hasText: formatLocalDate(day) });
  }

  function confirmAll(count: number) {
    return staffLinkPage.getByRole('button', { name: new RegExp(`^Confirm all ${count} Shifts in the week of`) });
  }

  async function departmentPath() {
    const [first] = departmentListSchema.parse(
      await (await owner.api.get(`/api/venues/${venueId}/departments`)).json(),
    );
    if (!first) throw new Error('The Venue has no Department');
    return `/api/venues/${venueId}/departments/${first.id}`;
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone: 'Europe/London' });
    venueId = venue.id;
    page = await openJourneyPage(browser);
    await logIn(page, owner, venueName);
    plannedWeek = addDays(await thisWeekShownTo(page, venue.id), 14);
    nextWeek = addDays(plannedWeek, 7);
    const floor = await addRole(owner, { venueId, name: 'Floor' });
    const sam = await addStaffMember(owner, venueId, { name: 'Sam Jones', roleId: floor.id, email: 'sam@example.com' });
    const evening = { staffMemberId: sam.id, startTime: '18:00', endTime: '23:00' };
    await addShift(owner, venue, { ...evening, date: plannedWeek });
    tuesday = await addShift(owner, venue, { ...evening, date: addDays(plannedWeek, 1) });
    await addShift(owner, venue, { ...evening, date: addDays(plannedWeek, 2) });
    await addShift(owner, venue, { ...evening, date: addDays(plannedWeek, 3) });
    await addShift(owner, venue, { ...evening, date: nextWeek });
    await addShift(owner, venue, { ...evening, date: addDays(nextWeek, 1) });
    await publishWeek(owner, { venueId, weekStart: plannedWeek });
    await publishWeek(owner, { venueId, weekStart: nextWeek });
    const staffLink = await staffLinkOf(owner, { venueId, staffMemberId: sam.id });
    privateWindow = await browser.newContext(phoneOptions(browser));
    staffLinkPage = await privateWindow.newPage();
    await staffLinkPage.goto(staffLink);
  });

  test.afterAll(async () => {
    await privateWindow.close();
    await page.close();
    await owner.api.dispose();
  });

  test('offers one button for each Week with two or more Pending Shifts', async ({ browserName }, testInfo) => {
    await expect(confirmAll(4)).toBeVisible();
    await expect(confirmAll(2)).toBeVisible();
    await screenshotStep(staffLinkPage, { browserName, testInfo, name: 'staff-link' });
  });

  test('declines Monday, which leaves three Pending Shifts in that Week', async () => {
    await staffLinkPage.getByRole('button', { name: `Decline your Shift on ${formatLocalDate(plannedWeek)}` }).click();
    await staffLinkPage.getByRole('dialog').getByLabel('Reason (optional)').fill('Dentist appointment');
    await staffLinkPage.getByRole('dialog').getByRole('button', { name: 'Decline Shift' }).click();
    await expect(staffLinkShift(plannedWeek)).toContainText('Declined');
    await expect(confirmAll(3)).toBeVisible();
  });

  test('confirms the rest of the Week but not Tuesday, which the Owner changed since the page loaded', async ({
    browserName,
  }, testInfo) => {
    const path = await departmentPath();
    const moved = {
      staffMemberId: tuesday.staffMemberId,
      roleId: tuesday.roleId,
      notes: '',
      startsAt: new Date(Date.parse(tuesday.startsAt) + HOUR_IN_MS).toISOString(),
      endsAt: new Date(Date.parse(tuesday.endsAt) + HOUR_IN_MS).toISOString(),
    };
    expect((await owner.api.patch(`${path}/rotas/${plannedWeek}/shifts/${tuesday.id}`, { data: moved })).ok()).toBe(
      true,
    );
    expect((await owner.api.post(`${path}/rotas/${plannedWeek}/send-updates`)).ok()).toBe(true);

    await confirmAll(3).click();

    const status = staffLinkPage.getByRole('status');
    await expect(status).toContainText('2 Shifts confirmed.');
    await expect(status).toContainText('1 Shift still needs an answer.');
    await expect(status).toBeFocused();
    await expect(confirmAll(3)).toHaveCount(0);
    await expect(staffLinkShift(addDays(plannedWeek, 1))).toContainText('Pending');
    await expect(staffLinkShift(addDays(plannedWeek, 1))).toContainText('was ');
    await expect(staffLinkShift(addDays(plannedWeek, 2))).toContainText('Confirmed');
    await expect(staffLinkShift(addDays(plannedWeek, 3))).toContainText('Confirmed');
    await expect(staffLinkShift(plannedWeek)).toContainText('Declined');
    await screenshotStep(staffLinkPage, { browserName, testInfo, name: 'staff-link' });
  });

  test("leaves the other Week's Shifts Pending, then confirms them with one tap", async ({ browserName }, testInfo) => {
    await expect(staffLinkShift(nextWeek)).toContainText('Pending');
    await confirmAll(2).click();
    const nextWeekSection = staffLinkPage
      .locator('section[aria-labelledby^="week-"]')
      .filter({ has: staffLinkShift(nextWeek) });
    await expect(nextWeekSection.getByRole('status')).toHaveText('2 Shifts confirmed.');
    await expect(nextWeekSection.getByRole('status')).toBeFocused();
    await expect(staffLinkShift(nextWeek)).toContainText('Confirmed');
    await expect(staffLinkShift(addDays(nextWeek, 1))).toContainText('Confirmed');
    await expect(staffLinkPage.getByRole('button', { name: /^Confirm all/ })).toHaveCount(0);
    await screenshotStep(staffLinkPage, { browserName, testInfo, name: 'staff-link' });
  });

  test('keeps the answers after a reload, and still lets Sam confirm Tuesday on its own', async () => {
    await staffLinkPage.reload();
    await expect(staffLinkShift(addDays(plannedWeek, 2))).toContainText('Confirmed');
    await staffLinkPage
      .getByRole('button', { name: `Confirm your Shift on ${formatLocalDate(addDays(plannedWeek, 1))}` })
      .click();
    await expect(staffLinkShift(addDays(plannedWeek, 1))).toContainText('Confirmed');
  });
});
