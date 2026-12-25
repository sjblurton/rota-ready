import { addDays } from '@rota-ready/shared';
import { expect, type Browser } from '@playwright/test';
import { openPageIn } from '../journey-page';
import {
  addClosedSpecialDay,
  addDepartment,
  addRole,
  addShift,
  addStaffMember,
  addUnavailableDate,
  setStaffMemberRoles,
  addUnavailableEveryWeek,
  createVenue,
  logIn,
  publishWeek,
  askForCoverAsStaffMember,
  markSeenAsStaffMember,
  setStaffMemberHours,
  signUpOwner,
  staffLinkOf,
  thisWeekShownTo,
} from '../seed';

const venueName = 'The Plough';
export const timeZone = 'Europe/London';
export const minimumTapHeight = 44;
export const phone360 = { width: 360, height: 740 };
export const phone390 = { width: 390, height: 844 };
export const longNames = [
  'Alexandrina Montgomery-Fitzgerald',
  'Bartholomew Featherstonehaugh',
  'Cordelia Wolstenholme-Smythe',
  'Demetrius Papadopoulos-Whittington',
  'Evangeline Cholmondeley-Warner',
  'Fitzwilliam Beauchamp-Hargreaves',
];
const departmentNames = [
  'Kitchen',
  'Front of house and the long bar',
  'Pastry and bakery production',
  'Events and outside catering',
  'Cleaning and maintenance crew',
];

export function day(week: string, offset: number) {
  return addDays(week, offset);
}

export type PhoneRota = Awaited<ReturnType<typeof setUpPhoneRota>>;

export async function setUpPhoneRota(browser: Browser, baseURL: string | undefined) {
  const staffIds: string[] = [];
  const owner = await signUpOwner(baseURL);
  const venue = await createVenue(owner, { name: venueName, timeZone });
  const venueId = venue.id;
  const chef = await addRole(owner, { venueId, name: 'Chef' });
  await addDepartment(owner, venueId, { name: departmentNames[1] ?? '', currentDepartmentName: 'Kitchen' });
  for (const name of departmentNames.slice(2)) {
    await addDepartment(owner, venueId, { name });
  }
  for (const name of longNames) {
    staffIds.push(
      (await addStaffMember(owner, venueId, { name, roleId: chef.id, email: `${staffIds.length}@example.com` })).id,
    );
  }
  const context = await browser.newContext({
    viewport: phone390,
    hasTouch: true,
    isMobile: true,
    reducedMotion: 'reduce',
  });
  const page = await openPageIn(context);
  await page.clock.install();
  await logIn(page, owner, venueName);
  const draftWeek = addDays(await thisWeekShownTo(page, venueId), 7);
  const publishedWeek = addDays(draftWeek, 7);
  const roleWeek = addDays(draftWeek, 14);
  const pastWeek = addDays(draftWeek, -14);
  const [first = '', second = '', third = '', fourth = '', fifth = '', sixth = ''] = staffIds;
  const venue2 = { id: venueId, timeZone };
  for (const offset of [0, 1, 2, 3, 4, 5, 6]) {
    await addShift(owner, venue2, {
      staffMemberId: first,
      date: day(draftWeek, offset),
      startTime: '11:00',
      endTime: '19:00',
    });
  }
  await addShift(owner, venue2, {
    staffMemberId: second,
    date: day(draftWeek, 2),
    startTime: '08:00',
    endTime: '14:00',
  });
  await addShift(owner, venue2, {
    staffMemberId: second,
    date: day(draftWeek, 2),
    startTime: '16:00',
    endTime: '23:00',
  });
  await setStaffMemberHours(owner, {
    venueId,
    staffMemberId: first,
    hours: { targetHours: 40, maximumHours: 60 },
  });
  await setStaffMemberHours(owner, {
    venueId,
    staffMemberId: sixth,
    hours: { targetHours: 37.5, maximumHours: 47.5 },
  });
  const waiter = await addRole(owner, { venueId, name: 'Waiter' });
  await setStaffMemberRoles(owner, {
    venueId,
    staffMemberId: sixth,
    roles: { roleIds: [chef.id, waiter.id], usualRoleId: chef.id },
  });
  await addShift(owner, venue2, {
    staffMemberId: sixth,
    date: day(roleWeek, 0),
    startTime: '10:00',
    endTime: '15:00',
    roleId: waiter.id,
  });
  await setStaffMemberHours(owner, {
    venueId,
    staffMemberId: third,
    hours: { targetHours: 8, maximumHours: 10 },
  });
  await addShift(owner, venue2, {
    staffMemberId: third,
    date: day(draftWeek, 1),
    startTime: '09:00',
    endTime: '22:00',
    notes: 'Deliveries',
  });
  await addUnavailableDate(owner, { venueId, staffMemberId: fourth, dates: { firstDate: day(draftWeek, 3) } });
  await addUnavailableEveryWeek(owner, {
    venueId,
    staffMemberId: fifth,
    entry: { days: 'friday', time: 'before', endsAt: '12:00' },
  });
  await addClosedSpecialDay(owner, { venueId, date: day(draftWeek, 6) });
  const confirmedShift = await addShift(owner, venue2, {
    staffMemberId: first,
    date: day(publishedWeek, 0),
    startTime: '11:00',
    endTime: '19:00',
  });
  const askedShift = await addShift(owner, venue2, {
    staffMemberId: sixth,
    date: day(publishedWeek, 1),
    startTime: '10:00',
    endTime: '16:00',
  });
  await addShift(owner, venue2, {
    staffMemberId: second,
    date: day(publishedWeek, 2),
    startTime: '12:00',
    endTime: '18:00',
  });
  await addUnavailableDate(owner, {
    venueId,
    staffMemberId: sixth,
    dates: { firstDate: day(draftWeek, 5), note: 'Wedding' },
  });
  await addShift(owner, venue2, {
    staffMemberId: sixth,
    date: day(draftWeek, 5),
    startTime: '12:00',
    endTime: '18:00',
  });
  await addShift(owner, venue2, {
    staffMemberId: second,
    date: day(pastWeek, 0),
    startTime: '10:00',
    endTime: '12:00',
  });
  const askedWithoutReason = await addShift(owner, venue2, {
    staffMemberId: fifth,
    date: day(publishedWeek, 3),
    startTime: '11:00',
    endTime: '15:00',
  });
  await publishWeek(owner, { venueId, weekStart: pastWeek });
  await publishWeek(owner, { venueId, weekStart: publishedWeek });
  await markSeenAsStaffMember(owner, {
    staffLink: await staffLinkOf(owner, { venueId, staffMemberId: first }),
    shiftId: confirmedShift.id,
  });
  await askForCoverAsStaffMember(owner, {
    staffLink: await staffLinkOf(owner, { venueId, staffMemberId: fifth }),
    shiftId: askedWithoutReason.id,
  });
  await askForCoverAsStaffMember(owner, {
    staffLink: await staffLinkOf(owner, { venueId, staffMemberId: sixth }),
    shiftId: askedShift.id,
    reason: 'Away',
  });

  function grid() {
    return page.getByRole('table', { name: 'Rota' });
  }

  async function sidewaysScroll() {
    return page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  }

  async function openWeek(week: string) {
    await page.goto(`/venues/${venueId}/rota/${week}`);
    await expect(grid()).toBeVisible();
  }

  return {
    context,
    page,
    owner,
    venueId,
    draftWeek,
    publishedWeek,
    roleWeek,
    pastWeek,
    staffIds,
    grid,
    sidewaysScroll,
    openWeek,
  };
}
