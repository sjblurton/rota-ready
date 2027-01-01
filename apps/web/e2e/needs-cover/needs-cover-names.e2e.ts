import { addDays, apiErrorCode, formatLocalDate, staffMemberListSchema } from '@rota-ready/shared';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { fastForwardOnceApiIsIdle, screenshotStep } from '../journey-page';
import { resizeWindow } from '../resize-window';
import { addShift, addStaffMember, askForCoverAsStaffMember, publishWeek, staffLinkOf } from '../seed';
import { setUpNeedsCover, timeZone, times, type NeedsCoverVenue } from './setup';

const computer = { width: 1280, height: 800 };
const refreshMs = 30_000;

let venue: NeedsCoverVenue;
let page: Page;
let requests: Locator;
let staffMembersUrl: string;

test.beforeAll(async ({ browser, baseURL }) => {
  venue = await setUpNeedsCover(browser, baseURL);
  page = venue.page;
  await resizeWindow(page, computer);
  staffMembersUrl = `**/venues/${venue.venueId}/staff-members`;
  requests = page.getByRole('region', { name: 'Needs cover' }).getByRole('button');
});

test.afterEach(async ({ browserName }, testInfo) => {
  await screenshotStep(page, { browserName, testInfo });
});

test.afterAll(async () => {
  await page.close();
  await venue.owner.api.dispose();
});

test.describe.serial('when a request comes from a name the page cannot find', () => {
  let week: string;
  let asked = 0;

  test.beforeAll(async () => {
    week = venue.firstWeek;
    await openDraftWeek(week);
    await page.route(staffMembersUrl, async (route) => {
      asked += 1;
      const response = await route.fetch();
      const staffMembers = staffMemberListSchema.parse(await response.json());
      await route.fulfill({ response, json: staffMembers.filter(({ name }) => name !== 'Gus Hall') });
    });
    await askedByAStaffMemberNewToThePage({ weekStart: week, name: 'Gus Hall' });
  });

  test.afterAll(async () => {
    await page.unrouteAll({ behavior: 'wait' });
  });

  test('the request says Someone', async () => {
    await fastForwardOnceApiIsIdle(page, refreshMs);
    await expect(requests).toHaveText([`Someone needs cover in Bar on ${formatLocalDate(week)}`]);
  });

  test('the Staff Members are asked for once', async () => {
    await expect.poll(() => asked).toBe(1);
  });

  test('a later refresh does not ask again', async () => {
    await fastForwardOnceApiIsIdle(page, refreshMs);
    await fastForwardOnceApiIsIdle(page, 0);
    expect(asked).toBe(1);
  });
});

test.describe.serial('when asking for the Staff Members fails', () => {
  let week: string;
  let failures = 0;

  test.beforeAll(async () => {
    week = addDays(venue.firstWeek, 7);
    await openDraftWeek(week);
    await page.route(staffMembersUrl, (route) => {
      failures += 1;
      return route.fulfill({ status: 503, json: { code: apiErrorCode.internal_error } });
    });
    await askedByAStaffMemberNewToThePage({ weekStart: week, name: 'Ira Stone' });
  });

  test.afterAll(async () => {
    await page.unrouteAll({ behavior: 'wait' });
  });

  test('the request says Someone', async () => {
    await fastForwardOnceApiIsIdle(page, refreshMs);
    await expect.poll(() => failures, { timeout: 20_000 }).toBe(4);
    await expect(requests).toHaveText([`Someone needs cover in Bar on ${formatLocalDate(week)}`]);
  });

  test('the name shows once they can be loaded', async () => {
    await page.unroute(staffMembersUrl);
    await fastForwardOnceApiIsIdle(page, refreshMs);
    await expect(requests).toHaveText([`Ira Stone needs cover in Bar on ${formatLocalDate(week)}`]);
  });
});

async function openDraftWeek(weekStart: string) {
  await venue.weekOfShifts(weekStart, { isBarPublished: false });
  await publishWeek(venue.owner, { venueId: venue.venueId, weekStart, departmentName: 'Kitchen' });
  await page.goto(`/venues/${venue.venueId}/rota/${weekStart}`);
  await expect(page.getByRole('table', { name: 'Rota' })).toBeVisible();
}

type AskedByAStaffMemberNewToThePageArguments = { weekStart: string; name: string };

async function askedByAStaffMemberNewToThePage({ weekStart, name }: AskedByAStaffMemberNewToThePageArguments) {
  const { owner, venueId, floorId } = venue;
  const added = await addStaffMember(owner, venueId, { name, roleId: floorId });
  const shift = await addShift(
    owner,
    { id: venueId, timeZone },
    { ...times, staffMemberId: added.id, date: weekStart },
  );
  await publishWeek(owner, { venueId, weekStart });
  const staffLink = await staffLinkOf(owner, { venueId, staffMemberId: added.id });
  await askForCoverAsStaffMember(owner, { staffLink, shiftId: shift.id });
}
