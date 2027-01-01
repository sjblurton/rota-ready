import { addDays, formatLocalDate, plan } from '@rota-ready/shared';
import { expect, test, type Browser } from '@playwright/test';
import { openPageIn, screenshotCloseUp, screenshotStep, waitForAnimations } from './journey-page';
import {
  addRole,
  addShift,
  addShiftNeed,
  addStaffMember,
  addUnavailableDate,
  askForCoverAsStaffMember,
  changeShift,
  createVenue,
  deleteShift,
  firstDepartmentPath,
  logIn,
  markSeenAsStaffMember,
  publishWeek,
  putVenueOnPlan,
  signUpOwner,
  staffLinkOf,
  thisWeekShownTo,
  type Owner,
} from './seed';

const timeZone = 'Europe/London';
const smallPhone = { width: 320, height: 720 };
const MONDAY = 0;
const SATURDAY = 5;

test.describe.serial("when the Owner opens Saturday's list of a published Week on a 320 px phone", () => {
  let opened: Awaited<ReturnType<typeof openPhone>>;

  test.beforeAll(async ({ browser, baseURL }) => {
    opened = await openPhone({ browser, baseURL, venueName: 'The Wheatsheaf' });
    const { owner, page, venueId, week, role } = opened;
    const venue = { id: venueId, timeZone };
    const saturday = addDays(week, SATURDAY);

    const grace = await staffMemberWithShift({ owner, venue, roleId: role.id, name: 'Grace Lee', date: saturday });
    const sam = await staffMemberWithShift({ owner, venue, roleId: role.id, name: 'Sam Jones', date: saturday });
    const ivy = await staffMemberWithShift({
      owner,
      venue,
      roleId: role.id,
      name: 'Ivy Cole',
      date: saturday,
      notes: 'Deliveries',
    });
    const noah = await staffMemberWithShift({ owner, venue, roleId: role.id, name: 'Noah Reed', date: saturday });
    const omar = await staffMemberWithShift({ owner, venue, roleId: role.id, name: 'Omar Shah', date: saturday });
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
    await deleteShift(owner, { venueId, shift: noah.shift });
    const rowPath = `${await firstDepartmentPath(owner, venueId)}/rotas/${week}/rows/${omar.staffMember.id}`;
    expect((await owner.api.delete(rowPath)).status()).toBe(204);

    await page.goto(`/venues/${venueId}/rota/${week}`);
    await page.getByRole('table', { name: 'Rota' }).getByRole('columnheader').nth(SATURDAY).getByRole('button').click();
    await waitForAnimations(page.getByRole('dialog', { name: formatLocalDate(saturday) }));
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(opened.page, { browserName, testInfo, viewportOnly: true });
  });

  test.afterAll(async () => {
    await opened.close();
  });

  test('says that a Shift needs cover', async ({ browserName }, testInfo) => {
    await expect(opened.page.getByRole('list', { name: /^Marks on Grace Lee's Shift/ })).toHaveText('Needs cover');
    await screenshotCloseUp(opened.page.getByRole('dialog'), { name: 'sheet', browserName, testInfo });
  });

  test('says that a Shift has been seen', async () => {
    await expect(opened.page.getByRole('list', { name: /^Marks on Sam Jones's Shift/ })).toHaveText('Seen');
  });

  test('says that a Shift is not seen yet', async () => {
    await expect(
      opened.page.getByRole('list', { name: /^Marks on Ivy Cole's Shift/ }).getByText('Not seen yet'),
    ).toBeVisible();
  });

  test('says that a change is not sent to staff yet', async () => {
    await expect(
      opened.page.getByRole('list', { name: /^Marks on Ivy Cole's Shift/ }).getByText('Not sent to staff yet'),
    ).toBeVisible();
  });

  test('says that a Shift has a note', async () => {
    await expect(
      opened.page.getByRole('list', { name: /^Marks on Ivy Cole's Shift/ }).getByText('Has a note'),
    ).toBeVisible();
  });

  test('shows the Rest badge the Rota shows by a name', async () => {
    const row = opened.page
      .getByRole('list', { name: 'Working', exact: true })
      .getByRole('listitem')
      .filter({ hasText: 'Sam Jones' });
    await expect(row.getByText('Rest', { exact: true })).toBeVisible();
  });

  test('shows no Rest badge by a name the Rota has none by', async () => {
    const row = opened.page
      .getByRole('list', { name: 'Working', exact: true })
      .getByRole('listitem')
      .filter({ hasText: 'Grace Lee' });
    await expect(row.getByText('Rest', { exact: true })).toHaveCount(0);
  });

  test("shows a removed Shift's times as Removed", async ({ browserName }, testInfo) => {
    const row = opened.page
      .getByRole('list', { name: 'Not working', exact: true })
      .getByRole('listitem')
      .filter({ hasText: 'Noah Reed' });
    await expect(row).toContainText('11:00–19:00Removed');
    await screenshotCloseUp(row, { name: 'removed', browserName, testInfo });
  });

  test('says that a removed Shift is not sent to staff yet', async () => {
    const row = opened.page
      .getByRole('list', { name: 'Not working', exact: true })
      .getByRole('listitem')
      .filter({ hasText: 'Noah Reed' });
    await expect(row.getByText('Not sent to staff yet')).toBeVisible();
  });

  test('does not count a removed Shift as working', async () => {
    await expect(opened.page.getByRole('dialog').getByText('3 working')).toBeVisible();
  });

  test('says that someone is Removed from Rota', async () => {
    const row = opened.page
      .getByRole('list', { name: 'Not working', exact: true })
      .getByRole('listitem')
      .filter({ hasText: 'Omar Shah' });
    await expect(row).toContainText('Removed from Rota');
  });

  test('shows the removed Shift of someone removed from the Rota', async () => {
    const row = opened.page
      .getByRole('list', { name: 'Not working', exact: true })
      .getByRole('listitem')
      .filter({ hasText: 'Omar Shah' });
    await expect(row).toContainText('11:00–19:00');
  });

  test('offers no Add for someone removed from the Rota', async () => {
    await expect(opened.page.getByRole('button', { name: /^Add Shift for Omar Shah/ })).toHaveCount(0);
  });

  test('fits the screen', async () => {
    const overflow = await opened.page
      .getByRole('dialog')
      .evaluate((dialog) =>
        Math.max(...[...dialog.querySelectorAll('li, button')].map((each) => each.getBoundingClientRect().right)),
      );
    expect(overflow).toBeLessThanOrEqual(smallPhone.width);
  });
});

test.describe.serial("when the Owner opens Monday's list of a drafted Week on a 320 px phone", () => {
  let opened: Awaited<ReturnType<typeof openPhone>>;

  test.beforeAll(async ({ browser, baseURL }) => {
    opened = await openPhone({ browser, baseURL, venueName: 'The Plough' });
    const { owner, page, venueId, week, role } = opened;
    await putVenueOnPlan(venueId, plan.preview);
    const noah = await addStaffMember(owner, venueId, { name: 'Noah Reed', roleId: role.id });
    const need = { roleId: role.id, weekday: 1, startTime: '09:00', endTime: '17:00', headcount: 1 };
    await addShiftNeed(owner, venueId, need);
    const draftPath = `${await firstDepartmentPath(owner, venueId)}/rotas/${week}/draft`;
    expect(await (await owner.api.post(draftPath, { data: {} })).text()).toContain('event: done');
    await addUnavailableDate(owner, { venueId, staffMemberId: noah.id, dates: { firstDate: week } });

    await page.goto(`/venues/${venueId}/rota/${week}`);
    await page.getByRole('table', { name: 'Rota' }).getByRole('columnheader').nth(MONDAY).getByRole('button').click();
    await waitForAnimations(page.getByRole('dialog', { name: formatLocalDate(week) }));
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(opened.page, { browserName, testInfo, viewportOnly: true });
  });

  test.afterAll(async () => {
    await opened.close();
  });

  test('says that a Shift has a warning', async ({ browserName }, testInfo) => {
    await expect(
      opened.page.getByRole('list', { name: /^Marks on Noah Reed's Shift/ }).getByText('Has a warning'),
    ).toBeVisible();
    await screenshotCloseUp(opened.page.getByRole('dialog'), { name: 'drafted-sheet', browserName, testInfo });
  });

  test('says that a Shift was drafted by AI', async () => {
    await expect(
      opened.page.getByRole('list', { name: /^Marks on Noah Reed's Shift/ }).getByText('Drafted by AI'),
    ).toBeVisible();
  });
});

type OpenPhoneArguments = { browser: Browser; baseURL: string | undefined; venueName: string };

async function openPhone({ browser, baseURL, venueName }: OpenPhoneArguments) {
  const owner = await signUpOwner(baseURL);
  const venueId = (await createVenue(owner, { name: venueName, timeZone })).id;
  const role = await addRole(owner, { venueId, name: 'Bar' });
  const context = await browser.newContext({
    viewport: smallPhone,
    hasTouch: true,
    isMobile: true,
    reducedMotion: 'reduce',
  });
  const page = await openPageIn(context);
  await logIn(page, owner, venueName);
  const week = addDays(await thisWeekShownTo(page, venueId), 14);
  async function close() {
    await context.close();
    await owner.api.dispose();
  }
  return { owner, page, venueId, week, role, close };
}

type StaffMemberWithShiftArguments = {
  owner: Owner;
  venue: { id: string; timeZone: string };
  roleId: string;
  name: string;
  date: string;
  notes?: string;
};

async function staffMemberWithShift({ owner, venue, roleId, name, date, notes = '' }: StaffMemberWithShiftArguments) {
  const staffMember = await addStaffMember(owner, venue.id, { name, roleId });
  const shift = await addShift(owner, venue, {
    staffMemberId: staffMember.id,
    date,
    startTime: '11:00',
    endTime: '19:00',
    notes,
  });
  return { staffMember, shift };
}
