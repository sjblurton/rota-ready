import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { addDays, daysBetween, formatLocalDate, formatWeekRange, staffLinkPageSchema } from '@rota-ready/shared';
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
  goToWeek,
  logIn,
  publishWeek,
  signUpOwner,
  thisWeekShownTo,
  staffLinkOf,
  weekHeadingName,
  type Owner,
} from './seed';
import { resizeWindow } from './resize-window';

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
      name: weekHeadingName(weekStart),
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
      const direction = Math.sign(weeksAway);
      await goToWeek(page, { link, weekStart: addDays(shownWeek, 7 * direction * step) });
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

  test('names the days of every Week, in order', async () => {
    const token = new URL(samsNewLink).pathname.slice('/s/'.length);
    const reply = await owner.api.get(`/api/staff-links/${token}`);
    const { today } = staffLinkPageSchema.parse(await reply.json());
    const planned = formatWeekRange(plannedWeek, { today });
    const next = formatWeekRange(nextWeek, { today });
    await expect(
      staffLinkPage.getByRole('region', { name: 'Your upcoming Shifts' }).getByRole('heading', { level: 3 }),
    ).toHaveText([`${planned.first} to ${planned.last}`, `${next.first} to ${next.last}`]);
  });

  test('each Week heading is above its Shifts', async () => {
    const headings = staffLinkPage
      .getByRole('region', { name: 'Your upcoming Shifts' })
      .getByRole('heading', { level: 3 });
    const planned = await headings.first().boundingBox();
    const next = await headings.last().boundingBox();
    const plannedShift = await staffLinkShift(addDays(plannedWeek, 6)).boundingBox();
    const nextShift = await staffLinkShift(addDays(plannedWeek, 9)).boundingBox();
    expect(planned?.y).toBeLessThan(plannedShift?.y ?? 0);
    expect(next?.y).toBeLessThan(nextShift?.y ?? 0);
  });

  test('Ask for cover opens the box for Wednesday', async () => {
    const day = formatLocalDate(addDays(plannedWeek, 9));
    await staffLinkPage.getByRole('button', { name: `Ask for cover for your Shift on ${day}` }).press('Enter');
    await expect(staffLinkPage.getByRole('dialog')).toContainText(`Ask for cover on ${day}?`);
  });

  test('sending a reason marks the card Asked for cover', async ({ browserName }, testInfo) => {
    await staffLinkPage.getByRole('dialog').getByLabel('Reason (optional)').fill('Family wedding');
    await staffLinkPage.getByRole('dialog').getByRole('button', { name: 'Ask for cover' }).press('Enter');
    await expect(staffLinkShift(addDays(plannedWeek, 9))).toContainText('Asked for cover');
    await screenshotStep(staffLinkPage, { browserName, testInfo, name: 'staff-link' });
  });

  test("keeps Sam's answers after a reload", async () => {
    await staffLinkPage.reload();
    await expect(staffLinkShift(addDays(plannedWeek, 6))).toContainText('Seen');
    await expect(staffLinkShift(addDays(plannedWeek, 9))).toContainText('Asked for cover');
  });

  test("shows Needs cover and the reason on the Owner's grid within 30 seconds, without a reload", async ({
    browserName,
  }, testInfo) => {
    await fastForwardOnceApiIsIdle(page, 30_000);
    const wednesday = rotaCell({ staffMemberName: 'Sam Jones', day: addDays(nextWeek, 2) }, nextWeek);
    await screenshotCloseUp(wednesday, { name: 'needs-cover', browserName, testInfo });
    await wednesday.getByRole('button', { name: 'Needs cover: see the reason' }).click();
    await expect(page.getByRole('dialog')).toHaveText('Family wedding');
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toBeHidden();
  });

  test("shows Needs cover on the Owner's Rota at phone width", async ({ browserName }, testInfo) => {
    await resizeWindow(page, { width: 390, height: 844 });
    const shift = rotaGrid().getByRole('button', { name: /^Edit Sam Jones's Shift on .*\. Needs cover/ });
    await expect(shift).toBeVisible();
    await screenshotStep(page, { browserName, testInfo, name: 'rota-390-needs-cover' });
    await screenshotCloseUp(rotaGrid(), { name: 'rota-390-grid', browserName, testInfo });
    await shift.click();
    const dialog = page.getByRole('dialog', { name: 'Edit Shift' });
    await expect(dialog).toContainText('Needs cover: “Family wedding”');
    await screenshotStep(page, { browserName, testInfo, name: 'edit-shift-390' });
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await resizeWindow(page, { width: 1280, height: 800 });
  });

  test('opens the Shift from the message at the top of the Week at phone width', async ({ browserName }, testInfo) => {
    await resizeWindow(page, { width: 390, height: 844 });
    const request = page
      .getByRole('region', { name: 'Needs cover' })
      .getByRole('button', { name: `Sam Jones needs cover on ${formatLocalDate(addDays(nextWeek, 2))}` });
    await expect(request).toBeInViewport({ ratio: 1 });
    await screenshotStep(page, { browserName, testInfo, name: 'rota-390-message' });
    await request.click();
    const dialog = page.getByRole('dialog', { name: 'Edit Shift' });
    await expect(dialog).toContainText('Needs cover: “Family wedding”');
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await resizeWindow(page, { width: 1280, height: 800 });
  });

  test('closes the request on the card when Sam takes it back just after the Shift starts', async ({
    browserName,
  }, testInfo) => {
    const day = addDays(plannedWeek, 9);
    const coverRequest = /\/cover-request$/;
    await staffLinkPage.route(coverRequest, (route) => route.fulfill({ status: 409, json: { code: 'shift_started' } }));
    await staffLinkPage
      .getByRole('button', { name: `I can work it: your Shift on ${formatLocalDate(day)}` })
      .press('Enter');
    await expect(staffLinkShift(day)).toContainText('This Shift has started.');
    await expect(staffLinkShift(day)).toBeFocused();
    await expect(staffLinkShift(day)).toContainText('Seen');
    await expect(staffLinkShift(day)).not.toContainText('Asked for cover');
    await expect(staffLinkShift(day)).not.toContainText("It's still your Shift.");
    await screenshotCloseUp(staffLinkShift(day), { name: 'started-meanwhile', browserName, testInfo });
    await staffLinkPage.unroute(coverRequest);
    await staffLinkPage.reload();
  });

  test('puts Seen back when Sam says they can work it', async ({ browserName }, testInfo) => {
    const wednesday = addDays(plannedWeek, 9);
    await staffLinkPage
      .getByRole('button', { name: `I can work it: your Shift on ${formatLocalDate(wednesday)}` })
      .press('Enter');
    await expect(
      staffLinkPage.getByRole('button', { name: `Ask for cover for your Shift on ${formatLocalDate(wednesday)}` }),
    ).toBeFocused();
    await expect(staffLinkShift(wednesday)).toContainText('Seen');
    await expect(staffLinkShift(wednesday)).not.toContainText('Asked for cover');
    await expect(staffLinkShift(wednesday)).not.toContainText('Family wedding');
    await screenshotStep(staffLinkPage, { browserName, testInfo, name: 'staff-link' });
    await privateWindow.close();
  });

  test('takes the message away once Sam has taken the request back', async () => {
    await fastForwardOnceApiIsIdle(page, 30_000);
    await expect(page.getByRole('region', { name: 'Needs cover' })).toHaveCount(0);
  });

  test("shows the Seen on the Owner's grid after the next refresh", async () => {
    await goToWeek(page, { link: 'Previous Week', weekStart: plannedWeek });
    await fastForwardOnceApiIsIdle(page, 30_000);
    await expect(rotaCell({ staffMemberName: 'Sam Jones', day: addDays(plannedWeek, 6) })).toContainText('Seen');
  });

  test('shows the Seen badge in the success colour, not the primary colour of the buttons', async () => {
    await expect(
      rotaCell({ staffMemberName: 'Sam Jones', day: addDays(plannedWeek, 6) }).getByText('Seen'),
    ).toHaveClass(/bg-success/);
  });
});

