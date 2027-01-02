import { expect, test, type Page } from '@playwright/test';
import { addDays, departmentHours, formatLocalDate, weekStartOf } from '@rota-ready/shared';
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
  removeEverySpecialDay,
  setDepartmentHours,
  signUpOwner,
  thisWeekShownTo,
  type Owner,
} from './seed';

const venueName = 'The Rose & Crown';
const timeZone = 'Europe/London';
const EVERY_DAY = [1, 2, 3, 4, 5, 6, 7];

function shown(date: string) {
  return formatLocalDate(date, { withYear: true });
}

let page: Page;
let owner: Owner;
let venueId: string;
let partyDate: string;
let partyWeek: string;

test.beforeAll(async ({ browser, baseURL }) => {
  owner = await signUpOwner(baseURL);
  venueId = (await createVenue(owner, { name: venueName, timeZone })).id;
  await addDepartment(owner, venueId, { name: 'Bar', currentDepartmentName: 'Kitchen' });
  await setDepartmentHours(owner, {
    venueId,
    departmentName: 'Kitchen',
    hours: { weekdays: EVERY_DAY, periods: [{ opensAt: '12:00', closesAt: '22:00' }], closeDownMinutes: 30 },
  });
  await setDepartmentHours(owner, {
    venueId,
    departmentName: 'Bar',
    hours: { weekdays: EVERY_DAY, periods: [{ opensAt: '12:00', closesAt: '23:00' }], closeDownMinutes: 60 },
  });
  page = await openJourneyPage(browser);
  await logIn(page, owner, venueName);
  partyDate = addDays(await thisWeekShownTo(page, venueId), 16);
  partyWeek = weekStartOf(new Date(`${partyDate}T12:00:00Z`), 'UTC');
});

test.afterEach(async ({ browserName }, testInfo) => {
  await screenshotStep(page, { browserName, testInfo });
});

test.afterAll(async () => {
  await page.close();
  await owner.api.dispose();
});

