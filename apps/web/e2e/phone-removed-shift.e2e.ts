import { addDays } from '@rota-ready/shared';
import { expect, test, type Page } from '@playwright/test';
import { openPageIn, screenshotCloseUp, screenshotStep } from './journey-page';
import {
  addRole,
  addShift,
  addStaffMember,
  createVenue,
  deleteShift,
  logIn,
  publishWeek,
  signUpOwner,
  thisWeekShownTo,
  type Owner,
} from './seed';

const venueName = 'The Wheatsheaf';
const timeZone = 'Europe/London';
const smallPhone = { width: 320, height: 720 };

test.describe.serial('when a removed Shift ended the next day, on a 320 px phone', () => {
  let page: Page;
  let owner: Owner;

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const { id: venueId } = await createVenue(owner, { name: venueName, timeZone });
    const role = await addRole(owner, { venueId, name: 'Bar staff' });
    const sam = await addStaffMember(owner, venueId, { name: 'Sam Jones', roleId: role.id, email: 'sam@example.com' });
    const context = await browser.newContext({ viewport: smallPhone, hasTouch: true, isMobile: true });
    page = await openPageIn(context);
    await logIn(page, owner, venueName);
    const week = addDays(await thisWeekShownTo(page, venueId), 14);
    const shift = await addShift(
      owner,
      { id: venueId, timeZone },
      { staffMemberId: sam.id, date: addDays(week, 5), startTime: '20:00', endTime: '02:00' },
    );
    await publishWeek(owner, { venueId, weekStart: week });
    await deleteShift(owner, { venueId, shift });
    await page.goto(`/venues/${venueId}/rota/${week}`);
  });

  test.afterAll(async () => {
    await page.context().close();
    await owner.api.dispose();
  });

  test('keeps its end time on one line', async ({ browserName }, testInfo) => {
    const removed = page.getByRole('img', { name: /^Removed Shift, 20:00/ });
    await expect(removed).toBeVisible();
    await screenshotStep(page, { browserName, testInfo, name: 'rota' });
    await screenshotCloseUp(removed, { name: 'removed-shift', browserName, testInfo });
    const start = await removed.getByText('20:00').boundingBox();
    const end = await removed.getByText('02:00').boundingBox();
    expect(end?.height).toBe(start?.height);
  });

  test('tells a screen reader that it ends the next day', async () => {
    await expect(page.getByRole('img', { name: 'Removed Shift, 20:00–02:00 (+1)' })).toBeVisible();
  });
});
