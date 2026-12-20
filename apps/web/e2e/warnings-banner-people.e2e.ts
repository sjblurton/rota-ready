import { addDays } from '@rota-ready/shared';
import { expect, test, type Page } from '@playwright/test';
import { openJourneyPage, screenshotStep } from './journey-page';
import {
  addRole,
  addShift,
  addStaffMember,
  createVenue,
  logIn,
  setStaffMemberHours,
  signUpOwner,
  thisWeekShownTo,
  type Owner,
} from './seed';

const venueName = 'The Lamb';

type ShiftArguments = {
  staffMemberId: string;
  offset: number;
  startTime: string;
  endTime: string;
};

test.describe.serial('The warnings only name people who are on the grid', () => {
  let page: Page;
  let owner: Owner;
  let venueId: string;
  let lastWeek: string;

  function banner() {
    return page.getByRole('status').filter({ hasText: /\d+ warnings?\./ });
  }

  function alexsHours() {
    return page.getByRole('table').getByRole('row', { name: 'Alex Smith' }).getByRole('cell').first();
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone: 'Europe/London' });
    venueId = venue.id;
    const bar = await addRole(owner, { venueId, name: 'Bar' });
    const sam = await addStaffMember(owner, venueId, { name: 'Sam Jones', roleId: bar.id, email: 'sam@example.com' });
    const alex = await addStaffMember(owner, venueId, {
      name: 'Alex Smith',
      roleId: bar.id,
      email: 'alex@example.com',
    });
    await addStaffMember(owner, venueId, { name: 'Bo Ng', roleId: bar.id, email: 'bo@example.com' });
    await setStaffMemberHours(owner, { venueId, staffMemberId: sam.id, hours: { targetHours: null, maximumHours: 4 } });
    await setStaffMemberHours(owner, {
      venueId,
      staffMemberId: alex.id,
      hours: { targetHours: null, maximumHours: 8 },
    });
    page = await openJourneyPage(browser);
    await logIn(page, owner, venueName);
    lastWeek = addDays(await thisWeekShownTo(page, venueId), -7);
    const shift = ({ staffMemberId, offset, startTime, endTime }: ShiftArguments) =>
      addShift(owner, venue, { staffMemberId, date: addDays(lastWeek, offset), startTime, endTime });
    await shift({ staffMemberId: sam.id, offset: 0, startTime: '14:00', endTime: '22:00' });
    await shift({ staffMemberId: sam.id, offset: 1, startTime: '06:00', endTime: '14:00' });
    await shift({ staffMemberId: alex.id, offset: 2, startTime: '09:00', endTime: '17:30' });
    await owner.api.post(`/api/venues/${venueId}/staff-members/${sam.id}/archive`);
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo });
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test("counts and lists only Alex's warning, not the archived Sam's", async () => {
    await page.goto(`/venues/${venueId}/rota/${lastWeek}`);
    await expect(banner()).toHaveText('1 warning. You can still save and Publish.');
    await expect(page.getByRole('list', { name: 'Other warnings' }).getByRole('listitem')).toHaveText([
      'Alex Smith: 8h 30m this Week, over the Maximum of 8h',
    ]);
    await expect(page.getByRole('list', { name: 'Rest warnings' })).toHaveCount(0);
  });

  test('says 30m over, not 0h 30m over', async () => {
    await expect(alexsHours()).toContainText('30m over');
    await expect(alexsHours()).not.toContainText('0h 30m');
  });
});
