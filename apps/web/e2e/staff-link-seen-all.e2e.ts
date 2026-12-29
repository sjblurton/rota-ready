import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test';
import { addDays, daysBetween, departmentListSchema, formatLocalDate, type Shift } from '@rota-ready/shared';
import { required } from './required';
import {
  openJourneyPage,
  openPageIn,
  phoneOptions,
  screenshotCloseUp,
  screenshotStep,
  fastForwardOnceApiIsIdle,
  goBackOnline,
} from './journey-page';
import {
  addRole,
  addShift,
  addStaffMember,
  createVenue,
  logIn,
  publishWeek,
  markSeenAsStaffMember,
  signUpOwner,
  staffLinkOf,
  thisWeekShownTo,
  type Owner,
} from './seed';
import { resizeWindow } from './resize-window';

const venueName = 'The Rose & Crown';
const HOUR_IN_MS = 60 * 60 * 1000;
function hourLater(instant: string) {
  return new Date(Date.parse(instant) + HOUR_IN_MS).toISOString();
}

const PHONE_WIDTHS = [360, 412];

test.describe.serial('Staff Link: Seen all marks every Shift on the page, on a phone', () => {
  let page: Page;
  let owner: Owner;
  let venueId: string;
  let venue: { id: string; timeZone: string };
  let plannedWeek: string;
  let nextWeek: string;
  let tuesday: Shift;
  let floorId: string;
  let privateWindow: BrowserContext;
  let staffLinkPage: Page;

  function staffLinkShift(day: string) {
    return staffLinkPage.getByRole('listitem').filter({ hasText: formatLocalDate(day) });
  }

  function seenAll() {
    return staffLinkPage.getByRole('button', { name: 'Seen all' });
  }

  function failureToast() {
    return staffLinkPage.getByText('Check what you entered and try again.');
  }

  function markingMessage() {
    return staffLinkPage.getByRole('status').filter({ hasText: 'Marking your Shifts Seen' });
  }

  function answeredMessage() {
    return staffLinkPage.getByRole('status').filter({ hasText: /marked Seen|Reload/ });
  }

  async function departmentPath() {
    const [first] = departmentListSchema.parse(
      await (await owner.api.get(`/api/venues/${venueId}/departments`)).json(),
    );
    if (!first) {
      throw new Error('The Venue has no Department');
    }
    return `/api/venues/${venueId}/departments/${first.id}`;
  }

  async function ownerSendsUpdates(week: string) {
    expect((await owner.api.post(`${await departmentPath()}/rotas/${week}/send-updates`)).ok()).toBe(true);
  }

  async function ownerRemovesShiftsAndSendsUpdates(week: string, removed: Shift[]) {
    for (const { id } of removed) {
      expect((await owner.api.delete(`${await departmentPath()}/rotas/${week}/shifts/${id}`)).ok()).toBe(true);
    }
    await ownerSendsUpdates(week);
  }

  function ownersCell(day: string) {
    return page
      .getByRole('table', { name: 'Rota' })
      .getByRole('row', { name: 'Sam Jones' })
      .getByRole('cell')
      .nth(1 + daysBetween({ from: plannedWeek, to: day }));
  }

  function ownersPhoneShifts(answer: string) {
    return page.getByRole('button', { name: new RegExp(String.raw`^Edit Sam Jones's Shift on .*\. ${answer}`) });
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    venue = await createVenue(owner, { name: venueName, timeZone: 'Europe/London' });
    venueId = venue.id;
    page = await openJourneyPage(browser);
    await logIn(page, owner, venueName);
    plannedWeek = addDays(await thisWeekShownTo(page, venue.id), 14);
    nextWeek = addDays(plannedWeek, 7);
    const floor = await addRole(owner, { venueId, name: 'Floor' });
    floorId = floor.id;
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
    staffLinkPage = await openPageIn(privateWindow);
    await staffLinkPage.goto(staffLink);
  });

  test.afterAll(async () => {
    await privateWindow.close();
    await page.close();
    await owner.api.dispose();
  });

  test('offers one Seen all in a bar pinned to the bottom of the phone, counting every new Shift, and no Confirm buttons', async ({
    browserName,
  }, testInfo) => {
    await expect(seenAll()).toHaveCount(1);
    await expect(staffLinkPage.getByText('6 new or changed')).toBeVisible();
    await expect(staffLinkPage.getByRole('button', { name: /^Confirm/ })).toHaveCount(0);
    const viewportHeight = required(staffLinkPage.viewportSize(), 'No viewport').height;
    const buttonBox = required(await seenAll().boundingBox(), 'The button is not on the page');
    expect(buttonBox.y + buttonBox.height).toBeGreaterThan(viewportHeight - 80);
    expect(buttonBox.y + buttonBox.height).toBeLessThanOrEqual(viewportHeight);
    await staffLinkPage.mouse.wheel(0, 100_000);
    await expect(staffLinkShift(addDays(nextWeek, 1))).toBeInViewport({ ratio: 1 });
    const lastShiftBox = required(
      await staffLinkShift(addDays(nextWeek, 1)).boundingBox(),
      'The last Shift is not on the page',
    );
    const barBox = required(await staffLinkPage.locator('[data-slot=seen-all-footer]').boundingBox(), 'No bar');
    expect(lastShiftBox.y + lastShiftBox.height).toBeLessThanOrEqual(barBox.y);
    await screenshotStep(staffLinkPage, { browserName, testInfo, name: 'staff-link' });
    await screenshotStep(staffLinkPage, { browserName, testInfo, name: 'staff-link-viewport', viewportOnly: true });
    await staffLinkPage.evaluate(() => window.scrollTo(0, 0));
    await screenshotStep(staffLinkPage, { browserName, testInfo, name: 'staff-link-top-viewport', viewportOnly: true });
    await screenshotCloseUp(staffLinkPage.locator('[data-slot=seen-all-footer]'), {
      name: 'bar',
      browserName,
      testInfo,
    });
  });

  test('puts Seen all at the bottom of the list, not pinned, on a computer', async ({ browserName }, testInfo) => {
    await resizeWindow(staffLinkPage, { width: 1280, height: 500 });
    await expect(staffLinkPage.locator('[data-slot=seen-all-footer]')).toHaveCount(0);
    await staffLinkPage.evaluate(() => window.scrollTo(0, 0));
    const buttonBox = required(await seenAll().boundingBox(), 'The button is not on the page');
    const lastShiftBox = required(
      await staffLinkShift(addDays(nextWeek, 1)).boundingBox(),
      'The last Shift is not on the page',
    );
    expect(buttonBox.y).toBeGreaterThan(lastShiftBox.y + lastShiftBox.height);
    await screenshotStep(staffLinkPage, { browserName, testInfo, name: 'staff-link-computer' });
    await resizeWindow(staffLinkPage, { width: 390, height: 844 });
  });

  for (const width of PHONE_WIDTHS) {
    test(`fits ${width} px wide, with the button and its line in full`, async ({ browserName }, testInfo) => {
      await resizeWindow(staffLinkPage, { width, height: 800 });
      await expect(staffLinkPage.locator('[data-slot=seen-all-footer]')).toBeVisible();
      await expect(seenAll()).toBeVisible();
      const scrollsSideways = await staffLinkPage.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(scrollsSideways).toBe(false);
      const buttonBox = required(await seenAll().boundingBox(), 'The button is not on the page');
      expect(buttonBox.x + buttonBox.width).toBeLessThanOrEqual(width);
      await screenshotStep(staffLinkPage, { browserName, testInfo, name: `staff-link-${width}` });
      await screenshotStep(staffLinkPage, {
        browserName,
        testInfo,
        name: `staff-link-${width}-viewport`,
        viewportOnly: true,
      });
    });
  }

  test('does not count opening the page as seen', async () => {
    await staffLinkPage.reload();
    await expect(staffLinkPage.getByText('6 new or changed')).toBeVisible();
    await expect(staffLinkShift(plannedWeek)).toContainText('Not seen');
  });

  test('shows the Owner every Shift as Not seen on the Rota, at computer width and at 360 px', async ({
    browserName,
  }, testInfo) => {
    await page.goto(`/venues/${venueId}/rota/${plannedWeek}`);
    await expect(ownersCell(addDays(plannedWeek, 2))).toContainText('Not seen');
    await resizeWindow(page, { width: 360, height: 800 });
    await expect(ownersPhoneShifts('Not seen')).toHaveCount(4);
    await screenshotStep(page, { browserName, testInfo, name: 'rota-360-not-seen' });
    await resizeWindow(page, { width: 1280, height: 800 });
  });

  test('asks for cover on Monday, which leaves five Shifts to see', async () => {
    await staffLinkPage
      .getByRole('button', { name: `Ask for cover for your Shift on ${formatLocalDate(plannedWeek)}` })
      .click();
    await staffLinkPage.getByRole('dialog').getByLabel('Reason (optional)').fill('Family wedding');
    await staffLinkPage.getByRole('dialog').getByRole('button', { name: 'Ask for cover' }).click();
    await expect(staffLinkShift(plannedWeek)).toContainText('Asked for cover');
    await expect(staffLinkPage.getByText('5 new or changed')).toBeVisible();
  });

  test('disables Ask for cover while Seen all runs, and enables it again if it fails', async () => {
    const tuesdayDay = formatLocalDate(addDays(plannedWeek, 1));
    let finish!: () => void;
    const held = new Promise<void>((resolve) => (finish = resolve));
    const seenShiftsRequest = /\/confirm-shifts$/;
    await staffLinkPage.route(seenShiftsRequest, async (route) => {
      await held;
      await route.fulfill({ status: 400, json: { code: 'invalid_request' } });
    });

    await seenAll().click();

    const tappedButton = staffLinkPage.getByRole('button', { name: 'Marking your Shifts Seen…' });
    await expect(markingMessage()).toBeAttached();
    await expect(tappedButton).toHaveAttribute('aria-disabled', 'true');
    await expect(tappedButton).toHaveCSS('opacity', '0.5');
    await expect(
      staffLinkPage.getByRole('button', { name: `Ask for cover for your Shift on ${tuesdayDay}` }),
    ).toBeDisabled();
    const { violations } = await new AxeBuilder({ page: staffLinkPage }).withRules(['color-contrast']).analyze();
    expect(violations.map(({ id }) => id)).toEqual([]);

    finish();

    await expect(markingMessage()).toBeHidden();
    await expect(seenAll()).toHaveCSS('opacity', '1');
    await expect(
      staffLinkPage.getByRole('button', { name: `Ask for cover for your Shift on ${tuesdayDay}` }),
    ).toBeEnabled();
    await expect(failureToast()).toBeHidden();
    await staffLinkPage.unroute(seenShiftsRequest);
  });

  test('marks every Shift in both Weeks Seen but not Tuesday, which the Owner changed since the page loaded', async ({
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

    await seenAll().click();

    await expect(answeredMessage()).toHaveText(
      '4 Shifts marked Seen. 1 Shift changed since this page loaded, so it is still Not seen and the page shows the new times.',
    );
    await expect(answeredMessage()).toBeFocused();
    await expect(staffLinkShift(addDays(plannedWeek, 1))).toContainText('Not seen');
    await expect(staffLinkShift(addDays(plannedWeek, 1))).toContainText('was ');
    await expect(staffLinkShift(addDays(plannedWeek, 2))).toContainText('Seen');
    await expect(staffLinkShift(addDays(plannedWeek, 3))).toContainText('Seen');
    await expect(staffLinkShift(nextWeek)).toContainText('Seen');
    await expect(staffLinkShift(addDays(nextWeek, 1))).toContainText('Seen');
    await expect(staffLinkShift(plannedWeek)).toContainText('Asked for cover');
    await expect(staffLinkPage.getByText('1 new or changed')).toBeVisible();
    await screenshotStep(staffLinkPage, { browserName, testInfo, name: 'staff-link' });
  });

  test('hides Seen all once nothing is left to see, and keeps the answers after a reload', async () => {
    await seenAll().click();
    await expect(staffLinkShift(addDays(plannedWeek, 1))).toContainText('Seen');
    await expect(seenAll()).toHaveCount(0);
    await staffLinkPage.reload();
    await expect(staffLinkShift(addDays(plannedWeek, 1))).toContainText('Seen');
    await expect(staffLinkShift(plannedWeek)).toContainText('Asked for cover');
    await expect(seenAll()).toHaveCount(0);
    await expect(staffLinkPage.locator('[data-slot=seen-all-footer]')).toHaveCount(0);
  });

  test('shows the Owner Seen and Not seen on the Rota, at computer width and at 360 px', async ({
    browserName,
  }, testInfo) => {
    await page.goto(`/venues/${venueId}/rota/${plannedWeek}`);
    await fastForwardOnceApiIsIdle(page, 30_000);
    await expect(ownersCell(addDays(plannedWeek, 2))).toContainText('Seen');
    await expect(ownersCell(addDays(plannedWeek, 2))).not.toContainText('Not seen');
    await expect(ownersCell(plannedWeek)).toContainText('Needs cover');
    await resizeWindow(page, { width: 360, height: 800 });
    await expect(ownersPhoneShifts('Seen')).toHaveCount(3);
    await expect(ownersPhoneShifts('Not seen')).toHaveCount(0);
    await screenshotStep(page, { browserName, testInfo, name: 'rota-360-seen' });
  });

  test('shows Monday as Seen when Sam takes it back, with nothing more to tap', async () => {
    const monday = formatLocalDate(plannedWeek);
    await expect(staffLinkShift(addDays(plannedWeek, 2)).getByRole('button', { name: /^I can work it/ })).toHaveCount(
      0,
    );
    await staffLinkPage.getByRole('button', { name: `I can work it: your Shift on ${monday}` }).click();
    await expect(staffLinkShift(plannedWeek)).toContainText('Seen');
    await expect(staffLinkShift(plannedWeek)).not.toContainText('Not seen');
    await expect(seenAll()).toHaveCount(0);
    await expect(staffLinkPage.getByRole('button', { name: /^I can work it/ })).toHaveCount(0);
  });

  type Colleague = { staffLink: string; shifts: Shift[] };
  const colleagues = {} as Record<'pat' | 'lee' | 'kim' | 'dee' | 'eve' | 'ray' | 'zoe' | 'ann' | 'bea', Colleague>;
  const apiDownLine = /Can't reach Rota Ready|You're offline|having trouble/;

  function laterWeek() {
    return addDays(nextWeek, 21);
  }

  async function openColleague(browser: Browser, { staffLink }: Colleague) {
    const context = await browser.newContext(phoneOptions(browser));
    const colleaguePage = await openPageIn(context);
    await colleaguePage.goto(staffLink);
    return { context, colleaguePage };
  }

  function seenAllOf(colleaguePage: Page) {
    return colleaguePage.getByRole('button', { name: 'Seen all' });
  }

  function statusOf(colleaguePage: Page, text: string | RegExp) {
    return colleaguePage.getByRole('status').filter({ hasText: text });
  }

  test('sets up nine more Staff Members with two Shifts each in a later Week', async () => {
    for (const [key, name] of [
      ['pat', 'Pat Smith'],
      ['lee', 'Lee Brown'],
      ['kim', 'Kim Jones'],
      ['dee', 'Dee Owens'],
      ['eve', 'Eve Hart'],
      ['ray', 'Ray Cole'],
      ['zoe', 'Zoe Lane'],
      ['ann', 'Ann Reid'],
      ['bea', 'Bea Cook'],
    ] as const) {
      const member = await addStaffMember(owner, venueId, { name, roleId: floorId, email: `${key}@example.com` });
      const shifts = await Promise.all(
        [laterWeek(), addDays(laterWeek(), 1)].map((date) =>
          addShift(owner, venue, { staffMemberId: member.id, startTime: '18:00', endTime: '23:00', date }),
        ),
      );
      colleagues[key] = { staffLink: await staffLinkOf(owner, { venueId, staffMemberId: member.id }), shifts };
    }
    await publishWeek(owner, { venueId, weekStart: laterWeek() });
    expect(Object.keys(colleagues)).toHaveLength(9);
  });

  test('keeps the tapped button, busy and focused, while the page is refreshed after Seen all saved', async ({
    browser,
  }) => {
    const { context, colleaguePage } = await openColleague(browser, colleagues.ann);
    await expect(seenAllOf(colleaguePage)).toBeVisible();
    let finish!: () => void;
    const held = new Promise<void>((resolve) => (finish = resolve));
    const pageRequest = /\/api\/staff-links\/[^/]+$/;
    await colleaguePage.route(pageRequest, async (route) => {
      await held;
      await route.continue();
    });

    await seenAllOf(colleaguePage).click();

    const tappedButton = colleaguePage.getByRole('button', { name: 'Marking your Shifts Seen…' });
    await expect(tappedButton).toBeVisible();
    await expect(tappedButton).toBeFocused();
    await expect(tappedButton).toHaveAttribute('aria-disabled', 'true');
    await expect(statusOf(colleaguePage, /marked Seen/)).toHaveCount(0);
    finish();
    await expect(statusOf(colleaguePage, /marked Seen/)).toHaveText('2 Shifts marked Seen.');
    await expect(statusOf(colleaguePage, /marked Seen/)).toBeFocused();
    await context.close();
  });

  test('says the answers were saved when the page cannot be refreshed after Seen all', async ({ browser }) => {
    const { context, colleaguePage } = await openColleague(browser, colleagues.bea);
    await expect(seenAllOf(colleaguePage)).toBeVisible();
    await colleaguePage.route(/\/api\/staff-links\/[^/]+$/, (route) => route.abort());

    await seenAllOf(colleaguePage).click();

    await expect(statusOf(colleaguePage, 'Reload')).toHaveText(
      '2 Shifts marked Seen. Reload the page to see the latest Shifts.',
    );
    await expect(statusOf(colleaguePage, 'Reload')).toBeFocused();
    await expect(colleaguePage.getByText('Seen', { exact: true })).toHaveCount(2);
    await expect(seenAllOf(colleaguePage)).toHaveCount(0);
    await context.close();
  });

  test('shows the message and keeps focus on it when no Shifts are left on the page', async ({ browser }) => {
    const { context, colleaguePage } = await openColleague(browser, colleagues.pat);
    await expect(seenAllOf(colleaguePage)).toBeVisible();
    await ownerRemovesShiftsAndSendsUpdates(laterWeek(), colleagues.pat.shifts);

    await seenAllOf(colleaguePage).click();

    const message = statusOf(colleaguePage, 'No Shifts were marked Seen.');
    await expect(message).toHaveText('No Shifts were marked Seen.');
    await expect(message).toBeFocused();
    await expect(colleaguePage.getByText('You have no upcoming Shifts.')).toBeVisible();
    await context.close();
  });

  test('counts Shifts that were marked Seen in another tab, not only the ones this reply carried', async ({
    browser,
  }) => {
    const { context, colleaguePage } = await openColleague(browser, colleagues.lee);
    await expect(seenAllOf(colleaguePage)).toBeVisible();
    for (const { id } of colleagues.lee.shifts) {
      await markSeenAsStaffMember(owner, {
        staffLink: colleagues.lee.staffLink,
        shiftId: id,
      });
    }

    await seenAllOf(colleaguePage).click();

    await expect(statusOf(colleaguePage, 'marked Seen')).toHaveText('2 Shifts marked Seen.');
    await context.close();
  });

  test('says to reload, rather than staying locked, when the phone goes offline after Seen all saved', async ({
    browser,
  }) => {
    const { context, colleaguePage } = await openColleague(browser, colleagues.kim);
    await expect(seenAllOf(colleaguePage)).toBeVisible();
    await colleaguePage.route(/\/confirm-shifts$/, async (route) => {
      const response = await route.fetch();
      await context.setOffline(true);
      await route.fulfill({ response });
    });

    await seenAllOf(colleaguePage).click();

    await expect(statusOf(colleaguePage, 'Reload')).toHaveText(
      '2 Shifts marked Seen. Reload the page to see the latest Shifts.',
    );
    await expect(statusOf(colleaguePage, 'Marking')).toBeHidden();
    await context.setOffline(false);
    await context.close();
  });

  test("doesn't say no Shifts were marked Seen when an earlier try saved them and the page can't be refreshed", async ({
    browser,
  }) => {
    const { context, colleaguePage } = await openColleague(browser, colleagues.ray);
    await expect(seenAllOf(colleaguePage)).toBeVisible();
    for (const { id } of colleagues.ray.shifts) {
      await markSeenAsStaffMember(owner, {
        staffLink: colleagues.ray.staffLink,
        shiftId: id,
      });
    }
    await colleaguePage.route(/\/api\/staff-links\/[^/]+$/, (route) => route.abort());

    await seenAllOf(colleaguePage).click();

    await expect(statusOf(colleaguePage, 'Reload')).toHaveText(
      "We couldn't check your Shifts. Reload the page to see the latest.",
    );
    await context.close();
  });

  test('shows the saved answers after 10 seconds when refreshing the page stalls', async ({ browser }) => {
    const { context, colleaguePage } = await openColleague(browser, colleagues.zoe);
    await expect(seenAllOf(colleaguePage)).toBeVisible();
    await colleaguePage.clock.install();
    const pageRequest = /\/api\/staff-links\/[^/]+$/;
    await colleaguePage.route(pageRequest, () => undefined);
    const stalledRequest = colleaguePage.waitForRequest(pageRequest);

    await seenAllOf(colleaguePage).click();
    await stalledRequest;
    await colleaguePage.clock.fastForward(10_000);

    await expect(statusOf(colleaguePage, 'Reload')).toHaveText(
      '2 Shifts marked Seen. Reload the page to see the latest Shifts.',
    );
    await expect(colleaguePage.getByRole('button', { name: /^Ask for cover for your Shift/ }).first()).toBeEnabled();
    await expect(seenAllOf(colleaguePage)).toHaveCount(0);
    await context.close();
  });

  test('keeps the list when asking for cover finds the Shift changed and the phone then goes offline', async ({
    browser,
  }) => {
    const { context, colleaguePage } = await openColleague(browser, colleagues.dee);
    const askDay = formatLocalDate(laterWeek());
    const ask = colleaguePage.getByRole('button', { name: `Ask for cover for your Shift on ${askDay}` });
    await expect(ask).toBeVisible();
    const first = required(colleagues.dee.shifts[0], 'Dee has no Shift');
    expect(
      (
        await owner.api.patch(`${await departmentPath()}/rotas/${laterWeek()}/shifts/${first.id}`, {
          data: {
            staffMemberId: first.staffMemberId,
            roleId: first.roleId,
            notes: '',
            startsAt: hourLater(first.startsAt),
            endsAt: hourLater(first.endsAt),
          },
        })
      ).ok(),
    ).toBe(true);
    await ownerSendsUpdates(laterWeek());
    const answerRequest = /\/shifts\/[^/]+\/cover-request$/;
    await colleaguePage.route(answerRequest, async (route) => {
      const response = await route.fetch();
      await context.setOffline(true);
      await route.fulfill({ response });
    });

    await colleaguePage.clock.install();
    const answered = colleaguePage.waitForResponse((response) => answerRequest.test(response.url()));
    await ask.click();
    await colleaguePage.getByRole('dialog').getByRole('button', { name: 'Ask for cover' }).click();
    await answered;
    await expect(colleaguePage.getByText("That Shift changed, so your answer wasn't saved.")).toBeVisible();
    await fastForwardOnceApiIsIdle(colleaguePage, 1000);

    await expect(colleaguePage.getByRole('listitem').first()).toBeVisible();

    await colleaguePage.unroute(answerRequest);
    await goBackOnline(colleaguePage);

    await expect(colleaguePage.getByText('was 18:00–23:00')).toBeVisible();
    await context.close();
  });

  test('unlocks the answers and answers nothing when the connection drops during Seen all, then works on a retry', async ({
    browser,
  }) => {
    const { context, colleaguePage } = await openColleague(browser, colleagues.dee);
    await expect(seenAllOf(colleaguePage)).toBeVisible();
    const seenShiftsRequest = /\/confirm-shifts$/;
    await colleaguePage.route(seenShiftsRequest, (route) => route.abort());

    await seenAllOf(colleaguePage).click();

    await expect(statusOf(colleaguePage, 'Marking')).toBeHidden();
    await expect(colleaguePage.getByRole('button', { name: /^Ask for cover for your Shift/ }).first()).toBeEnabled();
    await expect(colleaguePage.getByText('Seen', { exact: true })).toHaveCount(0);

    await colleaguePage.unroute(seenShiftsRequest);
    await expect(colleaguePage.getByText(apiDownLine).first()).toBeHidden({ timeout: 20_000 });
    await seenAllOf(colleaguePage).click();

    await expect(statusOf(colleaguePage, 'marked Seen')).toHaveText('2 Shifts marked Seen.');
    await context.close();
  });
});