test.describe.serial('when a Staff Member asks for cover from their phone', () => {
  let owner: Owner;
  let staffLinkPage: Page;
  let day: string;

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone: 'Europe/London' });
    const ownersPage = await openJourneyPage(browser);
    await logIn(ownersPage, owner, venueName);
    const weekStart = addDays(await thisWeekShownTo(ownersPage, venue.id), 14);
    await ownersPage.close();
    const floor = await addRole(owner, { venueId: venue.id, name: 'Floor' });
    const sam = await addStaffMember(owner, venue.id, { name: 'Sam Jones', roleId: floor.id });
    const date = addDays(weekStart, 2);
    day = formatLocalDate(date);
    await addShift(owner, venue, { staffMemberId: sam.id, date, startTime: '12:00', endTime: '18:00' });
    await publishWeek(owner, { venueId: venue.id, weekStart });
    staffLinkPage = await openJourneyPage(browser, phoneOptions(browser));
    await staffLinkPage.goto(await staffLinkOf(owner, { venueId: venue.id, staffMemberId: sam.id }));
  });

  test.afterAll(async () => {
    await staffLinkPage.close();
    await owner.api.dispose();
  });

  test('Ask for cover opens a box for that day', async ({ browserName }, testInfo) => {
    await staffLinkPage.getByRole('button', { name: `Ask for cover for your Shift on ${day}` }).press('Enter');
    await expect(staffLinkPage.getByRole('dialog')).toContainText(`Ask for cover on ${day}?`);
    await screenshotCloseUp(staffLinkPage.getByRole('dialog'), { name: 'ask-for-cover', browserName, testInfo });
  });

  test('the box says to leave out health details', async () => {
    await expect(staffLinkPage.getByRole('dialog')).toContainText('Leave out health details.');
  });

  test('the box has a Back arrow', async () => {
    await expect(staffLinkPage.getByRole('dialog').getByRole('button', { name: 'Back' })).toBeVisible();
  });

  test('the box has no Cancel', async () => {
    await expect(staffLinkPage.getByRole('dialog').getByRole('button', { name: 'Cancel' })).toHaveCount(0);
  });

  test('sending a reason closes the box', async () => {
    await staffLinkPage.getByLabel('Reason (optional)').fill('Family wedding');
    await staffLinkPage.getByRole('dialog').getByRole('button', { name: 'Ask for cover' }).press('Enter');
    await expect(staffLinkPage.getByRole('dialog')).toHaveCount(0);
  });

  test('keyboard focus is on I can work it', async () => {
    await staffLinkPage.evaluate(() => new Promise((resolve) => setTimeout(resolve, 0)));
    await expect(staffLinkPage.getByRole('button', { name: `I can work it: your Shift on ${day}` })).toBeFocused();
  });

  test('the card says Asked for cover', async ({ browserName }, testInfo) => {
    await expect(staffLinkPage.getByRole('listitem').filter({ hasText: day })).toContainText('Asked for cover');
    await screenshotCloseUp(staffLinkPage.getByRole('listitem').filter({ hasText: day }), {
      name: 'asked-for-cover',
      browserName,
      testInfo,
    });
  });

  test('the card shows the reason', async () => {
    await expect(staffLinkPage.getByRole('listitem').filter({ hasText: day })).toContainText('Family wedding');
  });

  test('the card says the Shift is still theirs', async () => {
    await expect(staffLinkPage.getByRole('listitem').filter({ hasText: day })).toContainText("It's still your Shift.");
  });
});
