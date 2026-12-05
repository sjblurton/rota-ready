import { addDays, formatLocalDate } from '@rota-ready/shared';
import { expect, test, type Page } from '@playwright/test';
import { openJourneyPage, screenshotStep } from './journey-page';
import {
  addRole,
  addRoleToDepartment,
  addStaffMember,
  createVenue,
  logIn,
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

  function addShiftForm() {
    return page.locator('form').filter({ has: page.getByRole('button', { name: 'Add Shift' }) });
  }

  async function addSamsShift(day: string, role?: string) {
    const form = addShiftForm();
    await form.getByLabel('Staff Member').selectOption({ label: 'Sam Jones' });
    await form.getByLabel('Day').selectOption({ label: formatLocalDate(day) });
    await form.getByLabel('Start').selectOption('09:00');
    await form.getByLabel('End').selectOption('17:00');
    if (role) {
      await form.getByRole('combobox', { name: 'Role', exact: true }).click();
      await page.getByRole('option', { name: role, exact: true }).click();
    }
    await form.getByRole('button', { name: 'Add Shift' }).click();
  }

  async function openSamsStaffLink() {
    const linkPage = await page.context().browser()?.newPage();
    if (!linkPage) throw new Error('No browser to open the Staff Link in');
    await linkPage.goto(await staffLinkOf(owner, venueId, samId));
    await expect(linkPage.getByRole('heading', { level: 1 })).toHaveText('Hi Sam');
    return linkPage;
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone });
    venueId = venue.id;
    const chef = await addRole(owner, venueId, 'Chef');
    samId = (await addStaffMember(owner, venueId, { name: 'Sam Jones', roleId: chef.id, email: 'sam@example.com' })).id;
    page = await openJourneyPage(browser);
    await logIn(page, owner, venueName);
    nextWeek = addDays(await thisWeekShownTo(page, venueId), 7);
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, browserName, testInfo);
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
    await dialog.getByLabel("You're splitting your Rota. What should the current one be called?").fill('Kitchen');
    await dialog.getByLabel('Name of the new Department').fill('Bar');
    await dialog.getByRole('button', { name: 'Add Department' }).click();
    await expect(dialog).toHaveCount(0);
    await addRoleToDepartment(owner, venueId, 'Bartender', 'Bar');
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
    await page.waitForURL(new RegExp(`/rota/${nextWeek}\\?department=`));
    await expect(page.getByRole('button', { name: /^Edit Sam Jones's Shift/ })).toHaveCount(0);
  });

  test("lists Bar's Roles first in the Shift form's Role picker", async () => {
    await addShiftForm().getByRole('combobox', { name: 'Role', exact: true }).click();
    await expect(page.getByRole('listbox').getByRole('option').first()).toHaveText('Bartender');
    await page.keyboard.press('Escape');
  });

  test("adds Sam's Tuesday Bartender Shift to Bar", async () => {
    await addSamsShift(addDays(nextWeek, 1), 'Bartender');
    await expect(page.getByRole('button', { name: /^Edit Sam Jones's Shift/ })).toHaveCount(1);
  });

  test("previews an Until close Shift ending at its own Department's close", async () => {
    const wednesday = { weekdays: [3] };
    await setDepartmentHours(owner, venueId, 'Kitchen', {
      ...wednesday,
      periods: [{ opensAt: '12:00', closesAt: '22:00' }],
      closeDownMinutes: 60,
    });
    await setDepartmentHours(owner, venueId, 'Bar', {
      ...wednesday,
      periods: [{ opensAt: '17:00', closesAt: '01:00' }],
      closeDownMinutes: 30,
    });
    await page.reload();
    const form = addShiftForm();
    await form.getByLabel('Staff Member').selectOption({ label: 'Sam Jones' });
    await form.getByLabel('Day').selectOption({ label: formatLocalDate(addDays(nextWeek, 2)) });
    await form.getByLabel('Start').selectOption('18:00');
    await form.getByRole('checkbox', { name: 'Until close' }).click();
    await form.getByRole('combobox', { name: 'Role', exact: true }).click();
    await page.getByRole('option', { name: 'Bartender', exact: true }).click();
    await expect(form).toContainText("Ends at 01:30: close plus 30 minutes' Close-down Time.");
    await form.getByRole('combobox', { name: 'Role', exact: true }).click();
    await page.getByRole('option', { name: /^Chef/ }).click();
    await expect(form).toContainText("Ends at 23:00: close plus 60 minutes' Close-down Time.");
  });

  test('Publishes Kitchen while Bar stays a Draft', async () => {
    await departmentTabs().getByRole('tab', { name: /^Kitchen/ }).click();
    await page.getByRole('button', { name: 'Publish' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Publish' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Done' }).click();
    await expect(departmentTabs().getByRole('tab')).toHaveText(['KitchenPublished', 'BarDraft']);
  });

  test("shows Sam only Kitchen's Shift on their Staff Link", async () => {
    const linkPage = await openSamsStaffLink();
    const shifts = linkPage.getByRole('list', { name: 'Your upcoming Shifts' }).getByRole('listitem');
    await expect(shifts).toHaveCount(1);
    await expect(shifts).toContainText(['Kitchen · Chef']);
    await linkPage.close();
  });

  test("Publishes Bar too, and Sam's Staff Link lists both Shifts with their Departments", async () => {
    await departmentTabs().getByRole('tab', { name: /^Bar/ }).click();
    await page.getByRole('button', { name: 'Publish' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Publish' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Done' }).click();
    await expect(departmentTabs().getByRole('tab')).toHaveText(['KitchenPublished', 'BarPublished']);
    const linkPage = await openSamsStaffLink();
    const shifts = linkPage.getByRole('list', { name: 'Your upcoming Shifts' }).getByRole('listitem');
    await expect(shifts).toContainText(['Kitchen · Chef', 'Bar · Bartender']);
    await linkPage.close();
  });
});