test.describe.serial('when Seen all is tapped while the phone is offline', () => {
  let owner: Owner;
  let context: BrowserContext;
  let page: Page;

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone: 'Europe/London' });
    const role = await addRole(owner, { venueId: venue.id, name: 'Floor' });
    const { id } = await addStaffMember(owner, venue.id, { name: 'Eve Hart', roleId: role.id });
    for (const date of ['2030-06-03', '2030-06-04']) {
      await addShift(owner, venue, { staffMemberId: id, date, startTime: '18:00', endTime: '23:00' });
    }
    await publishWeek(owner, { venueId: venue.id, weekStart: '2030-06-03' });
    context = await browser.newContext(phoneOptions(browser));
    page = await openPageIn(context);
    await page.goto(await staffLinkOf(owner, { venueId: venue.id, staffMemberId: id }));
    await expect(page.getByRole('button', { name: 'Seen all' })).toBeVisible();
    await context.setOffline(true);
  });

  test.afterAll(async () => {
    await context.close();
    await owner.api.dispose();
  });

  test('Seen all says there is no internet, marks nothing and leaves the answers usable', async () => {
    await page.getByRole('button', { name: 'Seen all' }).click();
    await expect(page.getByText('No internet. Last updated today at')).toBeVisible();
    await expect(page.getByRole('status').filter({ hasText: 'Marking' })).toBeHidden();
    await expect(page.getByRole('button', { name: /^Ask for cover for your Shift/ }).first()).toBeEnabled();
    await expect(page.getByText('Seen', { exact: true })).toHaveCount(0);
  });

  test('getting back online takes the message away by itself', async () => {
    await context.setOffline(false);
    await expect(page.getByText('No internet. Last updated today at')).toBeHidden({ timeout: 20_000 });
  });

  test('Seen all then marks both Shifts', async () => {
    await page.getByRole('button', { name: 'Seen all' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'marked Seen' })).toHaveText('2 Shifts marked Seen.');
  });
});
