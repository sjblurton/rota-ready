import { apiErrorCode } from '@rota-ready/shared';
import { expect, test, type Page } from '@playwright/test';
import { openPageIn, screenshotCloseUp, screenshotStep } from '../journey-page';
import { addRole, addStaffMember, createVenue, logIn, signUpOwner } from '../seed';
import { resizeWindow } from '../resize-window';
import { closeSettings, openSettingsTab, phone390, pressBack, setUpSettings, timeZone, type Settings } from './setup';

const landscape = { width: 844, height: 390 };

let settings: Settings;

test.beforeAll(async ({ browser, baseURL }) => {
  settings = await setUpSettings(browser, baseURL);
});

test.afterAll(async () => {
  await closeSettings(settings);
});

test.describe.serial('when the Owner opens a Role', () => {
  test.beforeAll(async () => {
    await openSettingsTab(settings.page, settings.venueId);
  });

  test('Roles opens on a page of its own', async ({ browserName }, testInfo) => {
    await settings.page
      .getByRole('list', { name: 'Settings' })
      .getByRole('button', { name: /^Roles/ })
      .click();
    await expect(dialog('Roles')).toBeVisible();
    await screenshotStep(settings.page, { browserName, testInfo });
  });

  test('Kitchen lists its Role', async () => {
    await expect(dialog('Roles').getByRole('list', { name: 'Roles in Kitchen' })).toContainText('Chef');
  });

  test('a Department with no Roles has no list', async () => {
    await expect(dialog('Roles').getByRole('list', { name: 'Roles in Bar' })).toBeHidden();
  });

  test('the Role opens full screen on a page of its own', async ({ browserName }, testInfo) => {
    await dialog('Roles').getByRole('button', { name: 'Chef' }).click();
    await expectFillsTheScreen('Chef', phone390);
    await screenshotStep(settings.page, { browserName, testInfo, name: 'role' });
  });

  test('the Role page has no description', async () => {
    await expect(dialog('Chef')).toHaveAccessibleDescription('');
  });

  test('the heading takes focus', async () => {
    await expect(dialog('Chef').getByRole('heading', { name: 'Chef' })).toBeFocused();
  });

  test('the page has no Cancel button', async () => {
    await expect(dialog('Chef').getByRole('button', { name: 'Cancel' })).toHaveCount(0);
  });

  test('Back returns to Roles', async () => {
    await pressBack(settings.page);
    await expect(dialog('Chef')).toBeHidden();
    await expect(dialog('Roles')).toBeVisible();
  });

  test('a second Back returns to the menu', async () => {
    await pressBack(settings.page);
    await expect(dialog('Roles')).toBeHidden();
    await expect(settings.page.getByRole('list', { name: 'Settings' })).toBeVisible();
  });
});

test.describe.serial('when the Owner turns a Role page on its side', () => {
  test.beforeAll(async () => {
    await openSettingsTab(settings.page, settings.venueId);
    await settings.page
      .getByRole('list', { name: 'Settings' })
      .getByRole('button', { name: /^Roles/ })
      .click();
    await dialog('Roles').getByRole('button', { name: 'Chef' }).click();
    await expect(dialog('Chef')).toBeVisible();
  });

  test('the page fills the screen turned on its side', async () => {
    await resizeWindow(settings.page, landscape);
    await expectFillsTheScreen('Chef', landscape);
  });

  test('the page fills the screen turned upright again', async () => {
    await resizeWindow(settings.page, phone390);
    await expectFillsTheScreen('Chef', phone390);
  });
});

test.describe.serial('when the Owner types a new name before choosing a Department', () => {
  test.beforeAll(async () => {
    await openSettingsTab(settings.page, settings.venueId);
    await settings.page
      .getByRole('list', { name: 'Settings' })
      .getByRole('button', { name: /^Roles/ })
      .click();
    await dialog('Roles').getByRole('button', { name: 'Chef' }).click();
    await expect(dialog('Chef')).toBeVisible();
    await dialog('Chef').getByLabel('Name', { exact: true }).fill('Chef de partie');
  });

  test('choosing another Department keeps the typed name', async () => {
    await dialog('Chef').getByLabel('Department', { exact: true }).selectOption('Bar');
    await expect(dialog('Chef').getByLabel('Name', { exact: true })).toHaveValue('Chef de partie');
  });
});

