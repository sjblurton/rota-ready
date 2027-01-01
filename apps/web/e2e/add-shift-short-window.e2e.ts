import { addDays, formatLocalDate } from '@rota-ready/shared';
import { expect, test, type Page } from '@playwright/test';
import { openJourneyPage, screenshotStep } from './journey-page';
import { expectAbove } from './phone-dialogs/setup';
import { resizeWindow } from './resize-window';
import {
  addDepartment,
  addRole,
  addRotaRow,
  addShift,
  addStaffMember,
  addUnavailableEveryWeek,
  createVenue,
  logIn,
  setDepartmentHours,
  signUpOwner,
  thisWeekShownTo,
  type Owner,
} from './seed';

const venueName = 'The Swan';
const staffName = 'Jo Bloggs';

test.describe.serial('Add a Shift in a short computer window, on a closed day a Staff Member is Unavailable', () => {
  let page: Page;
  let owner: Owner;
  let week: string;

  function dialog() {
    return page.getByRole('dialog', { name: 'Add a Shift' });
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone: 'Europe/London' });
    await addDepartment(owner, venue.id, { name: 'Bar', currentDepartmentName: 'Kitchen' });
    const chef = await addRole(owner, { venueId: venue.id, name: 'Chef' });
    const jo = await addStaffMember(owner, venue.id, { name: staffName, roleId: chef.id });
    await setDepartmentHours(owner, {
      venueId: venue.id,
      departmentName: 'Kitchen',
      hours: { weekdays: [2, 3, 4, 5, 6, 7], periods: [{ opensAt: '09:00', closesAt: '22:00' }], closeDownMinutes: 30 },
    });
    await addUnavailableEveryWeek(owner, {
      venueId: venue.id,
      staffMemberId: jo.id,
      entry: { days: 'every_day', time: 'after', startsAt: '22:00' },
    });
    page = await openJourneyPage(browser);
    await logIn(page, owner, venueName);
    week = addDays(await thisWeekShownTo(page, venue.id), 7);
    await addShift(owner, venue, {
      staffMemberId: jo.id,
      date: addDays(week, 1),
      startTime: '10:00',
      endTime: '18:00',
    });
    await addShift(owner, venue, {
      staffMemberId: jo.id,
      date: addDays(week, 2),
      startTime: '12:00',
      endTime: '18:00',
    });
    await addRotaRow(owner, venue.id, { departmentName: 'Kitchen', weekStart: week, staffMemberId: jo.id });
    await page.goto(`/venues/${venue.id}/rota/${week}`);
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo, viewportOnly: true });
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test('says the day is closed once, with Add Shift inside a 720 px tall window', async () => {
    await page
      .getByRole('button', { name: new RegExp(`^Add Shift for ${staffName}, ${formatLocalDate(week)}`) })
      .click();
    await expect(dialog().getByRole('group', { name: "Jo's recent times" })).toBeVisible();
    await dialog().locator('[data-shift-warnings]').getByRole('button', { expanded: false }).click();
    await expect(dialog().locator('[data-shift-warnings]').getByRole('listitem')).toHaveText([
      'The Kitchen is closed on Mondays in the usual week. You can still save this Shift, but not Until close.',
    ]);
    await expect(
      dialog()
        .getByText('The Kitchen is closed on Mondays')
        .and(dialog().locator(':not([role="status"])'))
        .filter({ visible: true }),
    ).toHaveCount(1);
    await expect(dialog()).toContainText('Unavailable after 22:00');
    await expect(dialog().getByRole('button', { name: 'Add Shift' })).toBeInViewport({ ratio: 1 });
  });

  test('keeps Add Shift in view in a 600 px tall window', async () => {
    await resizeWindow(page, { width: 1280, height: 600 });
    await expect(dialog().getByRole('button', { name: 'Add Shift' })).toBeInViewport({ ratio: 1 });
  });

  test('keeps a field reached by Tab above the pinned buttons', async () => {
    await dialog().getByRole('group', { name: 'Days' }).getByRole('button').last().focus();
    await page.keyboard.press('Tab');
    const notes = dialog().getByLabel('Notes (optional)');
    await expect(notes).toBeFocused();
    await expectAbove(notes, dialog().locator('[data-dialog-footer]'));
  });
});
