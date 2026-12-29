import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { addDays, daysBetween, formatLocalDate } from '@rota-ready/shared';
import {
  fastForwardOnceApiIsIdle,
  openJourneyPage,
  openPageIn,
  screenshotStep,
  screenshotCloseUp,
  phoneOptions,
  pickTime,
} from './journey-page';
import {
  addRole,
  addShift,
  addStaffMember,
  createVenue,
  firstDepartmentPath,
  changeShift,
  goToWeek,
  logIn,
  publishWeek,
  askForCoverAsStaffMember,
  markSeenAsStaffMember,
  signUpOwner,
  thisWeekShownTo,
  staffLinkOf,
  weekHeadingName,
  type Owner,
} from './seed';

const venueName = 'The Rose & Crown';
const rotaWeekUrl = /\/rota\/\d{4}-\d{2}-\d{2}$/;

type OwnerMovesWednesdayToArguments = { oldTimes: string; start: string };

type StaffMemberDay = { staffMemberName: string; day: string };

test.describe.serial('Changing a Published Rota and Sending Updates', () => {
  let page: Page;
  let owner: Owner;
  let plannedWeek: string;
  let nextWeek: string;
  let samsNewLink: string;
  let josLink: string;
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

  function toast() {
    return page.locator('[data-sonner-toast]');
  }

  async function dismissToasts() {
    await fastForwardOnceApiIsIdle(page, 10_000);
    await expect(toast()).toHaveCount(0);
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

  function editShiftButton({ staffMemberName, day }: StaffMemberDay, times = '09:00–17:00') {
    return page.getByRole('button', {
      name: `Edit ${staffMemberName}'s Shift on ${formatLocalDate(day)}, ${times}`,
    });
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
    const kitchen = await addRole(owner, { venueId: venue.id, name: 'Kitchen' });
    const sam = await addStaffMember(owner, venue.id, {
      name: 'Sam Jones',
      roleId: floor.id,
      email: 'sam@example.com',
    });
    const sunday = await addShift(owner, venue, {
      staffMemberId: sam.id,
      date: addDays(plannedWeek, 6),
      startTime: '20:00',
      endTime: '02:00',
    });
    const wednesday = await addShift(owner, venue, {
      staffMemberId: sam.id,
      date: addDays(nextWeek, 2),
      startTime: '12:00',
      endTime: '18:00',
    });
    await addShift(owner, venue, {
      staffMemberId: sam.id,
      date: addDays(nextWeek, 3),
      startTime: '18:00',
      endTime: '23:00',
      roleId: kitchen.id,
      notes: 'Open up at 17:45',
    });
    await publishWeek(owner, { venueId: venue.id, weekStart: plannedWeek });
    await publishWeek(owner, { venueId: venue.id, weekStart: nextWeek });
    samsNewLink = await staffLinkOf(owner, { venueId: venue.id, staffMemberId: sam.id });
    await markSeenAsStaffMember(owner, {
      staffLink: samsNewLink,
      shiftId: sunday.id,
    });
    await askForCoverAsStaffMember(owner, {
      staffLink: samsNewLink,
      shiftId: wednesday.id,
      reason: 'Dentist appointment',
    });
    await addStaffMember(owner, venue.id, { name: 'Jo Bloggs', roleId: floor.id, email: 'jo@example.com' });
    await page.goto(`/venues/${venue.id}`);
    await openRota(plannedWeek);
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo });
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test('keeps a Seen Shift Seen and unmarked when only its notes change', async () => {
    const sunday = addDays(plannedWeek, 6);
    await editShiftButton({ staffMemberName: 'Sam Jones', day: sunday }, '20:00–02:00 (+1)').click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Notes (optional)').fill('Lock up');
    await dialog.getByRole('button', { name: 'Save changes' }).click();
    await expect(dialog).toBeHidden();
    await expect(rotaCell({ staffMemberName: 'Sam Jones', day: sunday })).toHaveText('20:00–02:00 (+1)Lock upSeen');
  });

  test('sends a Seen Shift back to Not seen, marked Changed, when its time changes', async () => {
    const sunday = addDays(plannedWeek, 6);
    await editShiftButton({ staffMemberName: 'Sam Jones', day: sunday }, '20:00–02:00 (+1)').click();
    const dialog = page.getByRole('dialog');
    await pickTime(dialog, 'Start', '21:00');
    await dialog.getByRole('button', { name: 'Save changes' }).click();
    await expect(dialog).toBeHidden();
    await expect(rotaCell({ staffMemberName: 'Sam Jones', day: sunday })).toHaveText(
      '21:00–02:00 (+1)Lock upNot seenChanged',
    );
  });

  test('reassigns a published Shift, marking it Changed for the new Staff Member and Removed for Sam', async () => {
    const thursday = addDays(nextWeek, 3);
    await openRota(nextWeek);
    await editShiftButton({ staffMemberName: 'Sam Jones', day: thursday }, '18:00–23:00').click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Staff Member').selectOption({ label: 'Jo Bloggs' });
    await dialog.getByRole('button', { name: 'Save changes' }).click();
    await expect(dialog).toBeHidden();
    await expect(rotaCell({ staffMemberName: 'Sam Jones', day: thursday }, nextWeek)).toHaveText('18:00–23:00Removed');
    await expect(rotaCell({ staffMemberName: 'Jo Bloggs', day: thursday }, nextWeek)).toHaveText(
      '18:00–23:00Open up at 17:45Not seenChanged',
    );
  });

  test("keeps the reassigned Shift on Sam's Staff Link page until Send Updates", async ({
    browser,
    browserName,
  }, testInfo) => {
    const thursday = addDays(nextWeek, 3);
    privateWindow = await browser.newContext(phoneOptions(browser));
    staffLinkPage = await openPageIn(privateWindow);
    await staffLinkPage.goto(samsNewLink);
    await expect(staffLinkShift(thursday)).toContainText('18:00–23:00');
    await expect(staffLinkPage.getByRole('list', { name: 'Removed Shifts' })).toHaveCount(0);
    await screenshotStep(staffLinkPage, { browserName, testInfo, name: 'staff-link' });
  });

  test("doesn't show the reassigned Shift on Jo's Staff Link page until Send Updates", async () => {
    await page.getByRole('tab', { name: 'Staff' }).click();
    await page.getByRole('button', { name: 'Staff Link for Jo Bloggs' }).click();
    await expect(page.getByRole('dialog').getByLabel('Link', { exact: true })).toHaveValue(/\/s\/[\w-]{43}$/);
    josLink = await page.getByRole('dialog').getByLabel('Link', { exact: true }).inputValue();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toBeHidden();
    await staffLinkPage.goto(josLink);
    await expect(staffLinkPage.getByText('You have no upcoming Shifts.')).toBeVisible();
    await expect(staffLinkPage.getByRole('list', { name: 'Removed Shifts' })).toHaveCount(0);
    await privateWindow.close();
  });

  test("marks Sam's asked-for Wednesday Shift Changed and Not seen when its time changes", async () => {
    const wednesday = addDays(nextWeek, 2);
    await openRota(nextWeek);
    await editShiftButton({ staffMemberName: 'Sam Jones', day: wednesday }, '12:00–18:00').click();
    const dialog = page.getByRole('dialog');
    await pickTime(dialog, 'Start', '13:00');
    await dialog.getByRole('button', { name: 'Save changes' }).click();
    await expect(dialog).toBeHidden();
    await expect(rotaCell({ staffMemberName: 'Sam Jones', day: wednesday }, nextWeek)).toHaveText(
      '13:00–18:00Not seenChanged',
    );
  });

  test("keeps Sam's Wednesday Shift at its old times on the Staff Link page until Send Updates", async ({
    browser,
  }) => {
    const wednesday = addDays(nextWeek, 2);
    privateWindow = await browser.newContext(phoneOptions(browser));
    staffLinkPage = await openPageIn(privateWindow);
    await staffLinkPage.goto(samsNewLink);
    await expect(staffLinkShift(wednesday)).toContainText('12:00–18:00');
    await expect(staffLinkShift(wednesday)).toContainText('Asked for cover');
    await expect(staffLinkShift(wednesday)).not.toContainText('13:00');
    await privateWindow.close();
  });

  test('asks for confirmation before sending updates', async ({ browserName }, testInfo) => {
    await page.getByRole('button', { name: 'Send Updates' }).click();
    await expect(page.getByRole('alertdialog')).toContainText(
      `Send updates for the Week of ${formatLocalDate(nextWeek, { withYear: true })}?`,
    );
    await expect(page.getByRole('alertdialog')).toContainText(
      "Rota Ready won't message anyone, but Staff Links will show the changes. Next, you can see what changed for each person",
    );
    await screenshotCloseUp(page.getByRole('alertdialog'), { name: 'send-updates-question', browserName, testInfo });
  });

  test('Sends Updates and lists Jo and Sam to notify, with what changed for each', async () => {
    const wednesday = formatLocalDate(addDays(nextWeek, 2));
    const thursday = formatLocalDate(addDays(nextWeek, 3));
    await page.getByRole('alertdialog').getByRole('button', { name: 'Send Updates' }).click();
    const dialog = page.getByRole('alertdialog');
    await expect(dialog).toContainText(`Updates for the Week of ${formatLocalDate(nextWeek, { withYear: true })}`);
    await expect(dialog.getByRole('list', { name: 'Send these yourself' }).getByRole('listitem')).toHaveText([
      `Jo Bloggs${thursday}, 18:00–23:00: newCopy linkOpenChoose in WhatsApp`,
      `Sam Jones${wednesday}, 13:00–18:00: was 12:00–18:00${thursday}, 18:00–23:00: removedCopy linkOpenChoose in WhatsApp`,
    ]);
  });

  test("copies Jo's Staff Link from the update list", async () => {
    await page.getByRole('alertdialog').getByRole('button', { name: "Copy Jo Bloggs's Staff Link" }).click();
    await expect(toast()).toHaveText("Jo Bloggs's link copied");
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(josLink);
    await dismissToasts();
  });

  test('clears the Changed and Removed markers and the Send Updates button once sent', async () => {
    const wednesday = addDays(nextWeek, 2);
    const thursday = addDays(nextWeek, 3);
    await page.getByRole('alertdialog').getByRole('button', { name: 'Done' }).click();
    await expect(page.getByRole('alertdialog')).toBeHidden();
    await expect(rotaCell({ staffMemberName: 'Sam Jones', day: wednesday }, nextWeek)).toHaveText(
      '13:00–18:00Not seen',
    );
    await expect(rotaCell({ staffMemberName: 'Sam Jones', day: thursday }, nextWeek)).toHaveText('');
    await expect(rotaCell({ staffMemberName: 'Jo Bloggs', day: thursday }, nextWeek)).toHaveText(
      '18:00–23:00Open up at 17:45Not seen',
    );
    await expect(page.getByRole('button', { name: 'Send Updates' })).toHaveCount(0);
  });

  test("shows the Wednesday Shift's old times on Sam's Staff Link page, and keeps the Removed Shift", async ({
    browser,
    browserName,
  }, testInfo) => {
    const wednesday = addDays(nextWeek, 2);
    privateWindow = await browser.newContext(phoneOptions(browser));
    staffLinkPage = await openPageIn(privateWindow);
    await staffLinkPage.goto(samsNewLink);
    await expect(staffLinkShift(wednesday)).toContainText('13:00–18:00');
    await expect(staffLinkShift(wednesday)).toContainText('was 12:00–18:00');
    await expect(staffLinkPage.getByRole('list', { name: 'Removed Shifts' }).getByRole('listitem')).toHaveText([
      `${formatLocalDate(addDays(nextWeek, 3))}18:00–23:00Removed`,
    ]);
    await expect(staffLinkShift(wednesday)).toContainText('Not seen');
    await screenshotStep(staffLinkPage, { browserName, testInfo, name: 'staff-link' });
  });

  test("puts the Removed Shifts above the upcoming Shifts, grouped by Week, on Sam's Staff Link page", async ({
    browserName,
  }, testInfo) => {
    await expect(staffLinkPage.getByRole('heading', { level: 2 })).toHaveText([
      'Removed Shifts',
      'Your upcoming Shifts',
    ]);
    await expect(
      staffLinkPage.getByRole('region', { name: 'Your upcoming Shifts' }).getByRole('heading', { level: 3 }).first(),
    ).toHaveText(`Week of ${formatLocalDate(plannedWeek)}`);
    await screenshotStep(staffLinkPage, { browserName, testInfo, name: 'staff-link' });
  });

  test('shows Jo the reassigned Shift without old times, since Jo was never notified of them', async () => {
    const thursday = addDays(nextWeek, 3);
    await staffLinkPage.goto(josLink);
    await expect(staffLinkShift(thursday)).toContainText('18:00–23:00');
    await expect(staffLinkShift(thursday)).not.toContainText('was');
    await privateWindow.close();
  });

  test("opens Sam's Staff Link page, then the Owner changes the Wednesday Shift and sends updates", async ({
    browser,
  }) => {
    const wednesday = addDays(nextWeek, 2);
    privateWindow = await browser.newContext(phoneOptions(browser));
    staffLinkPage = await openPageIn(privateWindow);
    await staffLinkPage.goto(samsNewLink);
    await expect(staffLinkShift(wednesday)).toContainText('13:00–18:00');
    await editShiftButton({ staffMemberName: 'Sam Jones', day: wednesday }, '13:00–18:00').click();
    const dialog = page.getByRole('dialog');
    await pickTime(dialog, 'Start', '14:00');
    await dialog.getByRole('button', { name: 'Save changes' }).click();
    await expect(dialog).toBeHidden();
    await page.getByRole('button', { name: 'Send Updates' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Send Updates' }).click();
    await expect(page.getByRole('alertdialog').getByRole('button', { name: 'Done' })).toBeVisible();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Done' }).click();
  });

  test('tells Sam the Shift was updated, shows the new times, and then takes the answer', async ({
    browserName,
  }, testInfo) => {
    const wednesday = addDays(nextWeek, 2);
    await staffLinkPage.getByRole('button', { name: 'Seen all' }).click();
    await expect(staffLinkPage.getByText(/changed since this page loaded/)).toBeVisible();
    await expect(staffLinkShift(wednesday)).toContainText('14:00–18:00');
    await expect(staffLinkShift(wednesday)).toContainText('Not seen');
    await staffLinkPage.getByRole('button', { name: 'Seen all' }).click();
    await expect(staffLinkShift(wednesday)).toContainText('Seen');
    await screenshotStep(staffLinkPage, { browserName, testInfo, name: 'staff-link' });
    await privateWindow.close();
  });

  async function ownerMovesWednesdayTo({ oldTimes, start }: OwnerMovesWednesdayToArguments) {
    const wednesday = addDays(nextWeek, 2);
    await editShiftButton({ staffMemberName: 'Sam Jones', day: wednesday }, oldTimes).click();
    const dialog = page.getByRole('dialog');
    await pickTime(dialog, 'Start', start);
    await dialog.getByRole('button', { name: 'Save changes' }).click();
    await expect(dialog).toBeHidden();
    await page.getByRole('button', { name: 'Send Updates' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Send Updates' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Done' }).click();
  }

  async function askForCoverOnWednesday() {
    const day = formatLocalDate(addDays(nextWeek, 2));
    await staffLinkPage.getByRole('button', { name: `Ask for cover for your Shift on ${day}` }).click();
    await staffLinkPage.getByRole('dialog').getByRole('button', { name: 'Ask for cover' }).click();
  }

  function samsPageRequest(url: URL) {
    return url.pathname === new URL(samsNewLink).pathname.replace('/s/', '/api/staff-links/');
  }

  test('says the Shift was updated only once the new times are on the page, when the page loads slowly', async ({
    browser,
  }) => {
    const wednesday = addDays(nextWeek, 2);
    privateWindow = await browser.newContext(phoneOptions(browser));
    staffLinkPage = await openPageIn(privateWindow);
    await staffLinkPage.goto(samsNewLink);
    await expect(staffLinkShift(wednesday)).toContainText('14:00–18:00');
    await ownerMovesWednesdayTo({ oldTimes: '14:00–18:00', start: '15:00' });
    const { promise: held, resolve: release }: PromiseWithResolvers<void> = Promise.withResolvers();
    await staffLinkPage.route(samsPageRequest, async (route) => {
      if (route.request().method() !== 'GET') {
        return route.fallback();
      }
      await held;
      return route.fallback();
    });
    const refused = staffLinkPage.waitForResponse((response) => response.request().method() === 'PUT');
    await askForCoverOnWednesday();
    expect((await refused).status()).toBe(409);
    await expect(staffLinkPage.getByText('This Shift was just updated')).toHaveCount(0);
    await expect(staffLinkPage.getByRole('dialog')).toContainText('14:00–18:00');
    release();
    await expect(staffLinkPage.getByText('This Shift was just updated')).toBeVisible();
    await expect(staffLinkShift(wednesday)).toContainText('15:00–18:00');
    await privateWindow.close();
  });

  test('marks a Shift added to a published Week New rather than Changed, also once it is edited', async ({
    browserName,
  }, testInfo) => {
    const monday = plannedWeek;
    await openRota(plannedWeek);
    await page.getByRole('button', { name: `Add Shift for Sam Jones, ${formatLocalDate(monday)}` }).click();
    const dialog = page.getByRole('dialog', { name: 'Add a Shift' });
    await pickTime(dialog, 'Start', '09:00');
    await pickTime(dialog, 'End', '17:00');
    await dialog.getByRole('button', { name: 'Add Shift' }).click();
    await expect(dialog).toBeHidden();
    await expect(rotaCell({ staffMemberName: 'Sam Jones', day: monday })).toHaveText('09:00–17:00Not seenNew');
    await editShiftButton({ staffMemberName: 'Sam Jones', day: monday }).click();
    await pickTime(page.getByRole('dialog'), 'Start', '10:00');
    await page.getByRole('dialog').getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(rotaCell({ staffMemberName: 'Sam Jones', day: monday })).toHaveText('10:00–17:00Not seenNew');
    const samsRow = rotaGrid().getByRole('row', { name: 'Sam Jones' });
    await screenshotCloseUp(samsRow, { name: 'new-and-changed', browserName, testInfo });
  });

  test("offers to choose the chat in Jo's Staff Link, with no phone number saved", async ({
    browserName,
  }, testInfo) => {
    await page.getByRole('tab', { name: 'Staff' }).click();
    await page.getByRole('button', { name: 'Staff Link for Jo Bloggs' }).click();
    const dialog = page.getByRole('dialog');
    const choose = dialog.getByRole('link', { name: "Choose in WhatsApp who gets Jo Bloggs's Staff Link" });
    const message = new URL((await choose.getAttribute('href')) ?? '');
    expect(message.pathname).toBe('/');
    expect(message.searchParams.get('text')).toContain(josLink);
    await screenshotCloseUp(dialog, { name: 'staff-link-dialog-no-phone', browserName, testInfo });
  });
});

test.describe.serial('when a Shift moves and the new version of the Staff Link does not load', () => {
  let owner: Owner;
  let context: BrowserContext;
  let page: Page;

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone: 'Europe/London' });
    const role = await addRole(owner, { venueId: venue.id, name: 'Floor' });
    const { id } = await addStaffMember(owner, venue.id, { name: 'Sam Jones', roleId: role.id });
    const date = '2030-06-05';
    const shift = await addShift(owner, venue, { staffMemberId: id, date, startTime: '12:00', endTime: '18:00' });
    await publishWeek(owner, { venueId: venue.id, weekStart: '2030-06-03' });
    const staffLink = await staffLinkOf(owner, { venueId: venue.id, staffMemberId: id });
    context = await browser.newContext(phoneOptions(browser));
    page = await openPageIn(context);
    await page.goto(staffLink);
    await expect(page.getByRole('listitem').first()).toContainText('12:00–18:00');
    await changeShift(owner, {
      venueId: venue.id,
      shift,
      changes: { startsAt: `${date}T15:00:00.000Z`, endsAt: `${date}T17:00:00.000Z` },
    });
    const departmentPath = await firstDepartmentPath(owner, venue.id);
    expect((await owner.api.post(`${departmentPath}/rotas/2030-06-03/send-updates`)).ok()).toBe(true);
    await page.route(
      (url) => url.pathname === new URL(staffLink).pathname.replace('/s/', '/api/staff-links/'),
      (route) =>
        route.request().method() === 'GET'
          ? route.fulfill({ status: 500, json: { code: 'internal' } })
          : route.fallback(),
    );
  });

  test.afterAll(async () => {
    await context.close();
    await owner.api.dispose();
  });

  test('asking for cover says to reload, and stops showing the old times', async () => {
    await page.getByRole('button', { name: /^Ask for cover for your Shift/ }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Ask for cover' }).click();
    await expect(page.getByText("the new version didn't load")).toBeVisible();
    await expect(page.getByRole('button', { name: 'Seen all' })).toHaveCount(0);
  });

  test('Try again shows the new times', async () => {
    const tryAgain = page.getByRole('button', { name: 'Try again' });
    await expect(tryAgain).toBeVisible({ timeout: 15_000 });
    await page.unrouteAll();
    await tryAgain.click();
    await expect(page.getByRole('listitem').first()).toContainText('16:00–18:00');
  });
});