test.describe.serial('when the Owner looks for Save on a Role page', () => {
  test.beforeAll(async () => {
    await openSettingsTab(settings.page, settings.venueId);
    await settings.page
      .getByRole('list', { name: 'Settings' })
      .getByRole('button', { name: /^Roles/ })
      .click();
    await dialog('Roles').getByRole('button', { name: 'Chef' }).click();
    await expect(dialog('Chef')).toBeVisible();
  });

  test('Save sits at the bottom of the screen', async () => {
    const footer = dialog('Chef').locator('[data-slot="dialog-footer"]');
    await expect
      .poll(async () => {
        const box = await footer.boundingBox();
        return (box?.y ?? 0) + (box?.height ?? 0);
      })
      .toBe(phone390.height);
  });

  test('Save is 50 px high', async () => {
    expect((await save().boundingBox())?.height).toBe(50);
  });

  test('Save is the only button at the bottom', async () => {
    await expect(dialog('Chef').locator('[data-slot="dialog-footer"]').getByRole('button')).toHaveCount(1);
  });

  test('Save is off before anything changes', async () => {
    await expect(save()).toBeDisabled();
  });

  test('a new name turns Save on', async () => {
    await dialog('Chef').getByLabel('Name', { exact: true }).fill('Sous Chef');
    await expect(save()).toBeEnabled();
  });

  test('a trailing space turns Save off again', async () => {
    await dialog('Chef').getByLabel('Name', { exact: true }).fill('Chef ');
    await expect(save()).toBeDisabled();
  });

  test('another Department turns Save on', async ({ browserName }, testInfo) => {
    await dialog('Chef').getByLabel('Department', { exact: true }).selectOption('Bar');
    await expect(save()).toBeEnabled();
    await screenshotCloseUp(dialog('Chef'), { name: 'role-page-footer', browserName, testInfo });
  });

  test('the old Department turns Save off again', async () => {
    await dialog('Chef').getByLabel('Department', { exact: true }).selectOption('Kitchen');
    await expect(save()).toBeDisabled();
  });

  test('Back leaves without asking', async () => {
    await pressBack(settings.page);
    await expect(dialog('Chef')).toBeHidden();
    await expect(dialog('Roles')).toBeVisible();
  });
});

test.describe.serial('when the Owner leaves a Role page with a new name', () => {
  test.beforeAll(async () => {
    await openSettingsTab(settings.page, settings.venueId);
    await settings.page
      .getByRole('list', { name: 'Settings' })
      .getByRole('button', { name: /^Roles/ })
      .click();
    await dialog('Roles').getByRole('button', { name: 'Chef' }).click();
    await expect(dialog('Chef')).toBeVisible();
    await dialog('Chef').getByLabel('Name', { exact: true }).fill('Sous Chef');
  });

  test('Back asks before leaving', async () => {
    await dialog('Chef').getByRole('button', { name: 'Back' }).click();
    await expect(settings.page.getByRole('alertdialog', { name: 'Leave without saving?' })).toBeVisible();
  });

  test('Cancel keeps the new name', async () => {
    await settings.page
      .getByRole('alertdialog', { name: 'Leave without saving?' })
      .getByRole('button', { name: 'Cancel' })
      .click();
    await expect(dialog('Chef').getByLabel('Name', { exact: true })).toHaveValue('Sous Chef');
  });

  test('Back asks again', async () => {
    await pressBack(settings.page);
    await expect(settings.page.getByRole('alertdialog', { name: 'Leave without saving?' })).toBeVisible();
  });

  test('Discard changes closes the page', async () => {
    await settings.page
      .getByRole('alertdialog', { name: 'Leave without saving?' })
      .getByRole('button', { name: 'Discard changes' })
      .click();
    await expect(dialog('Chef')).toBeHidden();
  });

  test('focus returns to the Role', async () => {
    await expect(dialog('Roles').getByRole('button', { name: 'Chef' })).toBeFocused();
  });
});