test.describe.serial('when a Special Day is about to be added', () => {
  test.beforeAll(async () => {
    await removeEverySpecialDay(owner, venueId);
    await page.goto(`/venues/${venueId}`);
    await page.getByRole('tab', { name: 'Settings' }).click();
    await page.getByRole('button', { name: 'Add Special Day' }).click();
  });

  test('shows the hours for every Department', async () => {
    await expect(page.getByRole('dialog').getByRole('group', { name: 'Hours for every Department' })).toBeVisible();
  });

  test("has the Kitchen's line following them", async () => {
    await expect(page.getByRole('dialog').getByRole('button', { name: /^Kitchen: / })).toHaveAccessibleName(
      'Kitchen: Same as every Department · Closed',
    );
  });

  test("has the Kitchen's line folded", async () => {
    await expect(page.getByRole('dialog').getByRole('button', { name: /^Kitchen: / })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
  });

  test("has the Bar's line following them", async () => {
    await expect(page.getByRole('dialog').getByRole('button', { name: /^Bar: / })).toHaveAccessibleName(
      'Bar: Same as every Department · Closed',
    );
  });

  test("keeps the Kitchen's choices out of sight", async () => {
    await expect(page.getByRole('dialog').getByLabel('Kitchen', { exact: true })).toHaveCount(0);
  });
});

test.describe.serial('when a private party closes the Kitchen for the day', () => {
  test.beforeAll(async () => {
    await removeEverySpecialDay(owner, venueId);
    const chef = await addRole(owner, { venueId, name: 'Chef' });
    const sam = await addStaffMember(owner, venueId, { name: 'Sam Jones', roleId: chef.id, email: 'sam@example.com' });
    const bartender = await addRoleToDepartment(owner, { venueId, name: 'Bartender', departmentName: 'Bar' });
    const alex = await addStaffMember(owner, venueId, {
      name: 'Alex Smith',
      roleId: bartender.id,
      email: 'alex@example.com',
    });
    await addRotaRow(owner, venueId, { departmentName: 'Kitchen', weekStart: partyWeek, staffMemberId: sam.id });
    await addRotaRow(owner, venueId, { departmentName: 'Bar', weekStart: partyWeek, staffMemberId: alex.id });
    await addPrivateParty();
  });

  test("marks the day closed on the Kitchen's Rota", async ({ browserName }, testInfo) => {
    await openPartyWeek();
    await expect(
      page.getByRole('tablist', { name: 'Departments' }).getByRole('tab', { name: /^Kitchen/ }),
    ).toHaveAttribute('aria-selected', 'true');
    await expect(
      page.getByRole('table', { name: 'Rota' }).getByRole('columnheader', { name: formatLocalDate(partyDate) }),
    ).toHaveText(`${formatLocalDate(partyDate)}Closed`);
    await screenshotCloseUp(page.getByRole('table', { name: 'Rota' }), { name: 'kitchen-rota', browserName, testInfo });
  });

  test("leaves the day open on the Bar's Rota", async () => {
    await page.getByRole('tablist', { name: 'Departments' }).getByRole('tab', { name: /^Bar/ }).click();
    await expect(page.getByRole('tablist', { name: 'Departments' }).getByRole('tab', { name: /^Bar/ })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await expect(
      page.getByRole('table', { name: 'Rota' }).getByRole('columnheader', { name: formatLocalDate(partyDate) }),
    ).toHaveText(formatLocalDate(partyDate));
  });

  test('opens Add a Shift for Alex', async () => {
    await page.getByRole('button', { name: `Add Shift for Alex Smith, ${formatLocalDate(partyDate)}` }).click();
    await expect(page.getByRole('dialog', { name: 'Add a Shift' })).toContainText('Alex Smith');
  });

  test('ends Until close at the late close', async () => {
    const form = page.getByRole('dialog', { name: 'Add a Shift' });
    await pickTime(form, 'Start', '18:00');
    await form.getByRole('checkbox', { name: 'Until close' }).click();
    await expect(form).toContainText("Ends at 02:00: close plus 60 minutes' Close-down Time.");
  });

  test('closes Add a Shift on Add Shift', async () => {
    await page.getByRole('dialog', { name: 'Add a Shift' }).getByRole('button', { name: 'Add Shift' }).click();
    await expect(page.getByRole('dialog', { name: 'Add a Shift' })).toHaveCount(0);
  });

  test('shows the Shift as 18:00–close', async () => {
    await expect(page.getByRole('button', { name: /^Edit Alex Smith's Shift.*18:00–close/ })).toHaveCount(1);
  });
});

test.describe.serial('when the Kitchen is given its own hours on a saved Special Day', () => {
  test.beforeAll(async () => {
    await removeEverySpecialDay(owner, venueId);
    await addPrivateParty();
    await page.goto(`/venues/${venueId}`);
    await page.getByRole('tab', { name: 'Settings' }).click();
    await page.getByRole('button', { name: `Edit the Special Day on ${shown(partyDate)}` }).click();
  });

  test('starts with the Kitchen closed', async () => {
    await expect(page.getByRole('dialog').getByRole('button', { name: /^Kitchen: / })).toHaveAccessibleName(
      'Kitchen: Closed',
    );
  });

  test('has the Bar following the late hours', async () => {
    await expect(page.getByRole('dialog').getByRole('button', { name: /^Bar: / })).toHaveAccessibleName(
      'Bar: Same as every Department · 12:00–01:00',
    );
  });

  test("opens the Kitchen's choices", async () => {
    await page
      .getByRole('dialog')
      .getByRole('button', { name: /^Kitchen: / })
      .click();
    await expect(page.getByRole('dialog').getByLabel('Kitchen', { exact: true })).toBeVisible();
  });

  test("says Own hours on the Kitchen's line once chosen", async () => {
    await page.getByRole('dialog').getByLabel('Kitchen', { exact: true }).selectOption('Open with its own hours');
    await expect(page.getByRole('dialog').getByRole('button', { name: /^Kitchen: / })).toHaveAccessibleName(
      'Kitchen: Own hours',
    );
  });

  test('folds the Kitchen away with its hours still to choose', async () => {
    await page
      .getByRole('dialog')
      .getByRole('button', { name: /^Kitchen: / })
      .click();
    await expect(page.getByRole('dialog').getByRole('button', { name: /^Kitchen: / })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
  });

  test("opens the Kitchen's line again on Save", async () => {
    await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click();
    await expect(page.getByRole('dialog').getByRole('button', { name: /^Kitchen: / })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
  });

  test('names the chosen hours on its line', async ({ browserName }, testInfo) => {
    const period = page
      .getByRole('dialog')
      .getByRole('group', { name: "Kitchen's hours" })
      .getByRole('group', { name: 'Opening period 1' });
    await pickTime(period, 'Opens', '12:00');
    await pickTime(period, 'Closes', '20:00');
    await expect(page.getByRole('dialog').getByRole('button', { name: /^Kitchen: / })).toHaveAccessibleName(
      'Kitchen: 12:00–20:00',
    );
    await screenshotCloseUp(page.getByRole('dialog'), { name: 'department-own-hours', browserName, testInfo });
  });

  test('closes the Special Day on Save', async () => {
    await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test("lists it with the Kitchen's own hours", async ({ browserName }, testInfo) => {
    await expect(page.getByRole('list', { name: 'Special Days' }).getByRole('listitem')).toHaveText([
      `${shown(partyDate)}Private partyKitchen 12:00–20:00Open 12:00–01:00Edit`,
    ]);
    await screenshotCloseUp(page.getByRole('list', { name: 'Special Days' }).getByRole('listitem').first(), {
      name: 'department-summary',
      browserName,
      testInfo,
    });
  });
});

test.describe.serial('when a Special Day open late is added with the Kitchen closed', () => {
  test.beforeAll(async () => {
    await removeEverySpecialDay(owner, venueId);
    await page.goto(`/venues/${venueId}`);
    await page.getByRole('tab', { name: 'Settings' }).click();
    await page.getByRole('button', { name: 'Add Special Day' }).click();
  });

  test('shows the Bar following the late hours', async () => {
    await pickDate(page.getByRole('dialog').getByLabel('Date'), partyDate);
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
      `${shown(partyDate)}Private partyKitchen closedOpen 12:00–01:00Edit`,
    ]);
  });
});

test.describe.serial('when every Department has its own hours on a Special Day', () => {
  test.beforeAll(async () => {
    await removeEverySpecialDay(owner, venueId);
    const kitchen = await departmentNamed(owner, { venueId, departmentName: 'Kitchen' });
    const bar = await departmentNamed(owner, { venueId, departmentName: 'Bar' });
    await addSpecialDay(owner, {
      venueId,
      date: partyDate,
      note: 'Private party',
      periods: [{ opensAt: '12:00', closesAt: '01:00' }],
      departments: [
        { departmentId: kitchen.id, hours: departmentHours.open, periods: [{ opensAt: '12:00', closesAt: '20:00' }] },
        { departmentId: bar.id, hours: departmentHours.open, periods: [{ opensAt: '12:00', closesAt: '23:00' }] },
      ],
    });
    await page.goto(`/venues/${venueId}`);
    await page.getByRole('tab', { name: 'Settings' }).click();
  });

  test('lists only the hours each Department keeps', async ({ browserName }, testInfo) => {
    await expect(page.getByRole('list', { name: 'Special Days' }).getByRole('listitem')).toHaveText([
      `${shown(partyDate)}Private partyKitchen 12:00–20:00 · Bar 12:00–23:00Edit`,
    ]);
    await screenshotCloseUp(page.getByRole('list', { name: 'Special Days' }).getByRole('listitem').first(), {
      name: 'every-department-own-hours',
      browserName,
      testInfo,
    });
  });
});

async function addPrivateParty() {
  const kitchen = await departmentNamed(owner, { venueId, departmentName: 'Kitchen' });
  await addSpecialDay(owner, {
    venueId,
    date: partyDate,
    note: 'Private party',
    periods: [{ opensAt: '12:00', closesAt: '01:00' }],
    departments: [{ departmentId: kitchen.id, hours: departmentHours.closed }],
  });
}

async function openPartyWeek() {
  await page.goto(`/venues/${venueId}/rota/${partyWeek}`);
  await expect(page.getByRole('heading', { level: 2 })).toContainText(shown(partyWeek));
}
