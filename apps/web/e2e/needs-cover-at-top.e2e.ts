import { expect, test, type Page } from '@playwright/test';
import { addDays, formatLocalDate } from '@rota-ready/shared';
import {
  fastForwardOnceApiIsIdle,
  openJourneyPage,
  phoneOptions,
  screenshotCloseUp,
  screenshotStep,
} from './journey-page';
import {
  addDepartment,
  addRole,
  addRoleToDepartment,
  addShift,
  addStaffMember,
  askForCoverAsStaffMember,
  createVenue,
  logIn,
  publishWeek,
  signUpOwner,
  staffLinkOf,
  takeBackCoverAsStaffMember,
  thisWeekShownTo,
  weekHeadingName,
  type Owner,
} from './seed';
import { resizeWindow } from './resize-window';

const venueName = 'The Black Swan';

test.describe.serial('Cover requests at the top of the Week', () => {
  let page: Page;
  let owner: Owner;
  let venueId: string;
  let week: string;
  let samAsks: () => Promise<void>;
  let kimAsks: () => Promise<void>;
  let kitchenId: string;
  let weekOfShifts: (
    weekStart: string,
    options?: { isBarPublished?: boolean },
  ) => Promise<{ kimAsks: () => Promise<void>; kimTakesBack: () => Promise<void> }>;

  function needsCover() {
    return page.getByRole('region', { name: 'Needs cover' });
  }

  function requests() {
    return needsCover().getByRole('button');
  }

  function editShift() {
    return page.getByRole('dialog', { name: 'Edit Shift' });
  }

  function samsDay() {
    return formatLocalDate(week);
  }

  function kimsDay() {
    return formatLocalDate(addDays(week, 1));
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone: 'Europe/London' });
    venueId = venue.id;
    const floor = await addRole(owner, { venueId, name: 'Floor' });
    const kitchen = await addDepartment(owner, venueId, { name: 'Kitchen', currentDepartmentName: 'Bar' });
    kitchenId = kitchen.id;
    const chef = await addRoleToDepartment(owner, { venueId, name: 'Chef', departmentName: 'Kitchen' });
    const sam = await addStaffMember(owner, venueId, { name: 'Sam Jones', roleId: floor.id });
    await addStaffMember(owner, venueId, { name: 'Alex Green', roleId: floor.id });
    const kim = await addStaffMember(owner, venueId, { name: 'Kim Lee', roleId: chef.id });
    page = await openJourneyPage(browser, phoneOptions(browser));
    await logIn(page, owner, venueName);
    week = addDays(await thisWeekShownTo(page, venueId), 14);
    const times = { startTime: '12:00', endTime: '18:00' };
    const samsShift = await addShift(owner, venue, { ...times, staffMemberId: sam.id, date: week });
    const kimsShift = await addShift(owner, venue, {
      ...times,
      staffMemberId: kim.id,
      date: addDays(week, 1),
      departmentName: 'Kitchen',
    });
    await publishWeek(owner, { venueId, weekStart: week });
    await publishWeek(owner, { venueId, weekStart: week, departmentName: 'Kitchen' });
    const samsLink = await staffLinkOf(owner, { venueId, staffMemberId: sam.id });
    const kimsLink = await staffLinkOf(owner, { venueId, staffMemberId: kim.id });
    samAsks = () => askForCoverAsStaffMember(owner, { staffLink: samsLink, shiftId: samsShift.id, reason: 'Dentist' });
    kimAsks = () => askForCoverAsStaffMember(owner, { staffLink: kimsLink, shiftId: kimsShift.id });
    weekOfShifts = async (weekStart, { isBarPublished = true } = {}) => {
      await addShift(owner, venue, { ...times, staffMemberId: sam.id, date: weekStart });
      const shift = await addShift(owner, venue, {
        ...times,
        staffMemberId: kim.id,
        date: addDays(weekStart, 1),
        departmentName: 'Kitchen',
      });
      if (isBarPublished) {
        await publishWeek(owner, { venueId, weekStart });
      }
      const asked = { staffLink: kimsLink, shiftId: shift.id };
      return {
        kimAsks: () => askForCoverAsStaffMember(owner, asked),
        kimTakesBack: () => takeBackCoverAsStaffMember(owner, asked),
      };
    };
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo });
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test('names who needs cover, the Department and the day, without scrolling', async ({ browserName }, testInfo) => {
    await samAsks();
    await page.goto(`/venues/${venueId}/rota/${week}`);
    await expect(requests()).toHaveText([`Sam Jones needs cover in Bar on ${samsDay()}`]);
    await expect(needsCover()).toBeInViewport({ ratio: 1 });
    await screenshotCloseUp(needsCover(), { name: 'one-request', browserName, testInfo });
  });

  test('counts and lists the requests from every Department', async ({ browserName }, testInfo) => {
    await kimAsks();
    await page.reload();
    await expect(needsCover()).toContainText('2 Shifts need cover');
    await expect(requests()).toHaveText([`Sam Jones, Bar, ${samsDay()}`, `Kim Lee, Kitchen, ${kimsDay()}`]);
    await expect(needsCover()).toBeInViewport({ ratio: 1 });
    await screenshotCloseUp(needsCover(), { name: 'two-requests', browserName, testInfo });
  });

  test("opens another Department's Shift from the top of the Week", async () => {
    await requests().filter({ hasText: 'Kim Lee' }).click();
    await expect(editShift()).toContainText('Kim Lee');
    await expect(editShift()).toContainText('Needs cover');
    await expect(page).toHaveURL(/department=/);
  });

  test('gives the focus back to the message when the Shift is closed', async () => {
    await page.keyboard.press('Escape');
    await expect(editShift()).toBeHidden();
    await expect(requests().filter({ hasText: 'Kim Lee' })).toBeFocused();
  });

  test('shows the message and the reason at computer width', async ({ browserName }, testInfo) => {
    await resizeWindow(page, { width: 1280, height: 800 });
    await expect(needsCover()).toBeInViewport({ ratio: 1 });
    await requests().filter({ hasText: 'Sam Jones' }).click();
    await expect(editShift()).toContainText('Needs cover: “Dentist”');
    await screenshotStep(page, { browserName, testInfo, name: 'edit-shift-1280' });
  });

  test('takes the request away once the Shift is given to someone else', async () => {
    await editShift().getByLabel('Staff Member').selectOption({ label: 'Alex Green' });
    await editShift().getByRole('button', { name: 'Save changes' }).click();
    await expect(editShift()).toBeHidden();
    await expect(requests()).toHaveText([`Kim Lee needs cover in Kitchen on ${kimsDay()}`]);
    await expect(page.getByRole('heading', { name: weekHeadingName(week) })).toBeFocused();
  });

  test('adds a request from a Department Published elsewhere while the page is open', async () => {
    const nextWeek = addDays(week, 7);
    const kitchen = await weekOfShifts(nextWeek);
    await page.goto(`/venues/${venueId}/rota/${nextWeek}`);
    await expect(page.getByRole('table', { name: 'Rota' })).toBeVisible();
    await expect(needsCover()).toHaveCount(0);
    await publishWeek(owner, { venueId, weekStart: nextWeek, departmentName: 'Kitchen' });
    await kitchen.kimAsks();
    await fastForwardOnceApiIsIdle(page, 30_000);
    await expect(requests()).toHaveText([`Kim Lee needs cover in Kitchen on ${formatLocalDate(addDays(nextWeek, 1))}`]);
  });

  test("shows another Department's request after its Rota first failed to load", async () => {
    const laterWeek = addDays(week, 14);
    const kitchen = await weekOfShifts(laterWeek);
    await publishWeek(owner, { venueId, weekStart: laterWeek, departmentName: 'Kitchen' });
    await kitchen.kimAsks();
    const kitchenRota = `**/departments/${kitchenId}/rotas/${laterWeek}`;
    let failures = 0;
    await page.route(kitchenRota, (route) => {
      failures += 1;
      return route.fulfill({ status: 503, json: { code: 'internal_error' } });
    });
    await page.goto(`/venues/${venueId}/rota/${laterWeek}`);
    await expect.poll(() => failures, { timeout: 20_000 }).toBe(4);
    await expect(needsCover()).toHaveCount(0);
    await page.unroute(kitchenRota);
    await fastForwardOnceApiIsIdle(page, 30_000);
    await expect(requests()).toHaveText([
      `Kim Lee needs cover in Kitchen on ${formatLocalDate(addDays(laterWeek, 1))}`,
    ]);
  });

  test('keeps Edit Shift and what was typed when a refresh takes the request away', async () => {
    const lastWeek = addDays(week, 21);
    const kitchen = await weekOfShifts(lastWeek);
    await publishWeek(owner, { venueId, weekStart: lastWeek, departmentName: 'Kitchen' });
    await kitchen.kimAsks();
    await page.goto(`/venues/${venueId}/rota/${lastWeek}`);
    await requests().filter({ hasText: 'Kim Lee' }).click();
    await editShift().getByLabel('Notes (optional)').fill('Ask Alex first');
    await expect(editShift()).toContainText('Needs cover');
    await kitchen.kimTakesBack();
    await fastForwardOnceApiIsIdle(page, 30_000);
    await expect(editShift()).not.toContainText('Needs cover');
    await expect(editShift().getByLabel('Notes (optional)')).toHaveValue('Ask Alex first');
  });

  test('stays Published when a status check from before Publish answers after it', async () => {
    const draftWeek = addDays(week, 28);
    await weekOfShifts(draftWeek, { isBarPublished: false });
    await page.goto(`/venues/${venueId}/rota/${draftWeek}`);
    await resizeWindow(page, { width: 1280, height: 800 });
    const barTab = page.getByRole('tab', { name: /^Bar/ });
    await expect(barTab).toContainText('Draft');
    let answerLate: (() => Promise<void>) | undefined;
    await page.route(
      `**/rotas/${draftWeek}/statuses`,
      async (route) => {
        const answeredBeforePublish = await route.fetch();
        answerLate = () => route.fulfill({ response: answeredBeforePublish });
      },
      { times: 1 },
    );
    await fastForwardOnceApiIsIdle(page, 30_000);
    await expect.poll(() => answerLate).toBeDefined();
    await page.getByRole('button', { name: 'Publish' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Publish' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Done' }).click();
    await expect(barTab).toContainText('Published');
    await answerLate?.();
    await fastForwardOnceApiIsIdle(page, 0);
    await expect(barTab).toContainText('Published');
  });
});
