import { expect, test, type Page } from '@playwright/test';
import { addDays, formatLocalDate, weekStartOf } from '@rota-ready/shared';
import { openJourneyPage, openSection, pickDate, pickTime, screenshotCloseUp, screenshotStep } from './journey-page';
import {
  addDepartment,
  addRole,
  addRoleToDepartment,
  addRotaRow,
  addSpecialDay,
  addStaffMember,
  createVenue,
  departmentNamed,
  logIn,
  setDepartmentHours,
  signUpOwner,
  thisWeekShownTo,
  type Owner,
} from './seed';

const venueName = 'The Rose & Crown';
const timeZone = 'Europe/London';
const EVERY_DAY = [1, 2, 3, 4, 5, 6, 7];

type OpeningPeriod = { opensAt: string; closesAt: string };

function shown(date: string) {
  return formatLocalDate(date, { withYear: true });
}

test.describe.serial('when a private party closes the Kitchen for the day', () => {
  let page: Page;
  let owner: Owner;
  let venueId: string;
  let partyDate: string;
  let partyWeek: string;

  function dialog() {
    return page.getByRole('dialog');
  }

  function specialDays() {
    return page.getByRole('list', { name: 'Special Days' }).getByRole('listitem');
  }

  function departmentTabs() {
    return page.getByRole('tablist', { name: 'Departments' });
  }

  function partyDayHeader() {
    return page.getByRole('table', { name: 'Rota' }).getByRole('columnheader', { name: formatLocalDate(partyDate) });
  }

  function departmentLine(department: string) {
    return dialog().getByRole('button', { name: new RegExp(`^${department}: `) });
  }

  async function setPeriod(within: ReturnType<Page['getByRole']>, { opensAt, closesAt }: OpeningPeriod) {
    const period = within.getByRole('group', { name: 'Opening period 1' });
    await pickTime(period, 'Opens', opensAt);
    await pickTime(period, 'Closes', closesAt);
  }

  async function openPartyWeek() {
    await page.goto(`/venues/${venueId}/rota/${partyWeek}`);
    await expect(page.getByRole('heading', { level: 2 })).toContainText(shown(partyWeek));
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone });
    venueId = venue.id;
    const chef = await addRole(owner, { venueId, name: 'Chef' });
    const sam = await addStaffMember(owner, venueId, { name: 'Sam Jones', roleId: chef.id, email: 'sam@example.com' });
    await addDepartment(owner, venueId, { name: 'Bar', currentDepartmentName: 'Kitchen' });
    const bartender = await addRoleToDepartment(owner, { venueId, name: 'Bartender', departmentName: 'Bar' });
    const alex = await addStaffMember(owner, venueId, {
      name: 'Alex Smith',
      roleId: bartender.id,
      email: 'alex@example.com',
    });
    await setDepartmentHours(owner, {
      venueId,
      departmentName: 'Kitchen',
      hours: {
        weekdays: EVERY_DAY,
        periods: [{ opensAt: '12:00', closesAt: '22:00' }],
        closeDownMinutes: 30,
      },
    });
    await setDepartmentHours(owner, {
      venueId,
      departmentName: 'Bar',
      hours: {
        weekdays: EVERY_DAY,
        periods: [{ opensAt: '12:00', closesAt: '23:00' }],
        closeDownMinutes: 60,
      },
    });
    page = await openJourneyPage(browser);
    await logIn(page, owner, venueName);
    partyDate = addDays(await thisWeekShownTo(page, venueId), 16);
    partyWeek = weekStartOf(new Date(`${partyDate}T12:00:00Z`), 'UTC');
    await addRotaRow(owner, venueId, { departmentName: 'Kitchen', weekStart: partyWeek, staffMemberId: sam.id });
    await addRotaRow(owner, venueId, { departmentName: 'Bar', weekStart: partyWeek, staffMemberId: alex.id });
    const kitchen = await departmentNamed(owner, { venueId, departmentName: 'Kitchen' });
    await addSpecialDay(owner, {
      venueId,
      date: partyDate,
      note: 'Private party',
      periods: [{ opensAt: '12:00', closesAt: '01:00' }],
      departments: [{ departmentId: kitchen.id, hours: 'closed' }],
    });
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo });
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test('shows each Department as one line following the hours for every Department when adding a Special Day', async () => {
    await page.getByRole('tab', { name: 'Settings' }).click();
    await page.getByRole('button', { name: 'Add Special Day' }).click();
    await expect(dialog().getByRole('group', { name: 'Hours for every Department' })).toBeVisible();
    await expect(departmentLine('Kitchen')).toHaveAccessibleName('Kitchen: Same as every Department · Closed');
    await expect(departmentLine('Kitchen')).toHaveAttribute('aria-expanded', 'false');
    await expect(departmentLine('Bar')).toHaveAccessibleName('Bar: Same as every Department · Closed');
    await expect(dialog().getByLabel('Kitchen', { exact: true })).toHaveCount(0);
  });

  test("marks the day closed on the Kitchen's Rota", async ({ browserName }, testInfo) => {
    await openPartyWeek();
    await expect(departmentTabs().getByRole('tab', { name: /^Kitchen/ })).toHaveAttribute('aria-selected', 'true');
    await expect(partyDayHeader()).toHaveText(`${formatLocalDate(partyDate)}Closed`);
    await screenshotCloseUp(page.getByRole('table', { name: 'Rota' }), { name: 'kitchen-rota', browserName, testInfo });
  });

  test("leaves the day open on the Bar's Rota, with Until close ending at the late close", async () => {
    await departmentTabs().getByRole('tab', { name: /^Bar/ }).click();
    await expect(departmentTabs().getByRole('tab', { name: /^Bar/ })).toHaveAttribute('aria-selected', 'true');
    await expect(partyDayHeader()).toHaveText(formatLocalDate(partyDate));
    await page.getByRole('button', { name: `Add Shift for Alex Smith, ${formatLocalDate(partyDate)}` }).click();
    const form = page.getByRole('dialog', { name: 'Add a Shift' });
    await pickTime(form, 'Start', '18:00');
    await form.getByRole('checkbox', { name: 'Until close' }).click();
    await expect(form).toContainText("Ends at 02:00: close plus 60 minutes' Close-down Time.");
    await form.getByRole('button', { name: 'Add Shift' }).click();
    await expect(form).toHaveCount(0);
    await expect(page.getByRole('button', { name: /^Edit Alex Smith's Shift.*18:00–close/ })).toHaveCount(1);
  });

  test('gives the Kitchen its own hours instead, opening its line on Save until the hours are chosen', async ({
    browserName,
  }, testInfo) => {
    await page.getByRole('tab', { name: 'Settings' }).click();
    await page.getByRole('button', { name: `Edit the Special Day on ${shown(partyDate)}` }).click();
    await expect(departmentLine('Kitchen')).toHaveAccessibleName('Kitchen: Closed');
    await expect(departmentLine('Bar')).toHaveAccessibleName('Bar: Same as every Department · 12:00–01:00');
    await departmentLine('Kitchen').click();
    await dialog().getByLabel('Kitchen', { exact: true }).selectOption('Open with its own hours');
    await expect(departmentLine('Kitchen')).toHaveAccessibleName('Kitchen: Own hours');
    await departmentLine('Kitchen').click();
    await dialog().getByRole('button', { name: 'Save' }).click();
    await expect(departmentLine('Kitchen')).toHaveAttribute('aria-expanded', 'true');
    const kitchenPeriods = dialog().getByRole('group', { name: "Kitchen's hours" });
    await setPeriod(kitchenPeriods, { opensAt: '12:00', closesAt: '20:00' });
    await expect(departmentLine('Kitchen')).toHaveAccessibleName('Kitchen: 12:00–20:00');
    await screenshotCloseUp(dialog(), { name: 'department-own-hours', browserName, testInfo });
    await dialog().getByRole('button', { name: 'Save' }).click();
    await expect(dialog()).toHaveCount(0);
    await expect(specialDays()).toHaveText([`${shown(partyDate)}Private partyKitchen 12:00–20:00Open 12:00–01:00Edit`]);
    await screenshotCloseUp(specialDays().first(), { name: 'department-summary', browserName, testInfo });
  });
});

test.describe.serial('when a Special Day open late is added with the Kitchen closed', () => {
  let page: Page;
  let owner: Owner;
  let date: string;

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone });
    await addDepartment(owner, venue.id, { name: 'Bar', currentDepartmentName: 'Kitchen' });
    await setDepartmentHours(owner, {
      venueId: venue.id,
      departmentName: 'Kitchen',
      hours: { weekdays: EVERY_DAY, periods: [{ opensAt: '12:00', closesAt: '22:00' }], closeDownMinutes: 30 },
    });
    await setDepartmentHours(owner, {
      venueId: venue.id,
      departmentName: 'Bar',
      hours: { weekdays: EVERY_DAY, periods: [{ opensAt: '12:00', closesAt: '23:00' }], closeDownMinutes: 60 },
    });
    page = await openJourneyPage(browser);
    await logIn(page, owner, venueName);
    date = addDays(await thisWeekShownTo(page, venue.id), 16);
    await page.getByRole('tab', { name: 'Settings' }).click();
    await page.getByRole('button', { name: 'Add Special Day' }).click();
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo });
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test('shows the Bar following the late hours', async () => {
    await pickDate(page.getByRole('dialog').getByLabel('Date'), date);
    await page.getByRole('dialog').getByLabel('Note (optional)').fill('Private party');
    await page.getByRole('dialog').getByRole('radio', { name: 'Open with its own hours' }).click();
    const period = page.getByRole('dialog').getByRole('group', { name: 'Opening period 1' });
    await pickTime(period, 'Opens', '12:00');
    await pickTime(period, 'Closes', '01:00');
    await expect(page.getByRole('dialog').getByRole('button', { name: /^Bar: / })).toHaveAccessibleName(
      'Bar: Same as every Department · 12:00–01:00',
    );
  });

  test('starts the Kitchen on Same as every Department', async () => {
    await openSection(page.getByRole('dialog').getByRole('button', { name: /^Kitchen: / }), page.getByRole('dialog'));
    await expect(page.getByRole('dialog').getByLabel('Kitchen', { exact: true })).toHaveValue('sameAsEveryDepartment');
  });

  test('names the hours each Kitchen choice means', async () => {
    await expect(page.getByRole('dialog').getByLabel('Kitchen', { exact: true }).getByRole('option')).toHaveText([
      'Same as every Department · 12:00–01:00',
      'Its usual Opening Hours · 12:00–22:00',
      'Closed all day',
      'Open with its own hours',
    ]);
  });

  test("says Closed on the Kitchen's line once chosen", async ({ browserName }, testInfo) => {
    await page.getByRole('dialog').getByLabel('Kitchen', { exact: true }).selectOption('Closed all day');
    await expect(page.getByRole('dialog').getByRole('button', { name: /^Kitchen: / })).toHaveAccessibleName(
      'Kitchen: Closed',
    );
    await screenshotCloseUp(page.getByRole('dialog'), { name: 'department-hours-open', browserName, testInfo });
  });

  test('folds the Kitchen away on a second press', async ({ browserName }, testInfo) => {
    await page
      .getByRole('dialog')
      .getByRole('button', { name: /^Kitchen: / })
      .click();
    await expect(page.getByRole('dialog').getByRole('button', { name: /^Kitchen: / })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
    await screenshotCloseUp(page.getByRole('dialog'), { name: 'department-hours', browserName, testInfo });
  });

  test('closes the new Special Day on Save', async () => {
    await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('lists it as open late with the Kitchen closed', async () => {
    await expect(page.getByRole('list', { name: 'Special Days' }).getByRole('listitem')).toHaveText([
      `${shown(date)}Private partyKitchen closedOpen 12:00–01:00Edit`,
    ]);
  });
});
