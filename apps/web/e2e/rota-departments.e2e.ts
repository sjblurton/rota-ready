import { addDays, formatLocalDate } from '@rota-ready/shared';
import { expect, test, type Page } from '@playwright/test';
import { phoneOptions, openJourneyPage, screenshotCloseUp, screenshotStep, pickTime } from './journey-page';
import { startJourneyCoverage } from './journey-coverage';
import {
  addRole,
  addRoleToDepartment,
  addRotaRow,
  addStaffMember,
  createVenue,
  logIn,
  moveRole,
  setDepartmentHours,
  signUpOwner,
  staffLinkOf,
  thisWeekShownTo,
  type Owner,
} from './seed';

const venueName = 'The Rose & Crown';
const timeZone = 'Europe/London';

test.describe.serial('A Rota for each Department', () => {
  let page: Page;
  let owner: Owner;
  let venueId: string;
  let samId: string;
  let nextWeek: string;

  function departmentTabs() {
    return page.getByRole('tablist', { name: 'Departments' });
  }

  function shiftDialog() {
    return page.getByRole('dialog');
  }

  function addShiftDialog() {
    return page.getByRole('dialog', { name: 'Add a Shift' });
  }

  function newRoleDialog() {
    return page.getByRole('dialog', { name: 'New Role in Bar' });
  }

  async function openSamsDay(day: string) {
    await page.getByRole('button', { name: `Add Shift for Sam Jones, ${formatLocalDate(day)}` }).click();
  }

  async function addSamsShift(day: string) {
    await openSamsDay(day);
    await pickTime(shiftDialog(), 'Start', '09:00');
    await pickTime(shiftDialog(), 'End', '17:00');
    await shiftDialog().getByRole('button', { name: 'Add Shift' }).click();
    await expect(shiftDialog()).toHaveCount(0);
  }

  async function openSamsStaffLink() {
    const browser = page.context().browser();
    if (!browser) {
      throw new Error('No browser to open the Staff Link in');
    }
    const linkPage = await browser.newPage(phoneOptions(browser));
    await startJourneyCoverage(linkPage);
    await linkPage.goto(await staffLinkOf(owner, { venueId, staffMemberId: samId }));
    await expect(linkPage.getByRole('heading', { level: 1 })).toHaveText('Hi Sam');
    return linkPage;
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone });
    venueId = venue.id;
    const chef = await addRole(owner, { venueId, name: 'Chef' });
    samId = (await addStaffMember(owner, venueId, { name: 'Sam Jones', roleId: chef.id, email: 'sam@example.com' })).id;
    page = await openJourneyPage(browser);
    await logIn(page, owner, venueName);
    nextWeek = addDays(await thisWeekShownTo(page, venueId), 7);
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo });
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test('shows no Department tabs while the Venue has one Department', async () => {
    await page.goto(`/venues/${venueId}/rota/${nextWeek}`);
    await expect(page.getByRole('button', { name: 'Publish' })).toBeVisible();
    await expect(departmentTabs()).toHaveCount(0);
  });

  test('adds Bar in Settings, renaming Main to Kitchen', async () => {
    await page.getByRole('tab', { name: 'Settings' }).click();
    await page.getByRole('button', { name: 'Add a Department' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel(`What should ${venueName}'s current Rota be called?`).fill('Kitchen');
    await dialog.getByLabel('Name of the new Department').fill('Bar');
    await dialog.getByRole('button', { name: 'Add Department' }).click();
    await expect(dialog).toHaveCount(0);
    await addRoleToDepartment(owner, { venueId, name: 'Bartender', departmentName: 'Bar' });
  });

  test('shows a tab for each Department above the Rota, both Drafts', async () => {
    await page.goto(`/venues/${venueId}/rota/${nextWeek}`);
    await expect(departmentTabs().getByRole('tab')).toHaveText(['KitchenDraft', 'BarDraft']);
    await expect(departmentTabs().getByRole('tab', { name: /^Kitchen/ })).toHaveAttribute('aria-selected', 'true');
  });

  test("adds Sam's Monday Shift to Kitchen", async () => {
    await addSamsShift(nextWeek);
    await expect(page.getByRole('button', { name: /^Edit Sam Jones's Shift/ })).toHaveCount(1);
  });

  test("opens Bar's tab on the same Week, with the Department in the URL and no Shifts yet", async () => {
    await departmentTabs().getByRole('tab', { name: /^Bar/ }).click();
    await page.waitForURL(new RegExp(String.raw`/rota/${nextWeek}\?department=`));
    await expect(departmentTabs().getByRole('tab', { name: /^Bar/ })).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByRole('button', { name: /^Edit Sam Jones's Shift/ })).toHaveCount(0);
  });

  test("returns to Bar's Rota, not Kitchen's, from Help and from the Rota tab", async () => {
    const barTab = departmentTabs().getByRole('tab', { name: /^Bar/ });
    await page.getByRole('banner').getByRole('link', { name: 'Help' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Getting started');
    await page.getByRole('link', { name: 'Back to your Venue' }).click();
    await page.waitForURL(new RegExp(String.raw`/rota/${nextWeek}\?department=`));
    await expect(barTab).toHaveAttribute('aria-selected', 'true');
    await page.getByRole('tab', { name: 'Settings' }).click();
    await page.getByRole('tab', { name: 'Rota', exact: true }).click();
    await page.waitForURL(new RegExp(String.raw`/rota/${nextWeek}\?department=`));
    await expect(barTab).toHaveAttribute('aria-selected', 'true');
  });

  test('puts Sam, a Chef in Kitchen, on Bar with Add row as a Bartender', async () => {
    await page.getByLabel('Add a row').selectOption({ label: 'Show everyone at the Venue' });
    await page.getByLabel('Add a row').selectOption({ label: 'Sam Jones (Chef)' });
    await page.getByRole('button', { name: 'Add row' }).click();
    const samsRow = page.getByRole('table', { name: 'Rota' }).getByRole('row', { name: 'Sam Jones' });
    await expect(samsRow).toBeVisible();
    await expect(samsRow.getByRole('cell').first()).toContainText('8h');
  });

  test("offers only Bartender, Sam's one Role in Bar, for Sam's Tuesday Shift there", async () => {
    await openSamsDay(addDays(nextWeek, 1));
    await expect(shiftDialog().getByLabel('Role', { exact: true }).getByRole('option')).toHaveText([
      'Bartender',
      'New Role…',
    ]);
    await shiftDialog().getByRole('button', { name: 'Cancel' }).click();
  });

  test("adds Sam's Tuesday Bartender Shift to Bar", async () => {
    await addSamsShift(addDays(nextWeek, 1));
    await expect(page.getByRole('button', { name: /^Edit Sam Jones's Shift/ })).toHaveCount(1);
    await expect(
      page.getByRole('table', { name: 'Rota' }).getByRole('row', { name: 'Sam Jones' }).getByRole('cell').first(),
    ).toContainText('16h');
  });

  test('refuses a New Role from the Shift dialog with the name of an existing one, and adds nothing', async ({
    browserName,
  }, testInfo) => {
    await openSamsDay(addDays(nextWeek, 3));
    await expect(addShiftDialog()).toBeVisible();
    await screenshotCloseUp(addShiftDialog(), { name: 'add-shift', browserName, testInfo });
    await addShiftDialog().getByLabel('Role', { exact: true }).selectOption({ label: 'New Role…' });
    await expect(newRoleDialog()).toContainText('Sam Jones will work it, and this Shift will use it.');
    await newRoleDialog().getByLabel('Name').fill('bartender');
    await newRoleDialog().getByRole('button', { name: 'Add Role' }).click();
    await expect(newRoleDialog().getByLabel('Name')).toHaveAccessibleDescription(
      'This Venue already has a Role with that name.',
    );
    await screenshotCloseUp(newRoleDialog(), { name: 'new-role', browserName, testInfo });
    await newRoleDialog().getByRole('button', { name: 'Cancel' }).click();
    await expect(newRoleDialog()).toHaveCount(0);
    const role = addShiftDialog().getByLabel('Role', { exact: true });
    await expect(role.getByRole('option')).toHaveText(['Bartender', 'New Role…']);
    await expect(role.locator('option:checked')).toHaveText('Bartender');
  });

  test("creates Runner in Bar from the Shift dialog, gives it to Sam and adds Sam's Thursday Shift as a Runner", async () => {
    const role = addShiftDialog().getByLabel('Role', { exact: true });
    await role.selectOption({ label: 'New Role…' });
    await newRoleDialog().getByLabel('Name').fill('Runner');
    await newRoleDialog().getByRole('button', { name: 'Add Role' }).click();
    await expect(newRoleDialog()).toHaveCount(0);
    await expect(role.locator('option:checked')).toHaveText('Runner');
    await expect(role.getByRole('option')).toHaveText(['Bartender', 'Runner', 'New Role…']);
    await pickTime(addShiftDialog(), 'Start', '09:00');
    await pickTime(addShiftDialog(), 'End', '17:00');
    await addShiftDialog().getByRole('button', { name: 'Add Shift' }).click();
    await expect(addShiftDialog()).toHaveCount(0);
    const fourthDayOfNextWeek = addDays(nextWeek, 3);
    await expect(
      page.getByRole('button', {
        name: `Edit Sam Jones's Shift on ${formatLocalDate(fourthDayOfNextWeek)}, 09:00–17:00`,
      }),
    ).toBeVisible();
    await expect(page.getByRole('table', { name: 'Rota' })).toContainText('Runner');
  });

  test("offers Runner as one of Sam's Roles in Bar after a reload", async () => {
    await page.reload();
    await openSamsDay(addDays(nextWeek, 4));
    await expect(addShiftDialog().getByLabel('Role', { exact: true }).getByRole('option')).toHaveText([
      'Bartender',
      'Runner',
      'New Role…',
    ]);
    await addShiftDialog().getByRole('button', { name: 'Cancel' }).click();
    await expect(addShiftDialog()).toHaveCount(0);
  });

  test("explains that Nia has no Role in Bar once her Barback Role moves to Kitchen, and offers Bar's Roles to give her", async ({
    browserName,
  }, testInfo) => {
    const barback = await addRoleToDepartment(owner, { venueId, name: 'Barback', departmentName: 'Bar' });
    const nia = await addStaffMember(owner, venueId, {
      name: 'Nia Evans',
      roleId: barback.id,
      email: 'nia@example.com',
    });
    await addRotaRow(owner, venueId, { departmentName: 'Bar', weekStart: nextWeek, staffMemberId: nia.id });
    await moveRole(owner, { venueId, roleId: barback.id, departmentName: 'Kitchen' });
    await page.reload();
    await page.getByRole('button', { name: `Add Shift for Nia Evans, ${formatLocalDate(nextWeek)}` }).click();
    const role = addShiftDialog().getByLabel('Role', { exact: true });
    await expect(role).toHaveAccessibleDescription(
      'Nia Evans has no Role in Bar any more. Choose one to give them, or add a New Role.',
    );
    await expect(role.getByRole('option')).toHaveText(['Choose a Role', 'Bartender', 'Runner', 'New Role…']);
    await expect(role.locator('optgroup')).toHaveAttribute('label', 'Give Nia Evans a Role');
    await screenshotCloseUp(addShiftDialog(), { name: 'no-role-here', browserName, testInfo });
  });

  test('gives Nia Bartender from the Shift dialog, still offers Runner to give her, and adds her Monday Shift as a Bartender', async () => {
    const role = addShiftDialog().getByLabel('Role', { exact: true });
    await role.selectOption({ label: 'Bartender' });
    await expect(role.getByRole('option')).toHaveText(['Bartender', 'Runner', 'New Role…']);
    await expect(role.locator('optgroup[label="Give Nia Evans a Role"]').getByRole('option')).toHaveText(['Runner']);
    await expect(role.locator('option:checked')).toHaveText('Bartender');
    await expect(role).not.toHaveAccessibleDescription(/no Role in Bar/);
    await pickTime(addShiftDialog(), 'Start', '09:00');
    await pickTime(addShiftDialog(), 'End', '17:00');
    await addShiftDialog().getByRole('button', { name: 'Add Shift' }).click();
    await expect(addShiftDialog()).toHaveCount(0);
    await expect(
      page.getByRole('button', { name: `Edit Nia Evans's Shift on ${formatLocalDate(nextWeek)}, 09:00–17:00` }),
    ).toBeVisible();
  });

  test("offers Bartender as Nia's Role in Bar after a reload, with Bar's other Roles to give her", async ({
    browserName,
  }, testInfo) => {
    await addRoleToDepartment(owner, { venueId, name: 'Glass Collector', departmentName: 'Bar' });
    await page.reload();
    await page
      .getByRole('button', { name: `Add Shift for Nia Evans, ${formatLocalDate(addDays(nextWeek, 1))}` })
      .click();
    const role = addShiftDialog().getByLabel('Role', { exact: true });
    await expect(role.getByRole('option')).toHaveText(['Bartender', 'Glass Collector', 'Runner', 'New Role…']);
    await expect(role.locator('optgroup[label="Give Nia Evans a Role"]').getByRole('option')).toHaveText([
      'Glass Collector',
      'Runner',
    ]);
    await expect(role.locator('option:checked')).toHaveText('Bartender');
    await expect(role).not.toHaveAccessibleDescription(/no Role in Bar/);
    await screenshotCloseUp(addShiftDialog(), { name: 'other-roles-to-give', browserName, testInfo });
  });

  test('gives Nia Glass Collector from the Shift dialog and adds her Tuesday Shift as a Glass Collector', async () => {
    const role = addShiftDialog().getByLabel('Role', { exact: true });
    await role.selectOption({ label: 'Glass Collector' });
    await expect(role.locator('option:checked')).toHaveText('Glass Collector');
    await expect(role.locator('optgroup[label="Give Nia Evans a Role"]').getByRole('option')).toHaveText(['Runner']);
    await pickTime(addShiftDialog(), 'Start', '18:00');
    await pickTime(addShiftDialog(), 'End', '23:00');
    await addShiftDialog().getByRole('button', { name: 'Add Shift' }).click();
    await expect(addShiftDialog()).toHaveCount(0);
    const tuesdayShift = page.getByRole('button', {
      name: `Edit Nia Evans's Shift on ${formatLocalDate(addDays(nextWeek, 1))}, 18:00–23:00`,
    });
    await expect(page.getByRole('cell').filter({ has: tuesdayShift })).toContainText('Glass Collector');
  });

  test("offers Bartender and Glass Collector as Nia's Roles in Bar after a reload, and Runner to give her", async () => {
    await page.reload();
    await page
      .getByRole('button', { name: `Add Shift for Nia Evans, ${formatLocalDate(addDays(nextWeek, 2))}` })
      .click();
    const role = addShiftDialog().getByLabel('Role', { exact: true });
    await expect(role.getByRole('option')).toHaveText(['Bartender', 'Glass Collector', 'Runner', 'New Role…']);
    await expect(role.locator('optgroup[label="Give Nia Evans a Role"]').getByRole('option')).toHaveText(['Runner']);
    await addShiftDialog().getByRole('button', { name: 'Cancel' }).click();
    await expect(addShiftDialog()).toHaveCount(0);
  });

  test("previews an Until close Shift ending at its own Department's close", async () => {
    const wednesday = { weekdays: [3] };
    await setDepartmentHours(owner, {
      venueId,
      departmentName: 'Kitchen',
      hours: {
        ...wednesday,
        periods: [{ opensAt: '12:00', closesAt: '22:00' }],
        closeDownMinutes: 60,
      },
    });
    await setDepartmentHours(owner, {
      venueId,
      departmentName: 'Bar',
      hours: {
        ...wednesday,
        periods: [{ opensAt: '17:00', closesAt: '01:00' }],
        closeDownMinutes: 30,
      },
    });
    await page.reload();
    await openSamsDay(addDays(nextWeek, 2));
    await pickTime(shiftDialog(), 'Start', '18:00');
    await shiftDialog().getByRole('checkbox', { name: 'Until close' }).click();
    await expect(shiftDialog()).toContainText("Ends at 01:30: close plus 30 minutes' Close-down Time.");
    await shiftDialog().getByRole('button', { name: 'Cancel' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Discard changes' }).click();
    await departmentTabs()
      .getByRole('tab', { name: /^Kitchen/ })
      .click();
    await expect(departmentTabs().getByRole('tab', { name: /^Kitchen/ })).toHaveAttribute('aria-selected', 'true');
    await openSamsDay(addDays(nextWeek, 2));
    await pickTime(shiftDialog(), 'Start', '18:00');
    await shiftDialog().getByRole('checkbox', { name: 'Until close' }).click();
    await expect(shiftDialog()).toContainText("Ends at 23:00: close plus 60 minutes' Close-down Time.");
    await shiftDialog().getByRole('button', { name: 'Cancel' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Discard changes' }).click();
  });

  test('names the Department in the closed-day warning, as the Venue has more than one', async () => {
    await openSamsDay(addDays(nextWeek, 6));
    await shiftDialog().locator('[data-shift-warnings]').getByRole('button', { expanded: false }).click();
    await expect(shiftDialog().locator('[data-shift-warnings]').getByRole('listitem')).toHaveText([
      'The Kitchen is closed on Sundays in the usual week. You can still save this Shift, but not Until close.',
    ]);
    await shiftDialog().getByRole('button', { name: 'Cancel' }).click();
  });

  test("offers Chef, Sam's one Role in Kitchen, and Barback to give them, when editing Sam's Kitchen Shift", async () => {
    await departmentTabs()
      .getByRole('tab', { name: /^Kitchen/ })
      .click();
    await page.getByRole('button', { name: /^Edit Sam Jones's Shift/ }).click();
    const role = shiftDialog().getByLabel('Role', { exact: true });
    await expect(role.getByRole('option')).toHaveText(['Chef (usual)', 'Barback', 'New Role…']);
    await expect(role.locator('optgroup[label="Give Sam Jones a Role"]').getByRole('option')).toHaveText(['Barback']);
    await shiftDialog().getByRole('button', { name: 'Cancel' }).click();
  });

  test('Publishes Kitchen while Bar stays a Draft', async () => {
    await page.getByRole('button', { name: 'Publish' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Publish' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Done' }).click();
    await expect(departmentTabs().getByRole('tab')).toHaveText(['KitchenPublished', 'BarDraft']);
  });

  test("shows Sam only Kitchen's Shift on their Staff Link", async () => {
    const linkPage = await openSamsStaffLink();
    const shifts = linkPage.getByRole('region', { name: 'Your upcoming Shifts' }).getByRole('listitem');
    await expect(shifts).toHaveCount(1);
    await expect(shifts).toContainText(['Kitchen · Chef']);
    await linkPage.close();
  });

  test("Publishes Bar too, and Sam's Staff Link lists both Shifts with their Departments", async () => {
    await departmentTabs().getByRole('tab', { name: /^Bar/ }).click();
    await expect(departmentTabs().getByRole('tab', { name: /^Bar/ })).toHaveAttribute('aria-selected', 'true');
    await page.getByRole('button', { name: 'Publish' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Publish' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Done' }).click();
    await expect(departmentTabs().getByRole('tab')).toHaveText(['KitchenPublished', 'BarPublished']);
    const linkPage = await openSamsStaffLink();
    const shifts = linkPage.getByRole('region', { name: 'Your upcoming Shifts' }).getByRole('listitem');
    await expect(shifts).toContainText(['Kitchen · Chef', 'Bar · Bartender']);
    await linkPage.close();
  });
});
