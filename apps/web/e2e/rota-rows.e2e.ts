import { addDays } from '@rota-ready/shared';
import { expect, test, type Page } from '@playwright/test';
import { openJourneyPage, screenshotStep } from './journey-page';
import {
  addDepartment,
  addRole,
  addRoleToDepartment,
  addStaffMember,
  createVenue,
  logIn,
  signUpOwner,
  thisWeekShownTo,
  type Owner,
} from './seed';

const venueName = 'The Rose & Crown';
const timeZone = 'Europe/London';

test.describe.serial('Add row brings in anyone at the Venue', () => {
  let page: Page;
  let owner: Owner;
  let venueId: string;
  let nextWeek: string;

  function departmentTabs() {
    return page.getByRole('tablist', { name: 'Departments' });
  }

  function addRowSelect() {
    return page.getByLabel('Add a row');
  }

  function rotaRow(name: string) {
    return page.getByRole('table', { name: 'Rota' }).getByRole('row', { name });
  }

  function newStaffMemberButton() {
    return page.getByRole('button', { name: 'Add a new Staff Member' });
  }

  function rolesOf(name: string) {
    return page.getByRole('button', { name: `edit ${name}'s Roles` });
  }

  async function openBar() {
    await departmentTabs().getByRole('tab', { name: /^Bar/ }).click();
    await page.waitForURL(new RegExp(String.raw`/rota/${nextWeek}\?department=`));
    await expect(departmentTabs().getByRole('tab', { name: /^Bar/ })).toHaveAttribute('aria-selected', 'true');
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone });
    venueId = venue.id;
    await addDepartment(owner, venueId, { name: 'Bar', currentDepartmentName: 'Kitchen' });
    const chef = await addRole(owner, { venueId, name: 'Chef' });
    const bartender = await addRoleToDepartment(owner, { venueId, name: 'Bartender', departmentName: 'Bar' });
    await addRoleToDepartment(owner, { venueId, name: 'Barback', departmentName: 'Bar' });
    await addStaffMember(owner, venueId, { name: 'Sam Jones', roleId: chef.id, email: 'sam@example.com' });
    await addStaffMember(owner, venueId, { name: 'Alex Smith', roleId: bartender.id, email: 'alex@example.com' });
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

  test("lists only Kitchen's Staff Members in Add row, with Show everyone at the Venue", async () => {
    await page.goto(`/venues/${venueId}/rota/${nextWeek}`);
    await expect(departmentTabs().getByRole('tab', { name: /^Kitchen/ })).toHaveAttribute('aria-selected', 'true');
    await expect(addRowSelect().getByRole('option', { name: 'Alex Smith', exact: false })).toHaveCount(0);
    await expect(addRowSelect().getByRole('option', { name: 'Show everyone at the Venue' })).toHaveCount(1);
  });

  test('shows Alex from Bar once Show everyone at the Venue is picked, and says Chef will be added', async () => {
    await addRowSelect().selectOption({ label: 'Show everyone at the Venue' });
    await expect(addRowSelect()).toHaveValue('');
    await addRowSelect().selectOption({ label: 'Alex Smith (Bartender)' });
    await expect(page.getByText("Adds Chef to Alex Smith's Roles. Their usual Role stays the same.")).toBeVisible();
    await expect(page.getByLabel('Role on this Rota')).toHaveCount(0);
  });

  test('adds Alex as a row on Kitchen', async () => {
    await page.getByRole('button', { name: 'Add row' }).click();
    await expect(rotaRow('Alex Smith')).toBeVisible();
  });

  test("asks which of Bar's Roles to give Sam, who works only in Kitchen", async () => {
    await openBar();
    await addRowSelect().selectOption({ label: 'Show everyone at the Venue' });
    await addRowSelect().selectOption({ label: 'Sam Jones (Chef)' });
    await page.getByRole('button', { name: 'Add row' }).click();
    await expect(page.getByText('This field is required.')).toBeVisible();
    await expect(page.getByLabel('Role on this Rota').getByRole('option')).toHaveText([
      'Choose a Role',
      'Barback',
      'Bartender',
    ]);
  });

  test('adds Sam as a row on Bar once a Role is chosen', async () => {
    await page.getByLabel('Role on this Rota').selectOption({ label: 'Barback' });
    await page.getByRole('button', { name: 'Add row' }).click();
    await expect(rotaRow('Sam Jones')).toBeVisible();
    await expect(page.getByLabel('Role on this Rota')).toHaveCount(0);
  });

  test("lists only Bar's Roles in the new Staff Member form", async () => {
    await newStaffMemberButton().click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('combobox', { name: 'Role', exact: true }).click();
    await expect(page.getByRole('listbox').getByRole('option')).toHaveText(['Barback', 'Bartender']);
    await page.getByRole('option', { name: 'Barback', exact: true }).click();
  });

  test('adds Jo as a new Staff Member and as a row on Bar', async () => {
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Name').fill('Jo Bloggs');
    await dialog.getByLabel('Email').fill('jo@example.com');
    await dialog.getByRole('button', { name: 'Add staff member' }).click();
    await expect(dialog).toHaveCount(0);
    await expect(rotaRow('Jo Bloggs')).toBeVisible();
  });

  test('shows the added Roles on the Staff tab, with usual Roles unchanged, and Jo listed', async () => {
    await page.getByRole('tab', { name: 'Staff' }).click();
    await expect(rolesOf('Alex Smith')).toHaveAccessibleName("Bar: Bartender, Kitchen: Chef, edit Alex Smith's Roles");
    await expect(rolesOf('Sam Jones')).toHaveAccessibleName("Kitchen: Chef, Bar: Barback, edit Sam Jones's Roles");
    await expect(rolesOf('Jo Bloggs')).toHaveAccessibleName("Bar: Barback, edit Jo Bloggs's Roles");
  });

  test("can't add a new Staff Member from Add row once the Venue has 15", async () => {
    const cellar = (await addRoleToDepartment(owner, { venueId, name: 'Cellar', departmentName: 'Bar' })).id;
    for (let number = 4; number <= 15; number++) {
      const name = `Staff Member ${String(number).padStart(2, '0')}`;
      await addStaffMember(owner, venueId, { name, roleId: cellar, email: `staff-${number}@example.com` });
    }
    await page.goto(`/venues/${venueId}/rota/${nextWeek}`);
    await expect(newStaffMemberButton()).toBeDisabled();
    await expect(
      page.getByText('This Venue has reached its Staff Member limit. Archive someone who has left to add someone new.'),
    ).toBeVisible();
  });
});