test.describe.serial('when the Owner leaves a Role page with a new Department', () => {
  test.beforeAll(async () => {
    await openSettingsTab(settings.page, settings.venueId);
    await settings.page
      .getByRole('list', { name: 'Settings' })
      .getByRole('button', { name: /^Roles/ })
      .click();
    await dialog('Roles').getByRole('button', { name: 'Chef' }).click();
    await expect(dialog('Chef')).toBeVisible();
    await dialog('Chef').getByLabel('Department', { exact: true }).selectOption('Bar');
  });

  test('Back asks before leaving', async () => {
    await pressBack(settings.page);
    await expect(settings.page.getByRole('alertdialog', { name: 'Leave without saving?' })).toBeVisible();
  });

  test('Discard changes closes the page', async () => {
    await settings.page
      .getByRole('alertdialog', { name: 'Leave without saving?' })
      .getByRole('button', { name: 'Discard changes' })
      .click();
    await expect(dialog('Chef')).toBeHidden();
  });

  test('the question closes too', async () => {
    await expect(settings.page.getByRole('alertdialog', { name: 'Leave without saving?' })).toBeHidden();
  });

  test('focus returns to the Role', async () => {
    await expect(dialog('Roles').getByRole('button', { name: 'Chef' })).toBeFocused();
  });

  test('Back returns to the menu', async () => {
    await pressBack(settings.page);
    await expect(settings.page.getByRole('list', { name: 'Settings' })).toBeVisible();
  });
});

test.describe.serial('when the staff list cannot be fetched', () => {
  const staffList = '**/api/venues/*/staff-members';
  let page: Page;

  test.beforeAll(async ({ browser, baseURL }) => {
    const owner = await signUpOwner(baseURL);
    const venueId = (await createVenue(owner, { name: 'The Plough', timeZone })).id;
    const chef = await addRole(owner, { venueId, name: 'Chef' });
    await addStaffMember(owner, venueId, { name: 'Sam', roleId: chef.id });
    const context = await browser.newContext({ viewport: phone390, hasTouch: true, isMobile: true });
    page = await openPageIn(context);
    await logIn(page, owner, 'The Plough');
    await page.route(staffList, (route) => route.fulfill({ status: 500, json: { code: apiErrorCode.internal_error } }));
    await page.goto(`/venues/${venueId}`);
  });

  test.afterAll(async () => {
    await page.context().close();
  });

  test('Roles still opens with no staff count', async () => {
    await page
      .getByRole('list', { name: 'Settings' })
      .getByRole('button', { name: /^Roles/ })
      .click();
    await expect(
      page.getByRole('dialog', { name: 'Roles', exact: true }).getByRole('button', { name: 'Chef' }),
    ).toHaveText('Chef');
  });

  test('a Role page still opens', async () => {
    await page.getByRole('dialog', { name: 'Roles', exact: true }).getByRole('button', { name: 'Chef' }).click();
    await expect(
      page.getByRole('dialog', { name: 'Chef', exact: true }).getByLabel('Name', { exact: true }),
    ).toBeVisible();
  });

  test('Back closes the Role page', async () => {
    await page.getByRole('dialog', { name: 'Chef', exact: true }).getByRole('button', { name: 'Back' }).click();
    await expect(page.getByRole('dialog', { name: 'Chef', exact: true })).toBeHidden();
  });

  test('a second Back closes Roles', async () => {
    await page.getByRole('dialog', { name: 'Roles', exact: true }).getByRole('button', { name: 'Back' }).click();
    await expect(page.getByRole('dialog', { name: 'Roles', exact: true })).toBeHidden();
  });

  test('opening Roles again counts the staff', async () => {
    await page.unroute(staffList);
    await page
      .getByRole('list', { name: 'Settings' })
      .getByRole('button', { name: /^Roles/ })
      .click();
    await expect(
      page.getByRole('dialog', { name: 'Roles', exact: true }).getByRole('button', { name: 'Chef' }),
    ).toContainText('1 staff');
  });
});

function dialog(name: string) {
  return settings.page.getByRole('dialog', { name, exact: true });
}

function save() {
  return dialog('Chef').locator('[data-slot="dialog-footer"]').getByRole('button', { name: 'Save', exact: true });
}

async function expectFillsTheScreen(name: string, screen: typeof phone390) {
  await expect.poll(() => dialog(name).boundingBox()).toMatchObject({ x: 0, y: 0, ...screen });
}
