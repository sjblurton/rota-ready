import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { openPageIn, phoneOptions, screenshotCloseUp, screenshotStep } from './journey-page';
import {
  addRole,
  addStaffMember,
  createVenue,
  editStaffMember,
  logIn,
  setStaffMemberNote,
  setStaffMemberRoles,
  signUpOwner,
  type Owner,
} from './seed';

const venueName = 'The Fleece';

let context: BrowserContext;
let page: Page;
let owner: Owner;
let venueId: string;
let chefId: string;
let floorId: string;

test.beforeAll(async ({ browser, baseURL }) => {
  owner = await signUpOwner(baseURL);
  venueId = (await createVenue(owner, { name: venueName, timeZone: 'Europe/London' })).id;
  chefId = (await addRole(owner, { venueId, name: 'Chef' })).id;
  floorId = (await addRole(owner, { venueId, name: 'Floor' })).id;
  await addRole(owner, { venueId, name: 'Cellar' });
  context = await browser.newContext(phoneOptions(browser));
  page = await openPageIn(context);
  await logIn(page, owner, venueName);
});

test.afterEach(async ({ browserName }, testInfo) => {
  await screenshotStep(page, { browserName, testInfo });
});

test.afterAll(async () => {
  await context.close();
  await owner.api.dispose();
});

test.describe.serial('when somebody else changes the name before the Owner saves the details', () => {
  test.beforeAll(async () => {
    const staffMemberId = await openSectionOf('Kit Lane', 'Details');
    const contact = { name: 'Kit Lane-Webb', email: 'Kit.Lane@example.com', phone: null };
    await editStaffMember(owner, { venueId, staffMemberId, contact });
    await page.getByLabel('Phone (optional)').fill('07700 900123');
  });

  test('Save says what they changed', async ({ browserName }, testInfo) => {
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByRole('alertdialog')).toContainText('Name: Kit Lane-Webb (was Kit Lane)');
    await screenshotCloseUp(page.getByRole('alertdialog'), { name: 'phone-details-changed', browserName, testInfo });
  });

  test('OK keeps the typed phone number', async () => {
    await page.getByRole('alertdialog').getByRole('button', { name: 'OK' }).click();
    await expect(page.getByLabel('Phone (optional)')).toHaveValue('07700 900123');
  });
});

test.describe.serial('when somebody else changes the Roles before the Owner saves them', () => {
  test.beforeAll(async () => {
    const staffMemberId = await openSectionOf('Jo Marsh', 'Roles');
    const roles = { roleIds: [chefId, floorId], usualRoleId: chefId };
    await setStaffMemberRoles(owner, { venueId, staffMemberId, roles });
    await page.getByRole('checkbox', { name: 'Cellar' }).check();
  });

  test('Save says what they changed', async () => {
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByRole('alertdialog')).toContainText('Roles: Chef, Floor (was Chef)');
  });

  test('OK keeps the ticked Role', async () => {
    await page.getByRole('alertdialog').getByRole('button', { name: 'OK' }).click();
    await expect(page.getByRole('checkbox', { name: 'Cellar' })).toBeChecked();
  });
});

test.describe.serial('when somebody else changes the note before the Owner saves it', () => {
  test.beforeAll(async () => {
    const staffMemberId = await openSectionOf('Ava Reed', 'Note');
    await setStaffMemberNote(owner, { venueId, staffMemberId, note: 'No closes.' });
    await page.getByLabel('Note (optional)').fill('Trains new bar staff.');
  });

  test('Save says what they changed', async () => {
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByRole('alertdialog')).toContainText('Note: No closes. (was none)');
  });

  test('OK keeps what was typed', async () => {
    await page.getByRole('alertdialog').getByRole('button', { name: 'OK' }).click();
    await expect(page.getByLabel('Note (optional)')).toHaveValue('Trains new bar staff.');
  });
});

test.describe.serial('when somebody else changes only the note before the Owner saves the details', () => {
  test.beforeAll(async () => {
    const staffMemberId = await openSectionOf('Lee Park', 'Details');
    await setStaffMemberNote(owner, { venueId, staffMemberId, note: 'No closes.' });
    await page.getByRole('textbox', { name: 'Name', exact: true }).fill('Lee Parker');
  });

  test('Save saves the name', async () => {
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByRole('dialog', { name: 'Lee Parker' })).toBeVisible();
  });

  test('says nothing', async () => {
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
  });
});

async function openSectionOf(name: string, section: 'Details' | 'Roles' | 'Note') {
  const { id } = await addStaffMember(owner, venueId, {
    name,
    roleId: chefId,
    email: `${name.replaceAll(' ', '.')}@example.com`,
  });
  await page.goto(`/venues/${venueId}/staff`);
  await page.getByRole('button', { name: new RegExp(name) }).click();
  await page
    .getByRole('dialog', { name })
    .getByRole('button', { name: new RegExp(`^${section}`) })
    .click();
  return id;
}
