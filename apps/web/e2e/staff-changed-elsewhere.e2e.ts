import { expect, test, type Page } from '@playwright/test';
import { openJourneyPage, screenshotCloseUp, screenshotStep } from './journey-page';
import {
  addRole,
  addStaffMember,
  archiveRole,
  createVenue,
  editStaffMember,
  logIn,
  setStaffMemberHours,
  setStaffMemberNote,
  setStaffMemberRoles,
  signUpOwner,
  type Owner,
} from './seed';

const venueName = 'The Wheatsheaf';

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
  page = await openJourneyPage(browser);
  await logIn(page, owner, venueName);
});

test.afterEach(async ({ browserName }, testInfo) => {
  await screenshotStep(page, { browserName, testInfo });
});

test.afterAll(async () => {
  await page.close();
  await owner.api.dispose();
});

test.describe.serial('when somebody else changes the name before the Owner saves the details', () => {
  test.beforeAll(async () => {
    const staffMemberId = await openSectionOf('Kit Lane', 'Details');
    const contact = { name: 'Kit Lane-Webb', email: 'Kit.Lane@example.com', phone: null };
    await editStaffMember(owner, { venueId, staffMemberId, contact });
    await page
      .locator('form')
      .filter({ has: page.getByRole('button', { name: 'Save details' }) })
      .getByLabel('Phone (optional)')
      .fill('07700 900123');
  });

  test('Save details says what they changed', async ({ browserName }, testInfo) => {
    await page.getByRole('button', { name: 'Save details' }).click();
    await expect(page.getByRole('alertdialog')).toContainText('Name: Kit Lane-Webb (was Kit Lane)');
    await screenshotCloseUp(page.getByRole('alertdialog'), { name: 'details-changed', browserName, testInfo });
  });

  test('leaves out what they did not change', async () => {
    await expect(page.getByRole('alertdialog')).not.toContainText('Email:');
  });

  test('OK shows their name', async () => {
    await page.getByRole('alertdialog').getByRole('button', { name: 'OK' }).click();
    await expect(
      page
        .locator('form')
        .filter({ has: page.getByRole('button', { name: 'Save details' }) })
        .getByRole('textbox', { name: 'Name', exact: true }),
    ).toHaveValue('Kit Lane-Webb');
  });

  test('keeps the typed phone number', async () => {
    await expect(
      page
        .locator('form')
        .filter({ has: page.getByRole('button', { name: 'Save details' }) })
        .getByLabel('Phone (optional)'),
    ).toHaveValue('07700 900123');
  });

  test('Save details then saves the typed phone number', async () => {
    await page.getByRole('button', { name: 'Save details' }).click();
    await expect(page.getByRole('button', { name: /^Details/ })).toContainText('07700 900123');
  });

  test('keeps their name once saved', async () => {
    await expect(page.getByRole('region', { name: 'Kit Lane-Webb' })).toBeVisible();
  });
});

test.describe.serial('when somebody else changes the Roles before the Owner saves them', () => {
  test.beforeAll(async () => {
    const staffMemberId = await openSectionOf('Jo Marsh', 'Roles');
    const porterId = (await addRole(owner, { venueId, name: 'Porter' })).id;
    const roles = { roleIds: [chefId, porterId], usualRoleId: chefId };
    await setStaffMemberRoles(owner, { venueId, staffMemberId, roles });
    await page.getByRole('checkbox', { name: 'Cellar' }).check();
  });

  test('Save Roles says what they changed', async ({ browserName }, testInfo) => {
    await page.getByRole('button', { name: 'Save Roles' }).click();
    await expect(page.getByRole('alertdialog')).toContainText('Roles: Chef, Porter (was Chef)');
    await screenshotCloseUp(page.getByRole('alertdialog'), { name: 'roles-changed', browserName, testInfo });
  });

  test('OK keeps the ticked Role', async () => {
    await page.getByRole('alertdialog').getByRole('button', { name: 'OK' }).click();
    await expect(page.getByRole('checkbox', { name: 'Cellar' })).toBeChecked();
  });

  test('offers the Role they made', async () => {
    await expect(page.getByRole('checkbox', { name: 'Porter' })).toBeVisible();
  });

  test('Save Roles then saves the ticked Role', async () => {
    await page.getByRole('button', { name: 'Save Roles' }).click();
    await expect(page.getByRole('button', { name: /^Roles/ })).toContainText('Cellar');
  });

  test('keeps the Role they added once saved', async () => {
    await expect(page.getByRole('button', { name: /^Roles/ })).toContainText('Porter');
  });
});

test.describe.serial('when somebody else archives a held Role before the Owner saves the Roles', () => {
  test.beforeAll(async () => {
    const doorId = (await addRole(owner, { venueId, name: 'Door' })).id;
    await openSectionOf('Sol Ekberg', 'Roles', [chefId, doorId]);
    await archiveRole(owner, { venueId, roleId: doorId });
    await page.getByRole('checkbox', { name: 'Cellar' }).check();
    await page.getByRole('button', { name: 'Save Roles' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'OK' }).click();
  });

  test('Save Roles then saves the ticked Role', async () => {
    await page.getByRole('button', { name: 'Save Roles' }).click();
    await expect(page.getByRole('button', { name: /^Roles/ })).toContainText('Cellar');
  });
});

