import { addDays } from '@rota-ready/shared';
import { expect, type Browser, type Locator } from '@playwright/test';
import { openJourneyPage, phoneOptions } from '../journey-page';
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
} from '../seed';

const venueName = 'The Black Swan';
export const timeZone = 'Europe/London';
export const times = { startTime: '12:00', endTime: '18:00' };

export type NeedsCoverVenue = Awaited<ReturnType<typeof setUpNeedsCover>>;

export async function setUpNeedsCover(browser: Browser, baseURL: string | undefined) {
  const owner = await signUpOwner(baseURL);
  const venue = await createVenue(owner, { name: venueName, timeZone });
  const venueId = venue.id;
  const floor = await addRole(owner, { venueId, name: 'Floor' });
  const kitchen = await addDepartment(owner, venueId, { name: 'Kitchen', currentDepartmentName: 'Bar' });
  const chef = await addRoleToDepartment(owner, { venueId, name: 'Chef', departmentName: 'Kitchen' });
  const sam = await addStaffMember(owner, venueId, { name: 'Sam Jones', roleId: floor.id });
  const alex = await addStaffMember(owner, venueId, { name: 'Alex Green', roleId: floor.id });
  const kim = await addStaffMember(owner, venueId, { name: 'Kim Lee', roleId: chef.id });
  const samsLink = await staffLinkOf(owner, { venueId, staffMemberId: sam.id });
  const alexsLink = await staffLinkOf(owner, { venueId, staffMemberId: alex.id });
  const kimsLink = await staffLinkOf(owner, { venueId, staffMemberId: kim.id });
  const page = await openJourneyPage(browser, phoneOptions(browser));
  await logIn(page, owner, venueName);
  const firstWeek = addDays(await thisWeekShownTo(page, venueId), 14);

  async function publishBoth(weekStart: string) {
    await publishWeek(owner, { venueId, weekStart });
    await publishWeek(owner, { venueId, weekStart, departmentName: 'Kitchen' });
  }

  async function publishedPair(weekStart: string) {
    const samsShift = await addShift(owner, venue, { ...times, staffMemberId: sam.id, date: weekStart });
    const kimsShift = await addShift(owner, venue, {
      ...times,
      staffMemberId: kim.id,
      date: addDays(weekStart, 1),
      departmentName: 'Kitchen',
    });
    await publishBoth(weekStart);
    return {
      samAsks: () => askForCoverAsStaffMember(owner, { staffLink: samsLink, shiftId: samsShift.id, reason: 'Dentist' }),
      kimAsks: () => askForCoverAsStaffMember(owner, { staffLink: kimsLink, shiftId: kimsShift.id }),
    };
  }

  async function threeRequests(weekStart: string) {
    const samsShift = await addShift(owner, venue, { ...times, staffMemberId: sam.id, date: weekStart });
    const kimsShift = await addShift(owner, venue, {
      ...times,
      staffMemberId: kim.id,
      date: addDays(weekStart, 1),
      departmentName: 'Kitchen',
    });
    const alexsShift = await addShift(owner, venue, { ...times, staffMemberId: alex.id, date: addDays(weekStart, 2) });
    await publishBoth(weekStart);
    const samAsked = { staffLink: samsLink, shiftId: samsShift.id };
    const kimAsked = { staffLink: kimsLink, shiftId: kimsShift.id };
    const alexAsked = { staffLink: alexsLink, shiftId: alexsShift.id };
    for (const asked of [samAsked, kimAsked, alexAsked]) {
      await askForCoverAsStaffMember(owner, asked);
    }
    return {
      samTakesBack: () => takeBackCoverAsStaffMember(owner, samAsked),
      kimTakesBack: () => takeBackCoverAsStaffMember(owner, kimAsked),
      alexTakesBack: () => takeBackCoverAsStaffMember(owner, alexAsked),
    };
  }

  async function weekOfShifts(weekStart: string, { isBarPublished = true }: { isBarPublished?: boolean } = {}) {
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
  }

  return {
    page,
    owner,
    venueId,
    floorId: floor.id,
    kitchenId: kitchen.id,
    firstWeek,
    publishedPair,
    threeRequests,
    weekOfShifts,
  };
}

export async function settledBox(locator: Locator) {
  let previous = '';
  await expect
    .poll(async () => {
      const next = await locator.boundingBox();
      if (!next) {
        return false;
      }
      const isSettled = JSON.stringify(next) === previous;
      previous = JSON.stringify(next);
      return isSettled;
    })
    .toBe(true);
}
