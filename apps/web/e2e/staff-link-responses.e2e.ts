import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { addDays, daysBetween, formatLocalDate } from '@rota-ready/shared';
import {
  fastForwardOnceApiIsIdle,
  openJourneyPage,
  openPageIn,
  screenshotStep,
  phoneOptions,
  pickTime,
  screenshotCloseUp,
} from './journey-page';
import {
  addRole,
  addShift,
  addStaffMember,
  createVenue,
  logIn,
  publishWeek,
  signUpOwner,
  thisWeekShownTo,
  staffLinkOf,
  type Owner,
} from './seed';

const venueName = 'The Rose & Crown';
const rotaWeekUrl = /\/rota\/\d{4}-\d{2}-\d{2}$/;

type StaffMemberDay = { staffMemberName: string; day: string };

test.describe.serial('Staff Link responses', () => {
  let page: Page;
  let owner: Owner;
  let plannedWeek: string;
  let nextWeek: string;
  let samsNewLink: string;
  let privateWindow: BrowserContext;
  let staffLinkPage: Page;

  function weekHeading(weekStart: string) {
    return page.getByRole('heading', {
      name: `Week of ${formatLocalDate(weekStart, { withYear: true })}`,
    });
  }

  async function openRota(weekStart: string) {
    if (!rotaWeekUrl.test(page.url())) {
      await page.getByRole('tab', { name: 'Rota' }).click();
      await page.waitForURL(rotaWeekUrl);
    }
    const shownWeek = page.url().slice(-10);
    const weeksAway = daysBetween({ from: shownWeek, to: weekStart }) / 7;
    const link = weeksAway > 0 ? 'Next Week' : 'Previous Week';
    for (let step = 1; step <= Math.abs(weeksAway); step++) {
      await page.getByRole('link', { name: link }).click();
      const direction = Math.sign(weeksAway);
      await expect(weekHeading(addDays(shownWeek, 7 * direction * step))).toBeVisible();
    }
    await expect(weekHeading(weekStart)).toBeVisible();
  }

  function rotaGrid() {
    return page.getByRole('table', { name: 'Rota' });
  }

  function rotaCell({ staffMemberName, day }: StaffMemberDay, weekStart = plannedWeek) {
    return rotaGrid()
      .getByRole('row', { name: staffMemberName })
      .getByRole('cell')
      .nth(1 + daysBetween({ from: weekStart, to: day }));
  }

  function staffLinkShift(day: string) {
    return staffLinkPage.getByRole('listitem').filter({ hasText: formatLocalDate(day) });
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone: 'Europe/London' });
    page = await openJourneyPage(browser);
    await logIn(page, owner, venueName);
    plannedWeek = addDays(await thisWeekShownTo(page, venue.id), 14);
    nextWeek = addDays(plannedWeek, 7);
    const floor = await addRole(owner, { venueId: venue.id, name: 'Floor' });
    const sam = await addStaffMember(owner, venue.id, {
      name: 'Sam Jones',
      roleId: floor.id,
      email: 'sam@example.com',
    });
    await addShift(owner, venue, {
      staffMemberId: sam.id,
      date: addDays(plannedWeek, 6),
      startTime: '20:00',
      endTime: '02:00',
    });
    await publishWeek(owner, { venueId: venue.id, weekStart: plannedWeek });
    samsNewLink = await staffLinkOf(owner, { venueId: venue.id, staffMemberId: sam.id });
    await page.goto(`/venues/${venue.id}`);
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo });
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test('Publishes next Week with a Wednesday Shift for Sam', async () => {
    await openRota(nextWeek);
    await page
      .getByRole('button', { name: `Add Shift for Sam Jones, ${formatLocalDate(addDays(nextWeek, 2))}` })
      .click();
    const dialog = page.getByRole('dialog', { name: 'Add a Shift' });
    await pickTime(dialog, 'Start', '12:00');
    await pickTime(dialog, 'End', '18:00');
    await dialog.getByRole('button', { name: 'Add Shift' }).click();
    await expect(rotaCell({ staffMemberName: 'Sam Jones', day: addDays(nextWeek, 2) }, nextWeek)).toHaveText(
      '12:00–18:00',
    );
    await page.getByRole('button', { name: 'Publish' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Publish' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Done' }).click();
    await expect(page.getByRole('tabpanel').getByText('Published', { exact: true })).toBeVisible();
  });

  test("Marks Sam's Shifts Seen from Sam's Staff Link page", async ({ browser, browserName }, testInfo) => {
    const sunday = addDays(plannedWeek, 6);
    privateWindow = await browser.newContext(phoneOptions(browser));
    staffLinkPage = await openPageIn(privateWindow);
    await staffLinkPage.goto(samsNewLink);
    await expect(staffLinkPage.getByText('2 new or changed')).toBeVisible();
    await staffLinkPage.getByRole('button', { name: 'Seen all' }).click();
    await expect(staffLinkShift(sunday)).toContainText('Seen');
    await expect(staffLinkPage.getByRole('button', { name: 'Seen all' })).toHaveCount(0);
    await screenshotStep(staffLinkPage, { browserName, testInfo, name: 'staff-link' });
  });

  test("Declines next Wednesday's Shift with a Decline Reason", async ({ browserName }, testInfo) => {
    const wednesday = addDays(plannedWeek, 9);
    await staffLinkPage.getByRole('button', { name: `Decline your Shift on ${formatLocalDate(wednesday)}` }).click();
    const dialog = staffLinkPage.getByRole('dialog');
    await expect(dialog).toContainText(`Decline your Shift on ${formatLocalDate(wednesday)}?`);
    await screenshotCloseUp(dialog, { name: 'decline-shift', browserName, testInfo });
    const cancel = await dialog.getByRole('button', { name: 'Cancel' }).boundingBox();
    const decline = await dialog.getByRole('button', { name: 'Decline Shift' }).boundingBox();
    expect(cancel?.y).toBe(decline?.y);
    await dialog.getByLabel('Reason (optional)').fill('Dentist appointment');
    await dialog.getByRole('button', { name: 'Decline Shift' }).click();
    await expect(dialog).toBeHidden();
    await expect(staffLinkShift(wednesday)).toContainText('Declined');
    await expect(staffLinkShift(wednesday)).toContainText('Dentist appointment');
    await screenshotStep(staffLinkPage, { browserName, testInfo, name: 'staff-link' });
  });

  test("keeps Sam's answers after a reload", async () => {
    await staffLinkPage.reload();
    await expect(staffLinkShift(addDays(plannedWeek, 6))).toContainText('Seen');
    await expect(staffLinkShift(addDays(plannedWeek, 9))).toContainText('Declined');
    await privateWindow.close();
  });

  test("shows the Decline and its reason on the Owner's grid within 30 seconds, without a reload", async () => {
    await fastForwardOnceApiIsIdle(page, 30_000);
    const wednesday = rotaCell({ staffMemberName: 'Sam Jones', day: addDays(nextWeek, 2) }, nextWeek);
    await wednesday.getByRole('button', { name: 'Declined: see the Decline Reason' }).click();
    await expect(page.getByRole('dialog')).toHaveText('Dentist appointment');
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toBeHidden();
  });

  test("shows the Seen on the Owner's grid after the next refresh", async () => {
    await page.getByRole('link', { name: 'Previous Week' }).click();
    await expect(weekHeading(plannedWeek)).toBeVisible();
    await fastForwardOnceApiIsIdle(page, 30_000);
    await expect(rotaCell({ staffMemberName: 'Sam Jones', day: addDays(plannedWeek, 6) })).toContainText('Seen');
  });

  test('shows the Seen badge in the success colour, not the primary colour of the buttons', async () => {
    await expect(
      rotaCell({ staffMemberName: 'Sam Jones', day: addDays(plannedWeek, 6) }).getByText('Seen'),
    ).toHaveClass(/bg-success/);
  });
});