test.describe.serial('when somebody else changes the note before the Owner saves it', () => {
  test.beforeAll(async () => {
    const staffMemberId = await openSectionOf('Ava Reed', 'Note');
    await setStaffMemberNote(owner, { venueId, staffMemberId, note: 'No closes.' });
    await page.getByLabel('Note (optional)').fill('Trains new bar staff.');
  });

  test('Save note says what they changed', async ({ browserName }, testInfo) => {
    await page.getByRole('button', { name: 'Save note' }).click();
    await expect(page.getByRole('alertdialog')).toContainText('Note: No closes. (was none)');
    await screenshotCloseUp(page.getByRole('alertdialog'), { name: 'note-changed', browserName, testInfo });
  });

  test('OK keeps what was typed', async () => {
    await page.getByRole('alertdialog').getByRole('button', { name: 'OK' }).click();
    await expect(page.getByLabel('Note (optional)')).toHaveValue('Trains new bar staff.');
  });

  test('Save note then saves it', async () => {
    await page.getByRole('button', { name: 'Save note' }).click();
    await expect(page.getByRole('button', { name: /^Note/ })).toHaveText('NoteTrains new bar staff.');
  });
});

test.describe.serial('when somebody else changes only the note before the Owner saves the details', () => {
  test.beforeAll(async () => {
    const staffMemberId = await openSectionOf('Lee Park', 'Details');
    await setStaffMemberNote(owner, { venueId, staffMemberId, note: 'No closes.' });
    await page
      .locator('form')
      .filter({ has: page.getByRole('button', { name: 'Save details' }) })
      .getByRole('textbox', { name: 'Name', exact: true })
      .fill('Lee Parker');
  });

  test('Save details saves the name', async () => {
    await page.getByRole('button', { name: 'Save details' }).click();
    await expect(page.getByRole('region', { name: 'Lee Parker' })).toBeVisible();
  });

  test('says nothing', async () => {
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
  });

  test('keeps their note', async () => {
    await expect(page.getByRole('button', { name: /^Note/ })).toHaveText('NoteNo closes.');
  });
});

test.describe.serial('when somebody else changes only the hours before the Owner saves the Roles', () => {
  test.beforeAll(async () => {
    const staffMemberId = await openSectionOf('Noor Vance', 'Roles');
    const hours = { targetHours: 20, maximumHours: 30 };
    await setStaffMemberHours(owner, { venueId, staffMemberId, hours });
    await page.getByRole('checkbox', { name: 'Floor' }).check();
  });

  test('Save Roles saves them', async () => {
    await page.getByRole('button', { name: 'Save Roles' }).click();
    await expect(page.getByRole('button', { name: /^Roles/ })).toContainText('Floor');
  });

  test('says nothing', async () => {
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
  });

  test('keeps their hours', async () => {
    await expect(page.getByRole('button', { name: /^Hours/ })).toHaveText('Hours20 target · 30 max');
  });
});

test.describe.serial('when somebody else changes only the Roles before the Owner saves the note', () => {
  test.beforeAll(async () => {
    const staffMemberId = await openSectionOf('Ria Holt', 'Note');
    const roles = { roleIds: [chefId, floorId], usualRoleId: chefId };
    await setStaffMemberRoles(owner, { venueId, staffMemberId, roles });
    await page.getByLabel('Note (optional)').fill('No closes.');
  });

  test('Save note saves it', async () => {
    await page.getByRole('button', { name: 'Save note' }).click();
    await expect(page.getByRole('button', { name: /^Note/ })).toHaveText('NoteNo closes.');
  });

  test('says nothing', async () => {
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
  });

  test('keeps their Roles', async () => {
    await expect(page.getByRole('button', { name: /^Roles/ })).toContainText('Floor');
  });
});

test.describe.serial("when the Owner types another Staff Member's email into Details", () => {
  test.beforeAll(async () => {
    await addStaffMember(owner, venueId, { name: 'Mo Reyes', roleId: chefId, email: 'mo@example.com' });
    await openSectionOf('Di Falk', 'Details');
    await page
      .locator('form')
      .filter({ has: page.getByRole('button', { name: 'Save details' }) })
      .getByLabel('Email')
      .fill('mo@example.com');
  });

  test('Save details says so under the email', async () => {
    await page.getByRole('button', { name: 'Save details' }).click();
    await expect(
      page
        .locator('form')
        .filter({ has: page.getByRole('button', { name: 'Save details' }) })
        .getByLabel('Email'),
    ).toHaveAccessibleDescription('Another Staff Member already uses this email.');
  });
});

async function openSectionOf(name: string, section: 'Details' | 'Roles' | 'Note', roleIds = [chefId]) {
  const { id } = await addStaffMember(owner, venueId, {
    name,
    roleId: chefId,
    email: `${name.replaceAll(' ', '.')}@example.com`,
  });
  await setStaffMemberRoles(owner, { venueId, staffMemberId: id, roles: { roleIds, usualRoleId: chefId } });
  await page.goto(`/venues/${venueId}/staff`);
  await page.getByRole('button', { name: `edit ${name}'s hours` }).click();
  await page.getByRole('button', { name: new RegExp(`^${section}`) }).click();
  return id;
}
