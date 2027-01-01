import { expect, test, type Page } from '@playwright/test';
import { addDays, formatLocalDate } from '@rota-ready/shared';
import {
  expectFullyShown,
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
  clickWeekLinkWithoutWaiting,
  createVenue,
  goToWeek,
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
import { settledBox } from './phone-dialogs/setup';
import { centreOf } from './swipe';

const venueName = 'The Black Swan';
const timeZone = 'Europe/London';
const times = { startTime: '12:00', endTime: '18:00' };

const slowRunnerMarginMs = 10_000;

async function pauseClockWhereItIs(page: Page) {
  const shownTime = await page.evaluate(() => Date.now());
  await page.clock.pauseAt(shownTime + slowRunnerMarginMs);
}

test.describe.serial('Cover requests at the top of the Week', () => {
  let page: Page;
  let owner: Owner;
  let venueId: string;
  let week: string;
  let samAsks: () => Promise<void>;
  let kimAsks: () => Promise<void>;
  let kitchenId: string;
  let floorId: string;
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

  function fold(count: number) {
    return needsCover().getByRole('button', {
      name: new RegExp(String.raw`^${count} Shifts need cover\. Tap to (see|hide)\.$`),
    });
  }

  function names() {
    return needsCover().getByRole('listitem').getByRole('button');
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

  let takeBacks: Record<'sam' | 'kim' | 'alex', () => Promise<void>>;
  let threeRequests: (weekStart: string) => Promise<{ takeBacks: typeof takeBacks }>;

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone });
    venueId = venue.id;
    const floor = await addRole(owner, { venueId, name: 'Floor' });
    floorId = floor.id;
    const kitchen = await addDepartment(owner, venueId, { name: 'Kitchen', currentDepartmentName: 'Bar' });
    kitchenId = kitchen.id;
    const chef = await addRoleToDepartment(owner, { venueId, name: 'Chef', departmentName: 'Kitchen' });
    const sam = await addStaffMember(owner, venueId, { name: 'Sam Jones', roleId: floor.id });
    const alex = await addStaffMember(owner, venueId, { name: 'Alex Green', roleId: floor.id });
    const kim = await addStaffMember(owner, venueId, { name: 'Kim Lee', roleId: chef.id });
    page = await openJourneyPage(browser, phoneOptions(browser));
    await logIn(page, owner, venueName);
    week = addDays(await thisWeekShownTo(page, venueId), 14);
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
    const alexsLink = await staffLinkOf(owner, { venueId, staffMemberId: alex.id });
    threeRequests = async (weekStart) => {
      const people = [
        { staffMemberId: sam.id, staffLink: samsLink, date: weekStart },
        { staffMemberId: kim.id, staffLink: kimsLink, date: addDays(weekStart, 1), departmentName: 'Kitchen' },
        { staffMemberId: alex.id, staffLink: alexsLink, date: addDays(weekStart, 2) },
      ];
      const shifts = [];
      for (const { staffLink, ...shift } of people) {
        shifts.push({ staffLink, shiftId: (await addShift(owner, venue, { ...times, ...shift })).id });
      }
      await publishWeek(owner, { venueId, weekStart });
      await publishWeek(owner, { venueId, weekStart, departmentName: 'Kitchen' });
      for (const asked of shifts) {
        await askForCoverAsStaffMember(owner, asked);
      }
      const [samAsked, kimAsked, alexAsked] = shifts.map((asked) => () => takeBackCoverAsStaffMember(owner, asked));
      if (!samAsked || !kimAsked || !alexAsked) {
        throw new Error('Three people should have asked for cover');
      }
      return { takeBacks: { sam: samAsked, kim: kimAsked, alex: alexAsked } };
    };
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
    await expect(requests()).toBeFocused();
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

  test('folds three requests into one line at phone width', async ({ browserName }, testInfo) => {
    const foldedWeek = addDays(week, 35);
    const asks = await threeRequests(foldedWeek);
    takeBacks = asks.takeBacks;
    await resizeWindow(page, { width: 390, height: 844 });
    await page.goto(`/venues/${venueId}/rota/${foldedWeek}`);
    await expect(fold(3)).toHaveAttribute('aria-expanded', 'false');
    await expect(requests()).toHaveCount(1);
    await expect(needsCover()).toBeInViewport({ ratio: 1 });
    await screenshotCloseUp(needsCover(), { name: 'folded-phone', browserName, testInfo });
    await screenshotStep(page, { browserName, testInfo, name: 'folded-390' });
    await fold(3).click();
    await expect(fold(3)).toHaveAttribute('aria-expanded', 'true');
    await expect(fold(3)).toHaveText(/Tap to hide\.$/);
    await expect(names()).toHaveCount(3);
    await expectFullyShown(
      names()
        .last()
        .getByText(/^Alex Green/),
    );
    await screenshotStep(page, { browserName, testInfo, name: 'open-390' });
  });

  test('keeps the list open after a Shift from another Department is closed', async () => {
    await names().filter({ hasText: 'Kim Lee' }).click();
    await expect(editShift()).toContainText('Kim Lee');
    await page.keyboard.press('Escape');
    await expect(editShift()).toBeHidden();
    await expect(names().filter({ hasText: 'Kim Lee' })).toBeFocused();
    await expect(fold(3)).toHaveAttribute('aria-expanded', 'true');
  });

  test('keeps the open list when a refresh leaves two, and moves the focus off the row that went', async () => {
    await names().filter({ hasText: 'Kim Lee' }).focus();
    await takeBacks.kim();
    await fastForwardOnceApiIsIdle(page, 30_000);
    await expect(fold(2)).toHaveAttribute('aria-expanded', 'true');
    await expect(names()).toHaveCount(2);
    await expect(fold(2)).toBeFocused();
  });

  test('keeps the open list when none are left, until the Owner closes it', async () => {
    await takeBacks.sam();
    await takeBacks.alex();
    await fastForwardOnceApiIsIdle(page, 30_000);
    const none = needsCover().getByRole('button', { name: 'No Shifts need cover.' });
    await expect(none).toHaveAttribute('aria-expanded', 'true');
    await none.click();
    await expect(needsCover()).toHaveCount(0);
    const shownWeek = addDays(week, 35);
    await expect(page.getByRole('heading', { name: weekHeadingName(shownWeek) })).toBeFocused();
  });

  test('moves the focus to a request when a refresh turns the closed line into the list', async () => {
    const closedWeek = addDays(week, 70);
    const asks = await threeRequests(closedWeek);
    await resizeWindow(page, { width: 390, height: 844 });
    await page.goto(`/venues/${venueId}/rota/${closedWeek}`);
    await fold(3).focus();
    await asks.takeBacks.alex();
    await fastForwardOnceApiIsIdle(page, 30_000);
    await expect(requests()).toHaveCount(2);
    await expect(requests().first()).toBeFocused();
  });

  test('moves the focus to a request when the Owner closes a list that has two left', async () => {
    const openWeek = addDays(week, 77);
    const asks = await threeRequests(openWeek);
    await page.goto(`/venues/${venueId}/rota/${openWeek}`);
    await fold(3).click();
    await asks.takeBacks.alex();
    await fastForwardOnceApiIsIdle(page, 30_000);
    await fold(2).click();
    await expect(requests()).toHaveCount(2);
    await expect(requests().first()).toBeFocused();
  });

  test.describe('when three requests are on a Week', () => {
    let listedWeek: string;
    let followingWeek: string;

    test.beforeAll(async () => {
      listedWeek = addDays(week, 91);
      followingWeek = addDays(listedWeek, 7);
      await threeRequests(listedWeek);
    });

    test.afterAll(async () => {
      await resizeWindow(page, { width: 390, height: 844 });
    });

    async function openTheList() {
      await resizeWindow(page, { width: 360, height: 740 });
      await page.goto(`/venues/${venueId}/rota/${listedWeek}`);
      await fold(3).click();
      await settledBox(names().last());
    }

    async function pressNextWeekAndHoldIt() {
      const { promise: weekHeld, resolve: releaseWeek }: PromiseWithResolvers<void> = Promise.withResolvers();
      await openTheList();
      await page.route(new RegExp(`/api/.*/${followingWeek}`), async (route) => {
        await weekHeld;
        await route.continue();
      });
      await pauseClockWhereItIs(page);
      await clickWeekLinkWithoutWaiting(page, { link: 'Next Week', by: 'enter' });
      return releaseWeek;
    }

    test.describe('when the next Week is loading', () => {
      let releaseWeek: () => void;

      test.beforeAll(async () => {
        releaseWeek = await pressNextWeekAndHoldIt();
      });

      test.afterAll(async () => {
        releaseWeek();
        await page.unrouteAll({ behavior: 'wait' });
        await page.clock.resume();
      });

      test('keeps the focus on Next Week', async () => {
        await expect(page.getByRole('link', { name: 'Next Week' })).toBeFocused();
      });
    });

    test.describe('when a request is tapped while the next Week loads', () => {
      let releaseWeek: () => void;

      test.beforeAll(async () => {
        releaseWeek = await pressNextWeekAndHoldIt();
        const tap = await centreOf(names().filter({ hasText: 'Kim Lee' }));
        await page.mouse.click(tap.x, tap.y);
      });

      test.afterAll(async () => {
        releaseWeek();
        await page.unrouteAll({ behavior: 'wait' });
        await page.clock.resume();
      });

      test('opens no Shift', async () => {
        await expect(editShift()).toHaveCount(0, { timeout: 300 });
      });

      test('still shows the Week being left', async () => {
        await expect(page.getByRole('heading', { name: weekHeadingName(listedWeek) })).toBeVisible();
      });

      test.describe('when the next Week then arrives', () => {
        test.beforeAll(async () => {
          await page.clock.resume();
          releaseWeek();
        });

        test('shows the next Week', async () => {
          await expect(page.getByRole('heading', { name: weekHeadingName(followingWeek) })).toBeVisible();
        });
      });
    });

    test.describe('when Enter is pressed on a request while the next Week loads', () => {
      let releaseWeek: () => void;

      test.beforeAll(async () => {
        releaseWeek = await pressNextWeekAndHoldIt();
        await names().filter({ hasText: 'Sam Jones' }).press('Enter');
      });

      test.afterAll(async () => {
        releaseWeek();
        await page.unrouteAll({ behavior: 'wait' });
        await page.clock.resume();
      });

      test('opens no Shift', async () => {
        await expect(editShift()).toHaveCount(0, { timeout: 300 });
      });

      test('still shows the Week being left', async () => {
        await expect(page.getByRole('heading', { name: weekHeadingName(listedWeek) })).toBeVisible();
      });
    });
  });

  test.describe("when the Owner goes Back after closing another Department's Shift", () => {
    test.beforeAll(async () => {
      const shownWeek = addDays(week, 105);
      await threeRequests(shownWeek);
      await page.goto(`/venues/${venueId}/rota/${shownWeek}`);
      await fold(3).click();
      await names().filter({ hasText: 'Kim Lee' }).click();
      await editShift().waitFor();
      await page.keyboard.press('Escape');
      await editShift().waitFor({ state: 'hidden' });
      await page.goBack();
      await page.getByRole('button', { name: /Edit Sam Jones's Shift/ }).waitFor();
    });

    test('keeps the focus on the request', async () => {
      await expect(names().filter({ hasText: 'Kim Lee' })).toBeFocused();
    });
  });

  test.describe('when the Owner goes Back to another Week with requests', () => {
    let earlierWeek: string;

    test.beforeAll(async () => {
      earlierWeek = addDays(week, 112);
      await threeRequests(earlierWeek);
      await threeRequests(addDays(earlierWeek, 7));
      await page.goto(`/venues/${venueId}/rota/${earlierWeek}`);
      await fold(3).waitFor();
      await goToWeek(page, { link: 'Next Week', weekStart: addDays(earlierWeek, 7) });
      await fold(3).focus();
      await page.goBack();
      await page.getByRole('heading', { name: weekHeadingName(earlierWeek) }).waitFor();
    });

    test('moves the focus to the requests of that Week', async () => {
      await expect(fold(3)).toBeFocused();
    });
  });

  test('lists two requests with no fold', async ({ browserName }, testInfo) => {
    const twoWeek = addDays(week, 42);
    const asks = await threeRequests(twoWeek);
    await asks.takeBacks.alex();
    await page.goto(`/venues/${venueId}/rota/${twoWeek}`);
    await expect(needsCover()).toContainText('2 Shifts need cover');
    await expect(requests()).toHaveText([`Sam Jones, Bar, ${formatLocalDate(twoWeek)}`, /^Kim Lee, Kitchen/]);
    await expect(needsCover()).not.toContainText('Tap to see');
    await screenshotStep(page, { browserName, testInfo, name: 'two-390' });
  });

  test('folds with words for a mouse at computer width', async ({ browserName }, testInfo) => {
    const computerWeek = addDays(week, 49);
    await threeRequests(computerWeek);
    await resizeWindow(page, { width: 1280, height: 800 });
    await page.goto(`/venues/${venueId}/rota/${computerWeek}`);
    const line = needsCover().getByRole('button', { name: /^3 Shifts need cover/ });
    await expect(line).toHaveAccessibleName('3 Shifts need cover Show all');
    await screenshotStep(page, { browserName, testInfo, name: 'folded-1280' });
    await line.click();
    await expect(line).toHaveAccessibleName('3 Shifts need cover Hide');
    await expect(names()).toHaveCount(3);
    await screenshotStep(page, { browserName, testInfo, name: 'open-1280' });
  });

  async function askedByAStaffMemberNewToThePage(weekStart: string, name: string) {
    const added = await addStaffMember(owner, venueId, { name, roleId: floorId });
    const shift = await addShift(
      owner,
      { id: venueId, timeZone },
      { ...times, staffMemberId: added.id, date: weekStart },
    );
    await publishWeek(owner, { venueId, weekStart });
    const staffLink = await staffLinkOf(owner, { venueId, staffMemberId: added.id });
    await askForCoverAsStaffMember(owner, { staffLink, shiftId: shift.id });
    await fastForwardOnceApiIsIdle(page, 30_000);
  }

  async function openDraftWeek(weekStart: string) {
    await weekOfShifts(weekStart, { isBarPublished: false });
    await publishWeek(owner, { venueId, weekStart, departmentName: 'Kitchen' });
    await page.goto(`/venues/${venueId}/rota/${weekStart}`);
    await expect(page.getByRole('table', { name: 'Rota' })).toBeVisible();
  }

  test('shows Someone for a name it cannot find, and asks for the Staff Members only once', async () => {
    const goneWeek = addDays(week, 56);
    const staffMembers = `**/venues/${venueId}/staff-members`;
    let asked = 0;
    await openDraftWeek(goneWeek);
    await page.route(staffMembers, (route) => {
      asked += 1;
      return route.fulfill({ json: [] });
    });
    await askedByAStaffMemberNewToThePage(goneWeek, 'Gus Hall');
    await expect(requests()).toHaveText([`Someone needs cover in Bar on ${formatLocalDate(goneWeek)}`]);
    await expect.poll(() => asked).toBe(1);
    await fastForwardOnceApiIsIdle(page, 30_000);
    await fastForwardOnceApiIsIdle(page, 0);
    expect(asked).toBe(1);
    await page.unroute(staffMembers);
  });

  test('asks for the Staff Members again after that fails, until it has them', async () => {
    const failedWeek = addDays(week, 84);
    const staffMembers = `**/venues/${venueId}/staff-members`;
    let failures = 0;
    await openDraftWeek(failedWeek);
    await page.route(staffMembers, (route) => {
      failures += 1;
      return route.fulfill({ status: 503, json: { code: 'internal_error' } });
    });
    await askedByAStaffMemberNewToThePage(failedWeek, 'Ira Stone');
    await expect.poll(() => failures, { timeout: 20_000 }).toBe(4);
    await expect(requests()).toHaveText([`Someone needs cover in Bar on ${formatLocalDate(failedWeek)}`]);
    await page.unroute(staffMembers);
    await fastForwardOnceApiIsIdle(page, 30_000);
    await expect(requests()).toHaveText([`Ira Stone needs cover in Bar on ${formatLocalDate(failedWeek)}`]);
  });

  test('names a Staff Member and a Department added elsewhere while the page is open', async () => {
    const newWeek = addDays(week, 63);
    await weekOfShifts(newWeek);
    await page.goto(`/venues/${venueId}/rota/${newWeek}`);
    await expect(page.getByRole('table', { name: 'Rota' })).toBeVisible();
    await addDepartment(owner, venueId, { name: 'Garden' });
    const host = await addRoleToDepartment(owner, { venueId, name: 'Host', departmentName: 'Garden' });
    const jo = await addStaffMember(owner, venueId, { name: 'Jo Park', roleId: host.id });
    const shift = await addShift(
      owner,
      { id: venueId, timeZone },
      { ...times, staffMemberId: jo.id, date: newWeek, departmentName: 'Garden' },
    );
    await publishWeek(owner, { venueId, weekStart: newWeek, departmentName: 'Garden' });
    const josLink = await staffLinkOf(owner, { venueId, staffMemberId: jo.id });
    await askForCoverAsStaffMember(owner, { staffLink: josLink, shiftId: shift.id });
    await fastForwardOnceApiIsIdle(page, 30_000);
    await expect(requests()).toHaveText([`Jo Park needs cover in Garden on ${formatLocalDate(newWeek)}`]);
  });

  test.describe('when a request is tapped while a Draft Department loads', () => {
    let releaseDepartment: () => void;

    test.beforeAll(async () => {
      const shownWeek = addDays(week, 133);
      await threeRequests(shownWeek);
      const cellar = await addDepartment(owner, venueId, { name: 'Cellar' });
      const { promise: departmentHeld, resolve }: PromiseWithResolvers<void> = Promise.withResolvers();
      releaseDepartment = resolve;
      await resizeWindow(page, { width: 390, height: 844 });
      await page.goto(`/venues/${venueId}/rota/${shownWeek}`);
      await fold(3).click();
      await settledBox(names().last());
      await page.route(`**/departments/${cellar.id}/rotas/${shownWeek}`, async (route) => {
        await departmentHeld;
        await route.continue();
      });
      await pauseClockWhereItIs(page);
      await page.getByRole('combobox', { name: 'Department' }).selectOption(cellar.id);
      await names().filter({ hasText: 'Kim Lee' }).click();
      await page.clock.resume();
    });

    test.afterAll(async () => {
      releaseDepartment();
      await page.unrouteAll({ behavior: 'wait' });
    });

    test('opens its Shift', async () => {
      await expect(editShift()).toContainText('Kim Lee');
    });
  });
});
