import { addDays, formatLocalDate } from '@rota-ready/shared';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { openPageIn, screenshotCloseUp, screenshotStep, waitForAnimations } from './journey-page';
import {
  addRole,
  addShift,
  addStaffMember,
  askForCoverAsStaffMember,
  changeShift,
  createVenue,
  logIn,
  markSeenAsStaffMember,
  publishWeek,
  signUpOwner,
  staffLinkOf,
  thisWeekShownTo,
  type Owner,
} from './seed';

const venueName = 'The Wheatsheaf';
const timeZone = 'Europe/London';
const smallPhone = { width: 320, height: 720 };
const SATURDAY = 5;

test.describe.serial("when the Owner opens Saturday's list on a 320 px phone", () => {
  let context: BrowserContext;
  let page: Page;
  let owner: Owner;
  let venueId: string;
  let saturday: string;

  function sheet() {
    return page.getByRole('dialog', { name: formatLocalDate(saturday) });
  }

  function rowOf(name: string) {
    return sheet().getByRole('list', { name: 'Working', exact: true }).getByRole('listitem').filter({ hasText: name });
  }

  function marksOf(name: string) {
    return sheet()
      .getByRole('list', { name: new RegExp(`^Marks on ${name}'s Shift`) })
      .getByRole('listitem');
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    venueId = (await createVenue(owner, { name: venueName, timeZone })).id;
    const venue = { id: venueId, timeZone };
    const role = await addRole(owner, { venueId, name: 'Bar' });
    context = await browser.newContext({
      viewport: smallPhone,
      hasTouch: true,
      isMobile: true,
      reducedMotion: 'reduce',
    });
    page = await openPageIn(context);
    await logIn(page, owner, venueName);
    const week = addDays(await thisWeekShownTo(page, venueId), 14);
    saturday = addDays(week, SATURDAY);

    async function staffMemberWithShift(name: string, date: string, notes = '') {
      const staffMember = await addStaffMember(owner, venueId, { name, roleId: role.id });
      const shift = await addShift(owner, venue, {
        staffMemberId: staffMember.id,
        date,
        startTime: '11:00',
        endTime: '19:00',
        notes,
      });
      return { staffMember, shift };
    }

    const grace = await staffMemberWithShift('Grace Lee', saturday);
    const sam = await staffMemberWithShift('Sam Jones', saturday);
    const ivy = await staffMemberWithShift('Ivy Cole', saturday, 'Deliveries');
    for (const offset of [0, 1, 2, 3, 4, 6]) {
      await addShift(owner, venue, {
        staffMemberId: sam.staffMember.id,
        date: addDays(week, offset),
        startTime: '11:00',
        endTime: '19:00',
      });
    }
    await publishWeek(owner, { venueId, weekStart: week });
    await askForCoverAsStaffMember(owner, {
      staffLink: await staffLinkOf(owner, { venueId, staffMemberId: grace.staffMember.id }),
      shiftId: grace.shift.id,
      reason: 'Family wedding',
    });
    await markSeenAsStaffMember(owner, {
      staffLink: await staffLinkOf(owner, { venueId, staffMemberId: sam.staffMember.id }),
      shiftId: sam.shift.id,
    });
    await changeShift(owner, {
      venueId,
      shift: ivy.shift,
      changes: { endsAt: new Date(Date.parse(ivy.shift.endsAt) + 60 * 60 * 1000).toISOString() },
    });
    await page.goto(`/venues/${venueId}/rota/${week}`);
    await page.getByRole('table', { name: 'Rota' }).getByRole('columnheader').nth(SATURDAY).getByRole('button').click();
    await expect(sheet()).toBeVisible();
    await waitForAnimations(sheet());
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo, viewportOnly: true });
  });

  test.afterAll(async () => {
    await context.close();
    await owner.api.dispose();
  });

  test('says that a Shift needs cover', async ({ browserName }, testInfo) => {
    await expect(marksOf('Grace Lee')).toHaveText(['Needs cover']);
    await screenshotCloseUp(sheet(), { name: 'sheet', browserName, testInfo });
  });

  test('says that a Shift has been seen', async () => {
    await expect(marksOf('Sam Jones')).toHaveText(['Seen']);
  });

  test('lists every other mark on a Shift', async () => {
    await expect(marksOf('Ivy Cole')).toHaveText(['Not seen yet', 'Not sent to staff yet', 'Has a note']);
  });

  test('shows the Rest badge the Rota shows by a name', async () => {
    await expect(rowOf('Sam Jones').getByText('Rest', { exact: true })).toBeVisible();
  });

  test('fits the screen', async () => {
    const overflow = await sheet().evaluate((dialog) =>
      Math.max(...[...dialog.querySelectorAll('li, button')].map((each) => each.getBoundingClientRect().right)),
    );
    expect(overflow).toBeLessThanOrEqual(smallPhone.width);
  });
});
