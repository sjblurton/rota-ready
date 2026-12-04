import { expect, test, type Page } from '@playwright/test';
import { openJourneyPage, screenshotStep } from './journey-page';
import { addRole, addStaffMember, createVenue, logIn, signUpOwner, type Owner } from './seed';

const venueName = 'The Lamb & Flag';
const timeZone = 'Europe/London';

test.describe.serial('Adding, renaming and archiving Departments on the Settings tab', () => {
  let page: Page;
  let owner: Owner;

  function dialog() {
    return page.getByRole('dialog');
  }

  function departmentRows() {
    return page.getByRole('list', { name: 'Departments' }).getByRole('listitem');
  }

  function roleBadges(listName: string) {
    return page.getByRole('tabpanel').getByRole('list', { name: listName, exact: true }).getByRole('listitem');
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone });
    const chef = await addRole(owner, venue.id, 'Chef');
    await addRole(owner, venue.id, 'Bartender');
    await addStaffMember(owner, venue.id, { name: 'Sam Jones', roleId: chef.id, email: 'sam@example.com' });
    page = await openJourneyPage(browser);
    await logIn(page, owner, venueName);
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, browserName, testInfo);
  });

  test('shows only "Add a Department" while the Venue has one Department', async () => {
    await page.getByRole('tab', { name: 'Settings' }).click();
    await expect(page.getByRole('button', { name: 'Add a Department' })).toBeVisible();
    await expect(page.getByRole('list', { name: 'Departments' })).toHaveCount(0);
    await expect(roleBadges('Roles')).toHaveText(['Bartender', 'Chef']);
  });

  test('asks what the current Department should be called, prefilled Main', async () => {
    await page.getByRole('button', { name: 'Add a Department' }).click();
    await expect(
      dialog().getByLabel("You're splitting your Rota. What should the current one be called?"),
    ).toHaveValue('Main');
  });

  test('refuses a new Department with the name chosen for the current one', async () => {
    await dialog().getByLabel("You're splitting your Rota. What should the current one be called?").fill('Kitchen');
    await dialog().getByLabel('Name of the new Department').fill('kitchen');
    await dialog().getByRole('button', { name: 'Add Department' }).click();
    await expect(dialog().getByText('This Venue already has a Department with that name.')).toBeVisible();
  });

  test('adds Bar and renames Main to Kitchen in one go', async () => {
    await dialog().getByLabel('Name of the new Department').fill('Bar');
    await dialog().getByRole('button', { name: 'Add Department' }).click();
    await expect(dialog()).toHaveCount(0);
    await expect(departmentRows()).toHaveText([/^Kitchen/, /^Bar/]);
    await expect(page.getByText('2 of 20 Departments')).toBeVisible();
  });

  test('groups the Roles by Department, with Bar still empty', async () => {
    await expect(roleBadges('Roles in Kitchen')).toHaveText(['Bartender', 'Chef']);
    await expect(page.getByText('No Roles in Bar yet.')).toBeVisible();
  });

  test('adds Barista to Bar in Manage Roles', async () => {
    await page.getByRole('button', { name: 'Manage Roles' }).click();
    await dialog().getByLabel('Department', { exact: true }).selectOption({ label: 'Bar' });
    await dialog().getByLabel('New Role').fill('Barista');
    await dialog().getByRole('button', { name: 'Add Role' }).click();
    await expect(dialog().getByRole('list', { name: 'Roles in Bar' }).getByRole('listitem')).toHaveText([/^Barista/]);
    await dialog().getByRole('button', { name: 'Close' }).click();
    await expect(roleBadges('Roles in Bar')).toHaveText(['Barista']);
  });

  test('renames Bar to Bar & Terrace', async () => {
    const departments = page.getByRole('list', { name: 'Departments' });
    await departments.getByRole('button', { name: 'Rename Bar' }).click();
    await departments.getByLabel('New name for Bar').fill('Bar & Terrace');
    await departments.getByRole('button', { name: 'Save' }).click();
    await expect(departmentRows()).toHaveText([/^Kitchen/, /^Bar & Terrace/]);
    await expect(roleBadges('Roles in Bar & Terrace')).toHaveText(['Barista']);
  });

  test('offers to add a Role on the fly to either Department from the Shift form', async () => {
    await page.getByRole('tab', { name: 'Rota' }).click();
    await page.waitForURL(/\/rota\/\d{4}-\d{2}-\d{2}$/);
    const form = page.locator('form').filter({ has: page.getByRole('button', { name: 'Add Shift' }) });
    await form.getByRole('combobox', { name: 'Role', exact: true }).click();
    await page.getByRole('combobox', { name: 'Find or add a Role' }).fill('Runner');
    await expect(page.getByRole('listbox').getByRole('option')).toHaveText([
      'Add "Runner" to Kitchen',
      'Add "Runner" to Bar & Terrace',
    ]);
  });

  test('adds Runner to Bar & Terrace and picks it', async () => {
    await page.getByRole('option', { name: 'Add "Runner" to Bar & Terrace' }).click();
    const form = page.locator('form').filter({ has: page.getByRole('button', { name: 'Add Shift' }) });
    await expect(form.getByRole('combobox', { name: 'Role', exact: true })).toHaveText('Runner');
  });

  test('keeps the Departments and their Roles after a reload', async () => {
    await page.getByRole('tab', { name: 'Settings' }).click();
    await page.reload();
    await expect(departmentRows()).toHaveText([/^Kitchen/, /^Bar & Terrace/]);
    await expect(roleBadges('Roles in Bar & Terrace')).toHaveText(['Barista', 'Runner']);
  });

  test('moves Runner from Bar & Terrace to Kitchen in Manage Roles', async () => {
    await page.getByRole('button', { name: 'Manage Roles' }).click();
    await dialog().getByRole('button', { name: 'Move Runner to another Department' }).click();
    await dialog().getByLabel('Move Runner to').selectOption({ label: 'Kitchen' });
    await dialog().getByRole('button', { name: 'Move', exact: true }).click();
    await expect(dialog().getByRole('list', { name: 'Roles in Kitchen' }).getByRole('listitem')).toHaveText([
      /^Bartender/,
      /^Chef/,
      /^Runner/,
    ]);
    await expect(dialog().getByRole('list', { name: 'Roles in Bar & Terrace' }).getByRole('listitem')).toHaveText([
      /^Barista/,
    ]);
  });

  test('refuses to archive Bar & Terrace while Barista is still in it', async () => {
    await dialog().getByRole('button', { name: 'Close' }).click();
    const departments = page.getByRole('list', { name: 'Departments' });
    await departments.getByRole('button', { name: 'Archive Bar & Terrace' }).click();
    await departments.getByRole('button', { name: 'Archive', exact: true }).click();
    await expect(departments.getByRole('alert')).toHaveText(
      'This Department still has Roles. Move each one to another Department or archive it in Manage Roles, then archive the Department.',
    );
  });

  test('archives Bar & Terrace once Barista is archived, and hides Departments again', async () => {
    await page.getByRole('list', { name: 'Departments' }).getByRole('button', { name: 'Cancel' }).click();
    await page.getByRole('button', { name: 'Manage Roles' }).click();
    await dialog().getByRole('button', { name: 'Archive Barista' }).click();
    await dialog().getByRole('button', { name: 'Archive', exact: true }).click();
    await dialog().getByRole('button', { name: 'Close' }).click();
    const departments = page.getByRole('list', { name: 'Departments' });
    await departments.getByRole('button', { name: 'Archive Bar & Terrace' }).click();
    await departments.getByRole('button', { name: 'Archive', exact: true }).click();
    await expect(page.getByRole('list', { name: 'Departments' })).toHaveCount(0);
    await expect(roleBadges('Roles')).toHaveText(['Bartender', 'Chef', 'Runner']);
  });

  test('shows the Rota without Department tabs', async () => {
    await page.getByRole('tab', { name: 'Rota' }).click();
    await page.waitForURL(/\/rota\/\d{4}-\d{2}-\d{2}$/);
    await expect(page.getByRole('button', { name: 'Add Shift' })).toBeVisible();
    await expect(page.getByRole('tablist', { name: 'Departments' })).toHaveCount(0);
  });
});
