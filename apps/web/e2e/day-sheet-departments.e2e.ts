import { addDays, formatLocalDate } from '@rota-ready/shared';
import { expect, test, type Page } from '@playwright/test';
import { openJourneyPage, pickTime, screenshotCloseUp, screenshotStep } from './journey-page';
import {
  addDepartment,
  addRole,
  addRoleToDepartment,
  addShift,
  addStaffMember,
  createVenue,
  logIn,
  setDepartmentHours,
  setStaffMemberRoles,
  signUpOwner,
  thisWeekShownTo,
  type Owner,
} from './seed';

const venueName = 'The Plough';
const timeZone = 'Europe/London';
const computer = { width: 1280, height: 800 };
const phone = { width: 390, height: 844 };
const MONDAY = 0;
const TUESDAY = 1;
const WEDNESDAY = 2;
const EVERY_DAY = [1, 2, 3, 4, 5, 6, 7];

test.describe.serial("The day sheet's Shifts in other Departments", () => {
  let page: Page;
  let owner: Owner;
  let week: string;
  let rotaPath: string;
  let venueRef: { id: string; timeZone: string };
  let joId: string;
  let bartenderId: string;

  function sheetOf(shown: Page, offset: number) {
    return shown.getByRole('dialog', { name: formatLocalDate(addDays(week, offset)) });
  }

  function rowIn(
    shown: Page,
    { list, name, offset }: { list: 'Working' | 'Not working'; name: string; offset: number },
  ) {
    return sheetOf(shown, offset)
      .getByRole('list', { name: list, exact: true })
      .getByRole('listitem')
      .filter({ hasText: name });
  }

  function addDialog() {
    return page.getByRole('dialog', { name: 'Add a Shift' });
  }

  async function openSheetOf(shown: Page, offset: number) {
    await shown.goto(rotaPath);
    await shown
      .getByRole('columnheader')
      .filter({ hasText: formatLocalDate(addDays(week, offset)) })
      .getByRole('button')
      .click();
    await expect(sheetOf(shown, offset)).toBeVisible();
  }

  async function addFor(name: string, offset: number) {
    const day = formatLocalDate(addDays(week, offset));
    await sheetOf(page, offset)
      .getByRole('button', { name: `Add Shift for ${name}, ${day}` })
      .click();
  }

  async function chooseTimes(start: string, end: string) {
    await pickTime(addDialog(), 'Start', start);
    await pickTime(addDialog(), 'End', end);
    await addDialog().getByRole('button', { name: 'Add Shift' }).click();
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone });
    const venueId = venue.id;
    const chef = await addRole(owner, { venueId, name: 'Chef' });
    await addDepartment(owner, venueId, { name: 'Bar', currentDepartmentName: 'Kitchen' });
    const bartender = await addRoleToDepartment(owner, { venueId, name: 'Bartender', departmentName: 'Bar' });
    await setDepartmentHours(owner, {
      venueId,
      departmentName: 'Bar',
      hours: { weekdays: EVERY_DAY, periods: [{ opensAt: '12:00', closesAt: '23:00' }], closeDownMinutes: 30 },
    });
    const addCrossTrained = async (name: string) => {
      const staffMember = await addStaffMember(owner, venueId, { name, roleId: chef.id });
      await setStaffMemberRoles(owner, {
        venueId,
        staffMemberId: staffMember.id,
        roles: { usualRoleId: chef.id, roleIds: [chef.id, bartender.id] },
      });
      return staffMember;
    };
    const sam = await addCrossTrained('Sam Jones');
    const jo = await addCrossTrained('Jo Bloggs');
    page = await openJourneyPage(browser, { viewport: computer });
    await logIn(page, owner, venueName);
    week = addDays(await thisWeekShownTo(page, venueId), 7);
    rotaPath = `/venues/${venueId}/rota/${week}`;
    venueRef = { id: venueId, timeZone };
    joId = jo.id;
    bartenderId = bartender.id;
    const monday = addDays(week, MONDAY);
    await addShift(owner, venueRef, { staffMemberId: sam.id, date: monday, startTime: '11:00', endTime: '15:00' });
    await addShift(owner, venueRef, {
      staffMemberId: sam.id,
      date: monday,
      startTime: '18:00',
      endTime: '23:30',
      roleId: bartender.id,
      untilClose: true,
    });
    await addShift(owner, venueRef, {
      staffMemberId: jo.id,
      date: addDays(week, WEDNESDAY),
      startTime: '11:00',
      endTime: '15:00',
    });
    await addShift(owner, venueRef, {
      staffMemberId: jo.id,
      date: monday,
      startTime: '17:00',
      endTime: '22:00',
      roleId: bartender.id,
    });
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo, viewportOnly: true });
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test("shows the Bar's name and times under a Kitchen Shift and in Not working", async ({ browserName }, testInfo) => {
    await openSheetOf(page, MONDAY);
    const sam = rowIn(page, { list: 'Working', name: 'Sam Jones', offset: MONDAY });
    await expect(sam).toContainText('Chef, 11:00–15:00');
    await expect(sam).toContainText('Working in Bar, 18:00–close');
    await expect(rowIn(page, { list: 'Not working', name: 'Jo Bloggs', offset: MONDAY })).toContainText(
      'Working in Bar, 17:00–22:00',
    );
    await expect(sheetOf(page, MONDAY)).not.toContainText('Bartender');
    await screenshotCloseUp(sheetOf(page, MONDAY), { name: 'sheet', browserName, testInfo });
  });

  test('still marks the Bar Shift as taken in Add a Shift, then adds one that does not overlap', async () => {
    await addFor('Jo Bloggs', MONDAY);
    await expect(addDialog()).toContainText('Already working 17:00 to 22:00');
    await pickTime(addDialog(), 'Start', '16:00');
    await expect(addDialog().getByLabel('End hour').locator('option[value="20"]')).toBeDisabled();
    await chooseTimes('11:00', '15:00');
    await expect(addDialog()).toHaveCount(0);
    const jo = rowIn(page, { list: 'Working', name: 'Jo Bloggs', offset: MONDAY });
    await expect(jo).toContainText('Chef, 11:00–15:00');
    await expect(jo).toContainText('Working in Bar, 17:00–22:00');
  });

  test('still refuses an overlap with a Bar Shift saved after Add a Shift opened', async () => {
    await openSheetOf(page, TUESDAY);
    await addFor('Jo Bloggs', TUESDAY);
    await expect(addDialog().getByLabel('Start hour')).toBeVisible();
    await addShift(owner, venueRef, {
      staffMemberId: joId,
      date: addDays(week, TUESDAY),
      startTime: '17:00',
      endTime: '22:00',
      roleId: bartenderId,
    });
    await chooseTimes('16:00', '20:00');
    await expect(addDialog()).toContainText('This Staff Member already has a Shift in Bar at that time');
  });

  test('shows the same on a phone', async ({ browser, browserName }, testInfo) => {
    const onPhone = await openJourneyPage(browser, { viewport: phone, hasTouch: true, isMobile: true });
    await logIn(onPhone, owner, venueName);
    await openSheetOf(onPhone, MONDAY);
    await expect(rowIn(onPhone, { list: 'Working', name: 'Sam Jones', offset: MONDAY })).toContainText(
      'Working in Bar, 18:00–close',
    );
    await screenshotCloseUp(sheetOf(onPhone, MONDAY), { name: 'sheet-phone', browserName, testInfo });
    await onPhone.close();
  });
});
