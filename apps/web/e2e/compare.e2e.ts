import { addDays, formatLocalDate, formatYearlyDate } from '@rota-ready/shared';
import { expect, test, type Page } from '@playwright/test';
import { openJourneyPage, pickTime, screenshotCloseUp, screenshotStep } from './journey-page';
import { resizeWindow } from './resize-window';
import {
  addDepartment,
  addRole,
  addRoleToDepartment,
  addRotaRow,
  addShift,
  addStaffMember,
  addUnavailableDate,
  createVenue,
  goToWeek,
  logIn,
  publishWeek,
  setDepartmentHours,
  setStaffMemberRoles,
  signUpOwner,
  thisWeekShownTo,
  type Owner,
} from './seed';

const venueName = 'The Red Kite';
const everyDay = [1, 2, 3, 4, 5, 6, 7];
const phone = { width: 390, height: 844 };
const computer = { width: 1280, height: 800 };

function saturday(weekStart: string) {
  return formatYearlyDate(addDays(weekStart, 5));
}

test.describe.serial('Comparing the last 4 Weeks', () => {
  let page: Page;
  let owner: Owner;
  let week: string;

  function compareDialog() {
    return page.getByRole('dialog', { name: /^Last \d Weeks$/ });
  }

  function rowOf(name: string) {
    return compareDialog().getByRole('listitem').filter({ hasText: name });
  }

  function nameOf(name: string) {
    return compareDialog().getByRole('button', { name });
  }

  function weekendsOf(name: string) {
    return page.getByRole('dialog', { name });
  }

  function weekendRow(name: string, weekStart: string) {
    return weekendsOf(name)
      .getByRole('row')
      .filter({ hasText: saturday(weekStart) });
  }

  async function openCompare() {
    await page.getByRole('button', { name: 'Compare' }).click();
    await expect(compareDialog()).toBeVisible();
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone: 'Europe/London' });
    const venueId = venue.id;
    await addDepartment(owner, venueId, { name: 'Bar', currentDepartmentName: 'Kitchen' });
    const chef = await addRole(owner, { venueId, name: 'Chef' });
    const bartender = await addRoleToDepartment(owner, { venueId, name: 'Bartender', departmentName: 'Bar' });
    await setDepartmentHours(owner, {
      venueId,
      departmentName: 'Kitchen',
      hours: { weekdays: everyDay, periods: [{ opensAt: '12:00', closesAt: '22:00' }], closeDownMinutes: 30 },
    });
    const marek = await addStaffMember(owner, venueId, { name: 'Marek Nowak', roleId: chef.id });
    const alex = await addStaffMember(owner, venueId, {
      name: 'Alexandra Fitzgerald-Montgomery',
      roleId: chef.id,
    });
    const jo = await addStaffMember(owner, venueId, { name: 'Jo Bloggs', roleId: chef.id });
    page = await openJourneyPage(browser, { viewport: computer });
    await logIn(page, owner, venueName);
    const thisWeek = await thisWeekShownTo(page, venueId);
    week = addDays(thisWeek, 7);
    const lastWeek = addDays(thisWeek, -7);
    for (const day of [1, 2, 3, 5]) {
      await addShift(owner, venue, {
        staffMemberId: marek.id,
        date: addDays(lastWeek, day),
        startTime: '14:00',
        endTime: '22:00',
      });
    }
    await addShift(owner, venue, { staffMemberId: alex.id, date: lastWeek, startTime: '09:00', endTime: '17:00' });
    await publishWeek(owner, { venueId, weekStart: lastWeek });
    await addShift(owner, venue, {
      staffMemberId: marek.id,
      date: addDays(week, 5),
      startTime: '14:00',
      endTime: '22:00',
    });
    await addRotaRow(owner, venueId, { departmentName: 'Kitchen', weekStart: week, staffMemberId: jo.id });
    await setStaffMemberRoles(owner, {
      venueId,
      staffMemberId: marek.id,
      roles: { roleIds: [chef.id, bartender.id], usualRoleId: chef.id },
    });
    await addShift(owner, venue, {
      staffMemberId: marek.id,
      roleId: bartender.id,
      date: addDays(week, 1),
      startTime: '18:00',
      endTime: '23:00',
    });
    await addUnavailableDate(owner, {
      venueId,
      staffMemberId: alex.id,
      dates: { firstDate: addDays(week, 5), lastDate: addDays(week, 6), note: '' },
    });
    await page.goto(`/venues/${venueId}/rota/${week}`);
    await page.getByRole('button', { name: `Add Shift for Jo Bloggs, ${formatLocalDate(addDays(week, 6))}` }).click();
    const dialog = page.getByRole('dialog', { name: 'Add a Shift' });
    await expect(dialog).toBeVisible();
    await pickTime(dialog, 'Start', '12:00');
    await pickTime(dialog, 'End', '16:00');
    await dialog.getByRole('button', { name: 'Add Shift' }).click();
    await expect(dialog).toBeHidden();
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo, viewportOnly: true });
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test('opens from beside the Department, with the Draft marked', async () => {
    await openCompare();
    await expect(compareDialog()).toContainText('Kitchen · ');
    await expect(compareDialog()).toContainText('Draft');
  });

  test("counts the Saturday and Sunday of the Draft as planned, and last Week's as worked", async ({
    browserName,
  }, testInfo) => {
    const lastSaturday = saturday(addDays(week, -14));
    const draftSaturday = saturday(week);
    await expect(rowOf('Marek Nowak').getByRole('img', { name: /^Saturdays/ })).toHaveAccessibleName(
      new RegExp(`${lastSaturday} weekend Worked.*${draftSaturday} weekend, Draft, Planned`),
    );
    await expect(rowOf('Jo Bloggs').getByRole('img', { name: /^Sundays/ })).toHaveAccessibleName(
      new RegExp(`${saturday(week)} weekend, Draft, Planned$`),
    );
    await screenshotCloseUp(rowOf('Marek Nowak'), { name: 'row', browserName, testInfo });
  });

  test('shows hours, late Shifts and time off beside the squares', async ({ browserName }, testInfo) => {
    await expect(rowOf('Marek Nowak')).toContainText('45h');
    await expect(rowOf('Marek Nowak')).toContainText('5 late');
    await expect(rowOf('Marek Nowak')).toContainText('Includes Bar Shifts');
    await expect(rowOf('Alexandra')).toContainText('Unavailable 2 days');
    await screenshotCloseUp(rowOf('Alexandra'), { name: 'unavailable', browserName, testInfo });
  });

  test('opens a name’s weekends with dates, with the Draft Saturday marked', async ({ browserName }, testInfo) => {
    await nameOf('Marek Nowak').click();
    await expect(weekendRow('Marek Nowak', week)).toContainText('Draft');
    await expect(weekendRow('Marek Nowak', week).getByRole('cell').nth(1)).toHaveText('Planned');
    await expect(weekendRow('Marek Nowak', addDays(week, -14)).getByRole('cell').nth(1)).toHaveText('Worked');
    await expect(weekendsOf('Marek Nowak')).toContainText(
      'Worked or planned 2 of 4 weekend days on record, the Draft included.',
    );
    await screenshotCloseUp(weekendsOf('Marek Nowak'), { name: 'weekends', browserName, testInfo });
  });

  test('closes the weekends back to Compare, on the name that was chosen', async () => {
    await weekendsOf('Marek Nowak').getByRole('button', { name: 'Close' }).click();
    await expect(weekendsOf('Marek Nowak')).toBeHidden();
    await expect(nameOf('Marek Nowak')).toBeFocused();
  });

  test.describe('when the Owner leaves this Week and comes back on a phone, then opens Compare', () => {
    test.beforeAll(async () => {
      await compareDialog().getByRole('button', { name: 'Close' }).click();
      await expect(compareDialog()).toBeHidden();
      await resizeWindow(page, phone);
      await goToWeek(page, { link: 'Previous Week', weekStart: addDays(week, -7) });
      await goToWeek(page, { link: 'Next Week', weekStart: week });
      await openCompare();
    });

    test('fills the screen on a phone, and opens from the Department line', async () => {
      await expect(rowOf('Marek Nowak')).toContainText('45h');
    });
  });

  test('opens the weekends from anywhere on the row, and the back arrow returns to it', async ({
    browserName,
  }, testInfo) => {
    await rowOf('Marek Nowak').click();
    await expect(weekendRow('Marek Nowak', week)).toContainText('Draft');
    await screenshotCloseUp(weekendsOf('Marek Nowak'), { name: 'phone-weekends', browserName, testInfo });
    await weekendsOf('Marek Nowak').getByRole('button', { name: 'Back' }).click();
    await expect(nameOf('Marek Nowak')).toBeFocused();
  });

  test('returns to Compare with the phone’s Back button', async () => {
    await nameOf('Jo Bloggs').click();
    await expect(weekendsOf('Jo Bloggs')).toBeVisible();
    await page.goBack();
    await expect(weekendsOf('Jo Bloggs')).toBeHidden();
    await expect(nameOf('Jo Bloggs')).toBeFocused();
  });

  test('goes back to the Rota', async () => {
    await compareDialog().getByRole('button', { name: 'Back' }).click();
    await expect(page.getByRole('button', { name: 'Compare' })).toBeFocused();
  });
});
