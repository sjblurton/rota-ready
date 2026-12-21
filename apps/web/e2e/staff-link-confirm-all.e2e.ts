import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test';
import { addDays, departmentListSchema, formatLocalDate, type Shift } from '@rota-ready/shared';
import { required } from './required';
import { fastForwardOnceApiIsIdle, openJourneyPage, openPageIn, phoneOptions, screenshotStep } from './journey-page';
import {
  addRole,
  addShift,
  addStaffMember,
  createVenue,
  logIn,
  publishWeek,
  respondAsStaffMember,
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
  let venue: { id: string; timeZone: string };
  let samId: string;
  let floorId: string;
  let plannedWeek: string;
  let nextWeek: string;
  let tuesday: Shift;
  let privateWindow: BrowserContext;
  let staffLinkPage: Page;

  function staffLinkShift(day: string) {
    return staffLinkPage.getByRole('listitem').filter({ hasText: formatLocalDate(day) });
  }

  function confirmAll(count: number) {
    return staffLinkPage.getByRole('button', { name: `Confirm all ${count} Shifts` });
  }

  async function ownerAddsEveningShifts(dates: string[]) {
    return Promise.all(
      dates.map((date) => addShift(owner, venue, { staffMemberId: samId, startTime: '18:00', endTime: '23:00', date })),
    );
  }

  async function ownerSendsUpdates(week: string) {
    expect((await owner.api.post(`${await departmentPath()}/rotas/${week}/send-updates`)).ok()).toBe(true);
  }

  async function ownerAddsEveningShiftsAndSendsUpdates(week: string, dates: string[]) {
    await ownerAddsEveningShifts(dates);
    await ownerSendsUpdates(week);
  }

  async function ownerRemovesShiftsAndSendsUpdates(week: string, removed: Shift[]) {
    for (const { id } of removed) {
      expect((await owner.api.delete(`${await departmentPath()}/rotas/${week}/shifts/${id}`)).ok()).toBe(true);
    }
    await ownerSendsUpdates(week);
  }

  function confirmAllIn(week: string, count: number) {
    return staffLinkPage
      .locator('section[aria-labelledby^="week-"]')
      .filter({ has: staffLinkShift(week) })
      .getByRole('button', { name: `Confirm all ${count} Shifts` });
  }

  function weekPrefix(week: string) {
    return `Week of ${formatLocalDate(week, { withYear: week.slice(0, 4) !== plannedWeek.slice(0, 4) })}:`;
  }

  function failureToast() {
    return staffLinkPage.getByText('Check what you entered and try again.');
  }

  function confirmingMessage() {
    return staffLinkPage.getByRole('status').filter({ hasText: 'Confirming your Shifts' });
  }

  function answeredMessage() {
    return staffLinkPage.getByRole('status').filter({ hasText: /confirmed\.|were confirmed|Reload/ });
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

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    venue = await createVenue(owner, { name: venueName, timeZone: 'Europe/London' });
    venueId = venue.id;
    page = await openJourneyPage(browser);
    await logIn(page, owner, venueName);
    plannedWeek = addDays(await thisWeekShownTo(page, venue.id), 14);
    nextWeek = addDays(plannedWeek, 7);
    const floor = await addRole(owner, { venueId, name: 'Floor' });
    const sam = await addStaffMember(owner, venueId, { name: 'Sam Jones', roleId: floor.id, email: 'sam@example.com' });
    floorId = floor.id;
    samId = sam.id;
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

  test("puts each Week's button under its last Shift, where a thumb reaches it", async () => {
    for (const { week, lastShift, count } of [
      { week: plannedWeek, lastShift: addDays(plannedWeek, 3), count: 4 },
      { week: nextWeek, lastShift: addDays(nextWeek, 1), count: 2 },
    ]) {
      const shiftBox = required(await staffLinkShift(lastShift).boundingBox(), 'The Shift is not on the page');
      const buttonBox = required(await confirmAllIn(week, count).boundingBox(), 'The button is not on the page');
      expect(buttonBox.y).toBeGreaterThanOrEqual(shiftBox.y + shiftBox.height);
    }
  });

  test('declines Monday, which leaves three Pending Shifts in that Week', async () => {
    await staffLinkPage.getByRole('button', { name: `Decline your Shift on ${formatLocalDate(plannedWeek)}` }).click();
    await staffLinkPage.getByRole('dialog').getByLabel('Reason (optional)').fill('Dentist appointment');
    await staffLinkPage.getByRole('dialog').getByRole('button', { name: 'Decline Shift' }).click();
    await expect(staffLinkShift(plannedWeek)).toContainText('Declined');
    await expect(confirmAll(3)).toBeVisible();
  });

  test('disables the single answers while Confirm all runs, and enables them again if it fails', async () => {
    const tuesdayDay = formatLocalDate(addDays(plannedWeek, 1));
    let finish!: () => void;
    const held = new Promise<void>((resolve) => (finish = resolve));
    const confirmShiftsRequest = /\/confirm-shifts$/;
    await staffLinkPage.route(confirmShiftsRequest, async (route) => {
      await held;
      await route.fulfill({ status: 400, json: { code: 'invalid_request' } });
    });

    await confirmAll(3).click();

    const tappedButton = staffLinkPage.getByRole('button', { name: 'Confirming your Shifts…' });
    await expect(confirmingMessage()).toBeAttached();
    await expect(tappedButton).toHaveCount(1);
    await expect(tappedButton).toBeFocused();
    await expect(tappedButton).toHaveAttribute('aria-disabled', 'true');
    await expect(tappedButton).toHaveCSS('opacity', '0.5');
    await expect(confirmAll(2)).toHaveCSS('opacity', '0.5');
    await expect(confirmAll(2)).toHaveCSS('cursor', 'not-allowed');
    await expect(staffLinkPage.getByRole('button', { name: `Confirm your Shift on ${tuesdayDay}` })).toBeDisabled();
    await expect(staffLinkPage.getByRole('button', { name: `Decline your Shift on ${tuesdayDay}` })).toBeDisabled();
    const { violations } = await new AxeBuilder({ page: staffLinkPage }).withRules(['color-contrast']).analyze();
    expect(violations.map(({ id }) => id)).toEqual([]);

    finish();

    await expect(confirmingMessage()).toBeHidden();
    await expect(tappedButton).toHaveCount(0);
    await expect(confirmAll(3)).toHaveCSS('opacity', '1');
    await expect(confirmAll(2)).toHaveCSS('opacity', '1');
    await expect(staffLinkPage.getByRole('button', { name: `Confirm your Shift on ${tuesdayDay}` })).toBeEnabled();
    await expect(staffLinkPage.getByRole('button', { name: `Decline your Shift on ${tuesdayDay}` })).toBeEnabled();
    await expect(failureToast()).toBeHidden();
    await staffLinkPage.unroute(confirmShiftsRequest);
  });

  test('ignores Confirm all while a single answer is still being sent', async () => {
    const thursdayDay = formatLocalDate(addDays(plannedWeek, 3));
    let finish!: () => void;
    const held = new Promise<void>((resolve) => (finish = resolve));
    const answerRequest = /\/shifts\/[^/]+\/response$/;
    let confirmAllRequests = 0;
    const countConfirmAll = (request: { url: () => string }) => {
      confirmAllRequests += Number(request.url().endsWith('/confirm-shifts'));
    };
    staffLinkPage.on('request', countConfirmAll);
    await staffLinkPage.route(answerRequest, async (route) => {
      await held;
      await route.fulfill({ status: 400, json: { code: 'invalid_request' } });
    });

    await staffLinkPage.getByRole('button', { name: `Confirm your Shift on ${thursdayDay}` }).click();
    await expect(confirmAll(3)).toHaveAttribute('aria-disabled', 'true');
    await confirmAll(3).dispatchEvent('click');
    expect(confirmAllRequests).toBe(0);

    finish();

    await expect(confirmAll(3)).toHaveAttribute('aria-disabled', 'false');
    await expect(failureToast()).toBeHidden();
    await staffLinkPage.unroute(answerRequest);
    staffLinkPage.off('request', countConfirmAll);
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

    await expect(answeredMessage()).toHaveText(
      `${weekPrefix(plannedWeek)} 2 Shifts confirmed. 1 Shift still needs an answer. 1 Shift's times changed, so the page shows the new ones.`,
    );
    await expect(answeredMessage()).toBeFocused();
    await expect(confirmAll(3)).toHaveCount(0);
    await expect(staffLinkShift(addDays(plannedWeek, 1))).toContainText('Pending');
    await expect(staffLinkShift(addDays(plannedWeek, 1))).toContainText('was ');
    await expect(staffLinkShift(addDays(plannedWeek, 2))).toContainText('Confirmed');
    await expect(staffLinkShift(addDays(plannedWeek, 3))).toContainText('Confirmed');
    await expect(staffLinkShift(plannedWeek)).toContainText('Declined');
    await screenshotStep(staffLinkPage, { browserName, testInfo, name: 'staff-link' });
  });

  test('clears the message when Sam then confirms the remaining Shift on its own', async () => {
    await expect(answeredMessage()).toBeVisible();
    await staffLinkPage
      .getByRole('button', { name: `Confirm your Shift on ${formatLocalDate(addDays(plannedWeek, 1))}` })
      .click();
    await expect(staffLinkShift(addDays(plannedWeek, 1))).toContainText('Confirmed');
    await expect(answeredMessage()).toHaveCount(0);
  });

  test("leaves the other Week's Shifts Pending, and counts a Shift the Owner added since the page loaded", async ({
    browserName,
  }, testInfo) => {
    await expect(staffLinkShift(nextWeek)).toContainText('Pending');
    await ownerAddsEveningShiftsAndSendsUpdates(nextWeek, [addDays(nextWeek, 2)]);

    await confirmAll(2).click();

    await expect(answeredMessage()).toHaveText(
      `${weekPrefix(nextWeek)} 2 Shifts confirmed. 1 Shift still needs an answer.`,
    );
    await expect(answeredMessage()).toBeFocused();
    await expect(staffLinkShift(nextWeek)).toContainText('Confirmed');
    await expect(staffLinkShift(addDays(nextWeek, 1))).toContainText('Confirmed');
    await expect(staffLinkShift(addDays(nextWeek, 2))).toContainText('Pending');
    await screenshotStep(staffLinkPage, { browserName, testInfo, name: 'staff-link' });
  });

  test('says the answers were saved when the page cannot be refreshed after Confirm all', async () => {
    const movedLater = await addShift(owner, venue, {
      staffMemberId: samId,
      startTime: '18:00',
      endTime: '23:00',
      date: addDays(nextWeek, 3),
    });
    await ownerAddsEveningShifts([addDays(nextWeek, 4)]);
    await ownerSendsUpdates(nextWeek);
    const moved = {
      staffMemberId: movedLater.staffMemberId,
      roleId: movedLater.roleId,
      notes: '',
      startsAt: new Date(Date.parse(movedLater.startsAt) + HOUR_IN_MS).toISOString(),
      endsAt: new Date(Date.parse(movedLater.endsAt) + HOUR_IN_MS).toISOString(),
    };
    const path = await departmentPath();
    expect((await owner.api.patch(`${path}/rotas/${nextWeek}/shifts/${movedLater.id}`, { data: moved })).ok()).toBe(
      true,
    );
    await ownerSendsUpdates(nextWeek);
    await staffLinkPage.reload();
    await expect(confirmAll(3)).toBeVisible();
    await expect(staffLinkShift(addDays(nextWeek, 3))).toContainText('was ');
    const pageRequest = /\/api\/staff-links\/[^/]+$/;
    await staffLinkPage.route(pageRequest, (route) => route.abort());

    await confirmAll(3).click();

    await expect(answeredMessage()).toHaveText(
      `${weekPrefix(nextWeek)} 3 Shifts confirmed. Reload the page to see the latest Shifts.`,
    );
    await expect(answeredMessage()).toBeFocused();
    for (const offset of [2, 3, 4]) {
      await expect(staffLinkShift(addDays(nextWeek, offset))).toContainText('Confirmed');
    }
    await expect(staffLinkShift(addDays(nextWeek, 3))).not.toContainText('was ');
    await expect(staffLinkPage.getByRole('button', { name: /^Confirm all/ })).toHaveCount(0);
    await staffLinkPage.unroute(pageRequest);
    await staffLinkPage.reload();
    await expect(staffLinkShift(addDays(nextWeek, 4))).toContainText('Confirmed');
  });

  test('keeps the answers after a reload', async () => {
    await staffLinkPage.reload();
    await expect(staffLinkShift(addDays(plannedWeek, 2))).toContainText('Confirmed');
    await expect(staffLinkShift(addDays(plannedWeek, 1))).toContainText('Confirmed');
  });

  test('keeps the tapped button, busy and focused, while the page is refreshed after Confirm all saved', async () => {
    await ownerAddsEveningShiftsAndSendsUpdates(nextWeek, [addDays(nextWeek, 5), addDays(nextWeek, 6)]);
    await staffLinkPage.reload();
    await expect(confirmAll(2)).toBeVisible();
    let finish!: () => void;
    const held = new Promise<void>((resolve) => (finish = resolve));
    const pageRequest = /\/api\/staff-links\/[^/]+$/;
    await staffLinkPage.route(pageRequest, async (route) => {
      await held;
      await route.continue();
    });

    await confirmAll(2).click();

    const tappedButton = staffLinkPage.getByRole('button', { name: 'Confirming your Shifts…' });
    await expect(tappedButton).toBeVisible();
    await expect(tappedButton).toBeFocused();
    await expect(tappedButton).toHaveAttribute('aria-disabled', 'true');
    await expect(answeredMessage()).toHaveCount(0);
    finish();
    await expect(answeredMessage()).toHaveText(`${weekPrefix(nextWeek)} 2 Shifts confirmed.`);
    await expect(answeredMessage()).toBeFocused();
    await staffLinkPage.unroute(pageRequest);
  });

  test('keeps its message, with focus, after the Owner removed every Shift of the Week from the page', async () => {
    const weekThree = addDays(nextWeek, 7);
    const weekFour = addDays(nextWeek, 14);
    const shiftsOfWeekThree = await ownerAddsEveningShifts([weekThree, addDays(weekThree, 1)]);
    const shiftsOfWeekFour = await ownerAddsEveningShifts([weekFour, addDays(weekFour, 1)]);
    await publishWeek(owner, { venueId, weekStart: weekThree });
    await publishWeek(owner, { venueId, weekStart: weekFour });
    await staffLinkPage.reload();
    await expect(confirmAllIn(weekThree, 2)).toBeVisible();
    await expect(confirmAllIn(weekFour, 2)).toBeVisible();
    await ownerRemovesShiftsAndSendsUpdates(weekThree, shiftsOfWeekThree);

    await confirmAllIn(weekThree, 2).click();

    await expect(answeredMessage()).toHaveText(`${weekPrefix(weekThree)} No Shifts were confirmed.`);
    await expect(answeredMessage()).toBeFocused();
    await expect(staffLinkPage.locator(`#week-${weekThree}`)).toHaveCount(0);

    await ownerRemovesShiftsAndSendsUpdates(weekFour, shiftsOfWeekFour);
    const pageRequest = /\/api\/staff-links\/[^/]+$/;
    await staffLinkPage.route(pageRequest, (route) => route.abort());

    await confirmAllIn(weekFour, 2).click();

    await expect(answeredMessage()).toHaveText(
      `${weekPrefix(weekFour)} We couldn't check your Shifts. Reload the page to see the latest.`,
    );
    await staffLinkPage.unroute(pageRequest);
  });

  type Colleague = { staffLink: string; shifts: Shift[] };
  const colleagues = {} as Record<'pat' | 'lee' | 'kim' | 'dee' | 'eve' | 'ray' | 'zoe', Colleague>;

  function laterWeek() {
    return addDays(nextWeek, 21);
  }

  async function openColleague(browser: Browser, { staffLink }: Colleague) {
    const context = await browser.newContext(phoneOptions(browser));
    const colleaguePage = await openPageIn(context);
    await colleaguePage.goto(staffLink);
    return { context, colleaguePage };
  }

  function colleaguePrefix({ withYear }: { withYear: boolean }) {
    return `Week of ${formatLocalDate(laterWeek(), { withYear })}:`;
  }

  test('sets up seven more Staff Members with two Shifts each in a later Week', async () => {
    for (const [key, name] of [
      ['pat', 'Pat Smith'],
      ['lee', 'Lee Brown'],
      ['kim', 'Kim Jones'],
      ['dee', 'Dee Owens'],
      ['eve', 'Eve Hart'],
      ['ray', 'Ray Cole'],
      ['zoe', 'Zoe Lane'],
    ] as const) {
      const member = await addStaffMember(owner, venueId, {
        name,
        roleId: floorId,
        email: `${key}@example.com`,
      });
      const shifts = await Promise.all(
        [laterWeek(), addDays(laterWeek(), 1)].map((date) =>
          addShift(owner, venue, { staffMemberId: member.id, startTime: '18:00', endTime: '23:00', date }),
        ),
      );
      colleagues[key] = { staffLink: await staffLinkOf(owner, { venueId, staffMemberId: member.id }), shifts };
    }
    await publishWeek(owner, { venueId, weekStart: laterWeek() });
    expect(Object.keys(colleagues)).toHaveLength(7);
  });

  test('shows the message and keeps focus on it when no Shifts are left on the page', async ({ browser }) => {
    const { context, colleaguePage } = await openColleague(browser, colleagues.pat);
    const confirmAllButton = colleaguePage.getByRole('button', { name: 'Confirm all 2 Shifts' });
    await expect(confirmAllButton).toBeVisible();
    await ownerRemovesShiftsAndSendsUpdates(laterWeek(), colleagues.pat.shifts);

    await confirmAllButton.click();

    const message = colleaguePage.getByRole('status').filter({ hasText: 'No Shifts were confirmed.' });
    await expect(message).toHaveText(`${colleaguePrefix({ withYear: true })} No Shifts were confirmed.`);
    await expect(message).toBeFocused();
    await expect(colleaguePage.getByText('You have no upcoming Shifts.')).toBeVisible();
    await context.close();
  });

  test('counts Shifts that were confirmed in another tab, not only the ones this reply carried', async ({
    browser,
  }) => {
    const { context, colleaguePage } = await openColleague(browser, colleagues.lee);
    const confirmAllButton = colleaguePage.getByRole('button', { name: 'Confirm all 2 Shifts' });
    await expect(confirmAllButton).toBeVisible();
    for (const { id } of colleagues.lee.shifts) {
      await respondAsStaffMember(owner, {
        staffLink: colleagues.lee.staffLink,
        shiftId: id,
        response: { response: 'confirmed' },
      });
    }

    await confirmAllButton.click();

    await expect(colleaguePage.getByRole('status').filter({ hasText: 'confirmed' })).toHaveText(
      `${colleaguePrefix({ withYear: false })} 2 Shifts confirmed.`,
    );
    await context.close();
  });

  test('says to reload, rather than staying locked, when the phone goes offline after Confirm all saved', async ({
    browser,
  }) => {
    const { context, colleaguePage } = await openColleague(browser, colleagues.kim);
    await expect(colleaguePage.getByRole('button', { name: 'Confirm all 2 Shifts' })).toBeVisible();
    await colleaguePage.route(/\/confirm-shifts$/, async (route) => {
      const response = await route.fetch();
      await context.setOffline(true);
      await route.fulfill({ response });
    });

    await colleaguePage.getByRole('button', { name: 'Confirm all 2 Shifts' }).click();

    await expect(colleaguePage.getByRole('status').filter({ hasText: 'Reload' })).toHaveText(
      `${colleaguePrefix({ withYear: false })} 2 Shifts confirmed. Reload the page to see the latest Shifts.`,
    );
    await expect(colleaguePage.getByRole('status').filter({ hasText: 'Confirming' })).toBeHidden();
    await context.setOffline(false);
    await context.close();
  });

  test("doesn't say no Shifts were confirmed when an earlier try saved them and the page can't be refreshed", async ({
    browser,
  }) => {
    const { context, colleaguePage } = await openColleague(browser, colleagues.ray);
    const confirmAllButton = colleaguePage.getByRole('button', { name: 'Confirm all 2 Shifts' });
    await expect(confirmAllButton).toBeVisible();
    for (const { id } of colleagues.ray.shifts) {
      await respondAsStaffMember(owner, {
        staffLink: colleagues.ray.staffLink,
        shiftId: id,
        response: { response: 'confirmed' },
      });
    }
    await colleaguePage.route(/\/api\/staff-links\/[^/]+$/, (route) => route.abort());

    await confirmAllButton.click();

    await expect(colleaguePage.getByRole('status').filter({ hasText: 'Reload' })).toHaveText(
      `${colleaguePrefix({ withYear: false })} We couldn't check your Shifts. Reload the page to see the latest.`,
    );
    await context.close();
  });

  test('shows the saved answers after 10 seconds when refreshing the page stalls', async ({ browser }) => {
    const { context, colleaguePage } = await openColleague(browser, colleagues.zoe);
    await expect(colleaguePage.getByRole('button', { name: 'Confirm all 2 Shifts' })).toBeVisible();
    await colleaguePage.clock.install();
    const pageRequest = /\/api\/staff-links\/[^/]+$/;
    await colleaguePage.route(pageRequest, () => undefined);
    const stalledRequest = colleaguePage.waitForRequest(pageRequest);

    await colleaguePage.getByRole('button', { name: 'Confirm all 2 Shifts' }).click();
    await stalledRequest;
    await colleaguePage.clock.fastForward(10_000);

    await expect(colleaguePage.getByRole('status').filter({ hasText: 'Reload' })).toHaveText(
      `${colleaguePrefix({ withYear: false })} 2 Shifts confirmed. Reload the page to see the latest Shifts.`,
    );
    await expect(colleaguePage.getByRole('button', { name: /^Decline your Shift/ }).first()).toBeEnabled();
    await expect(colleaguePage.getByRole('button', { name: /^Confirm/ })).toHaveCount(0);
    await context.close();
  });

  const apiDownLine = /Can't reach Rota Ready|You're offline|having trouble/;

  test('keeps the list when a single answer finds the Shift changed and the phone then goes offline', async ({
    browser,
  }) => {
    const { context, colleaguePage } = await openColleague(browser, colleagues.dee);
    const confirmDay = formatLocalDate(laterWeek());
    const singleConfirm = colleaguePage.getByRole('button', { name: `Confirm your Shift on ${confirmDay}` });
    await expect(singleConfirm).toBeVisible();
    const first = required(colleagues.dee.shifts[0], 'Dee has no Shift');
    const firstEndMs = Date.parse(first.endsAt);
    const firstStartMs = Date.parse(first.startsAt);
    expect(
      (
        await owner.api.patch(`${await departmentPath()}/rotas/${laterWeek()}/shifts/${first.id}`, {
          data: {
            staffMemberId: first.staffMemberId,
            roleId: first.roleId,
            notes: '',
            startsAt: new Date(firstStartMs + HOUR_IN_MS).toISOString(),
            endsAt: new Date(firstEndMs + HOUR_IN_MS).toISOString(),
          },
        })
      ).ok(),
    ).toBe(true);
    await ownerSendsUpdates(laterWeek());
    const answerRequest = /\/shifts\/[^/]+\/response$/;
    await colleaguePage.route(answerRequest, async (route) => {
      const response = await route.fetch();
      await context.setOffline(true);
      await route.fulfill({ response });
    });

    await colleaguePage.clock.install();
    const answered = colleaguePage.waitForResponse((response) => answerRequest.test(response.url()));
    await singleConfirm.click();
    await answered;
    await expect(colleaguePage.getByText("That Shift changed, so your answer wasn't saved.")).toBeVisible();
    await fastForwardOnceApiIsIdle(colleaguePage, 1000);

    await expect(colleaguePage.getByRole('listitem').first()).toBeVisible();

    await colleaguePage.unroute(answerRequest);
    await context.setOffline(false);

    await expect(colleaguePage.getByText('was 18:00–23:00')).toBeVisible();
    await context.close();
  });

  test('unlocks the answers and answers nothing when Confirm all is tapped while offline, then works back online', async ({
    browser,
  }) => {
    const { context, colleaguePage } = await openColleague(browser, colleagues.dee);
    const confirmAllButton = colleaguePage.getByRole('button', { name: 'Confirm all 2 Shifts' });
    await expect(confirmAllButton).toBeVisible();
    await context.setOffline(true);

    await confirmAllButton.click();

    await expect(colleaguePage.getByText(apiDownLine).first()).toBeVisible();
    await expect(colleaguePage.getByRole('status').filter({ hasText: 'Confirming' })).toBeHidden();
    await expect(colleaguePage.getByRole('button', { name: /^Confirm your Shift/ }).first()).toBeEnabled();
    await expect(colleaguePage.getByText('Confirmed', { exact: true })).toHaveCount(0);

    await context.setOffline(false);
    await expect(colleaguePage.getByText(apiDownLine).first()).toBeHidden({ timeout: 20_000 });
    await confirmAllButton.click();

    await expect(colleaguePage.getByRole('status').filter({ hasText: 'confirmed' })).toHaveText(
      `${colleaguePrefix({ withYear: false })} 2 Shifts confirmed.`,
    );
    await context.close();
  });

  test('unlocks the answers and answers nothing when the connection drops during Confirm all, then works on a retry', async ({
    browser,
  }) => {
    const { context, colleaguePage } = await openColleague(browser, colleagues.eve);
    const confirmAllButton = colleaguePage.getByRole('button', { name: 'Confirm all 2 Shifts' });
    await expect(confirmAllButton).toBeVisible();
    const confirmShiftsRequest = /\/confirm-shifts$/;
    await colleaguePage.route(confirmShiftsRequest, (route) => route.abort());

    await confirmAllButton.click();

    await expect(colleaguePage.getByRole('status').filter({ hasText: 'Confirming' })).toBeHidden();
    await expect(colleaguePage.getByRole('button', { name: /^Confirm your Shift/ }).first()).toBeEnabled();
    await expect(colleaguePage.getByText('Confirmed', { exact: true })).toHaveCount(0);

    await colleaguePage.unroute(confirmShiftsRequest);
    await expect(colleaguePage.getByText(apiDownLine).first()).toBeHidden({ timeout: 20_000 });
    await confirmAllButton.click();

    await expect(colleaguePage.getByRole('status').filter({ hasText: 'confirmed' })).toHaveText(
      `${colleaguePrefix({ withYear: false })} 2 Shifts confirmed.`,
    );
    await context.close();
  });
});
