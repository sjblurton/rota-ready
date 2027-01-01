import { addDays, apiErrorCode, formatLocalDate } from '@rota-ready/shared';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { fastForwardOnceApiIsIdle, screenshotStep } from '../journey-page';
import { resizeWindow } from '../resize-window';
import {
  addDepartment,
  addRoleToDepartment,
  addShift,
  addStaffMember,
  askForCoverAsStaffMember,
  publishWeek,
  staffLinkOf,
} from '../seed';
import { setUpNeedsCover, timeZone, times, type NeedsCoverVenue } from './setup';

const computer = { width: 1280, height: 800 };
const refreshMs = 30_000;

let venue: NeedsCoverVenue;
let page: Page;
let needsCover: Locator;
let requests: Locator;
let editShift: Locator;

test.beforeAll(async ({ browser, baseURL }) => {
  venue = await setUpNeedsCover(browser, baseURL);
  page = venue.page;
  await resizeWindow(page, computer);
  needsCover = page.getByRole('region', { name: 'Needs cover' });
  requests = needsCover.getByRole('button');
  editShift = page.getByRole('dialog', { name: 'Edit Shift' });
});

test.afterEach(async ({ browserName }, testInfo) => {
  await screenshotStep(page, { browserName, testInfo });
});

test.afterAll(async () => {
  await page.close();
  await venue.owner.api.dispose();
});

test.describe.serial('when a Department is Published elsewhere while the page is open', () => {
  let week: string;
  let kimAsks: () => Promise<void>;

  test.beforeAll(async () => {
    week = venue.firstWeek;
    ({ kimAsks } = await venue.weekOfShifts(week));
    await page.goto(`/venues/${venue.venueId}/rota/${week}`);
    await expect(page.getByRole('table', { name: 'Rota' })).toBeVisible();
  });

  test('there is no message before then', async () => {
    await expect(needsCover).toHaveCount(0);
  });

  test('its request appears at the next refresh', async () => {
    await publishWeek(venue.owner, { venueId: venue.venueId, weekStart: week, departmentName: 'Kitchen' });
    await kimAsks();
    await fastForwardOnceApiIsIdle(page, refreshMs);
    await expect(requests).toHaveText([`Kim Lee needs cover in Kitchen on ${formatLocalDate(addDays(week, 1))}`]);
  });
});

test.describe.serial("when another Department's Rota first fails to load", () => {
  let week: string;
  let kitchenRota: string;

  test.beforeAll(async () => {
    week = addDays(venue.firstWeek, 7);
    const kitchen = await venue.weekOfShifts(week);
    await publishWeek(venue.owner, { venueId: venue.venueId, weekStart: week, departmentName: 'Kitchen' });
    await kitchen.kimAsks();
    kitchenRota = `**/departments/${venue.kitchenId}/rotas/${week}`;
    let failures = 0;
    await page.route(kitchenRota, (route) => {
      failures += 1;
      return route.fulfill({ status: 503, json: { code: apiErrorCode.internal_error } });
    });
    await page.goto(`/venues/${venue.venueId}/rota/${week}`);
    await expect.poll(() => failures, { timeout: 20_000 }).toBe(4);
    await expect(page.getByRole('table', { name: 'Rota' })).toBeVisible();
  });

  test.afterAll(async () => {
    await page.unrouteAll({ behavior: 'wait' });
  });

  test('there is no message while it fails', async () => {
    await expect(needsCover).toHaveCount(0);
  });

  test('the request shows once the Rota loads', async () => {
    await page.unroute(kitchenRota);
    await fastForwardOnceApiIsIdle(page, refreshMs);
    await expect(requests).toHaveText([`Kim Lee needs cover in Kitchen on ${formatLocalDate(addDays(week, 1))}`]);
  });
});

test.describe.serial('when a refresh takes the request away while Edit Shift is open', () => {
  let kimTakesBack: () => Promise<void>;

  test.beforeAll(async () => {
    const week = addDays(venue.firstWeek, 14);
    const kitchen = await venue.weekOfShifts(week);
    kimTakesBack = kitchen.kimTakesBack;
    await publishWeek(venue.owner, { venueId: venue.venueId, weekStart: week, departmentName: 'Kitchen' });
    await kitchen.kimAsks();
    await page.goto(`/venues/${venue.venueId}/rota/${week}`);
    await requests.filter({ hasText: 'Kim Lee' }).click();
    await editShift.getByLabel('Notes (optional)').fill('Ask Alex first');
  });

  test('Edit Shift says it needs cover', async () => {
    await expect(editShift).toContainText('Needs cover');
  });

  test('the refresh takes those words away', async () => {
    await kimTakesBack();
    await fastForwardOnceApiIsIdle(page, refreshMs);
    await expect(editShift).not.toContainText('Needs cover');
  });

  test('what was typed is kept', async () => {
    await expect(editShift.getByLabel('Notes (optional)')).toHaveValue('Ask Alex first');
  });
});

test.describe.serial('when a status check from before Publish answers after it', () => {
  let barTab: Locator;
  let answerLate: (() => Promise<void>) | undefined;

  test.beforeAll(async () => {
    const week = addDays(venue.firstWeek, 21);
    await venue.weekOfShifts(week, { isBarPublished: false });
    await page.goto(`/venues/${venue.venueId}/rota/${week}`);
    barTab = page.getByRole('tab', { name: /^Bar/ });
    await expect(barTab).toContainText('Draft');
    await page.route(
      `**/rotas/${week}/statuses`,
      async (route) => {
        const answeredBeforePublish = await route.fetch();
        answerLate = () => route.fulfill({ response: answeredBeforePublish });
      },
      { times: 1 },
    );
    await fastForwardOnceApiIsIdle(page, refreshMs);
    await expect.poll(() => answerLate).toBeDefined();
    await page.getByRole('button', { name: 'Publish' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Publish' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Done' }).click();
  });

  test.afterAll(async () => {
    await page.unrouteAll({ behavior: 'wait' });
  });

  test('the tab says Published after Publish', async () => {
    await expect(barTab).toContainText('Published');
  });

  test('the late answer leaves it Published', async () => {
    await answerLate?.();
    await fastForwardOnceApiIsIdle(page, 0);
    await expect(barTab).toContainText('Published');
  });
});

test.describe.serial('when a Staff Member and a Department are added elsewhere while the page is open', () => {
  let week: string;

  test.beforeAll(async () => {
    week = addDays(venue.firstWeek, 28);
    await venue.weekOfShifts(week);
    await page.goto(`/venues/${venue.venueId}/rota/${week}`);
    await expect(page.getByRole('table', { name: 'Rota' })).toBeVisible();
    await askForCoverFromANewDepartment(week);
  });

  test("the next refresh shows the new Department's request", async () => {
    await fastForwardOnceApiIsIdle(page, refreshMs);
    await expect(requests).toHaveText([new RegExp(`needs cover in Garden on ${formatLocalDate(week)}$`)]);
  });

  test('the request names the new Staff Member', async () => {
    await expect(requests).toHaveText([/^Jo Park /]);
  });
});

async function askForCoverFromANewDepartment(weekStart: string) {
  const { owner, venueId } = venue;
  await addDepartment(owner, venueId, { name: 'Garden' });
  const host = await addRoleToDepartment(owner, { venueId, name: 'Host', departmentName: 'Garden' });
  const jo = await addStaffMember(owner, venueId, { name: 'Jo Park', roleId: host.id });
  const shift = await addShift(
    owner,
    { id: venueId, timeZone },
    { ...times, staffMemberId: jo.id, date: weekStart, departmentName: 'Garden' },
  );
  await publishWeek(owner, { venueId, weekStart, departmentName: 'Garden' });
  const staffLink = await staffLinkOf(owner, { venueId, staffMemberId: jo.id });
  await askForCoverAsStaffMember(owner, { staffLink, shiftId: shift.id });
}
