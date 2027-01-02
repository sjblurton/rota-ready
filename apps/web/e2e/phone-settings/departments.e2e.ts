import { expect, test } from '@playwright/test';
import { screenshotCloseUp, screenshotStep } from '../journey-page';
import { addDepartment } from '../seed';
import { closeSettings, openSettingsTab, phone390, pressBack, setUpSettings, type Settings } from './setup';

let shared: Settings;
let settings: Settings;

test.beforeAll(async ({ browser, baseURL }) => {
  shared = await setUpSettings(browser, baseURL);
});

test.afterAll(async () => {
  await closeSettings(shared);
});

test.describe.serial('when the Owner opens a Department', () => {
  test.beforeAll(() => {
    settings = shared;
  });

  test('Departments opens on a page of its own', async ({ browserName }, testInfo) => {
    await line('Departments').click();
    await expect(dialog('Departments')).toBeVisible();
    await screenshotStep(settings.page, { browserName, testInfo });
  });

  test('the Department opens on a page of its own', async ({ browserName }, testInfo) => {
    await dialog('Departments').getByRole('button', { name: 'Bar' }).click();
    await expect(dialog('Bar')).toBeVisible();
    await screenshotStep(settings.page, { browserName, testInfo, name: 'department' });
  });

  test('the Department page has no description', async () => {
    await expect(dialog('Bar')).toHaveAccessibleDescription('');
  });

  test('Back returns to Departments', async () => {
    await pressBack(settings.page);
    await expect(dialog('Bar')).toBeHidden();
    await expect(dialog('Departments')).toBeVisible();
  });

  test('a second Back returns to the menu', async () => {
    await pressBack(settings.page);
    await expect(dialog('Departments')).toBeHidden();
    await expect(settings.page.getByRole('list', { name: 'Settings' })).toBeVisible();
  });
});

test.describe.serial('when the Owner looks for Add a Department', () => {
  test.beforeAll(async () => {
    settings = shared;
    await openSettingsTab(settings.page, settings.venueId);
    await line('Departments').click();
  });

  test('the button sits at the bottom of the screen within reach of a thumb', async ({ browserName }, testInfo) => {
    const footer = dialog('Departments').locator('[data-slot="dialog-footer"]');
    await expect
      .poll(async () => {
        const box = await footer.boundingBox();
        return (box?.y ?? 0) + (box?.height ?? 0);
      })
      .toBe(phone390.height);
    await screenshotCloseUp(dialog('Departments'), { name: 'departments-dialog', browserName, testInfo });
  });

  test('the button is 50 px high', async () => {
    const add = dialog('Departments')
      .locator('[data-slot="dialog-footer"]')
      .getByRole('button', { name: 'Add a Department' });
    expect((await add.boundingBox())?.height).toBe(50);
  });

  test('Back closes Departments', async () => {
    await pressBack(settings.page);
    await expect(dialog('Departments')).toBeHidden();
  });
});

test.describe.serial('when the Owner renames a Department', () => {
  test.beforeAll(async ({ browser, baseURL }) => {
    settings = await setUpSettings(browser, baseURL);
    await line('Departments').click();
    await dialog('Departments').getByRole('button', { name: 'Bar' }).click();
    await dialog('Bar').getByLabel('Name', { exact: true }).fill('Taproom');
  });

  test.afterAll(async () => {
    await closeSettings(settings);
  });

  test('Save closes the Department page', async () => {
    await dialog('Bar').getByRole('button', { name: 'Save' }).click();
    await expect(dialog('Bar')).toBeHidden();
  });

  test('Departments lists the new name', async () => {
    await expect(dialog('Departments').getByRole('button', { name: 'Taproom' })).toBeVisible();
  });

  test('the menu line lists the new name', async () => {
    await pressBack(settings.page);
    await expect(line('Departments')).toContainText('Kitchen, Taproom');
  });
});

test.describe.serial('when the Owner adds a Department', () => {
  test.beforeAll(async ({ browser, baseURL }) => {
    settings = await setUpSettings(browser, baseURL);
    await line('Departments').click();
    await dialog('Departments').getByRole('button', { name: 'Add a Department' }).click();
    await dialog('Add a Department').getByLabel('Name of the new Department').fill('Cellar');
  });

  test.afterAll(async () => {
    await closeSettings(settings);
  });

  test('Add Department closes the form', async ({ browserName }, testInfo) => {
    await screenshotCloseUp(dialog('Add a Department'), { name: 'add-department', browserName, testInfo });
    await dialog('Add a Department').getByRole('button', { name: 'Add Department' }).click();
    await expect(dialog('Add a Department')).toBeHidden();
  });

  test('Departments lists it', async () => {
    await expect(dialog('Departments').getByRole('button', { name: 'Cellar' })).toBeVisible();
  });
});

test.describe.serial('when the Owner archives a Department with no Roles', () => {
  test.beforeAll(async ({ browser, baseURL }) => {
    settings = await setUpSettings(browser, baseURL, (owner, venueId) =>
      addDepartment(owner, venueId, { name: 'Cellar' }),
    );
    await line('Departments').click();
    await dialog('Departments').getByRole('button', { name: 'Cellar' }).click();
    await dialog('Cellar').getByRole('button', { name: 'Archive Cellar' }).click();
  });

  test.afterAll(async () => {
    await closeSettings(settings);
  });

  test('Archive closes the question', async () => {
    await settings.page.getByRole('alertdialog').getByRole('button', { name: 'Archive' }).click();
    await expect(settings.page.getByRole('alertdialog')).toBeHidden();
  });

  test('the Department page closes', async () => {
    await expect(dialog('Cellar')).toBeHidden();
  });

  test('Departments no longer lists it', async () => {
    await expect(dialog('Departments').getByRole('button', { name: 'Cellar' })).toBeHidden();
  });

  test('the menu line lists the Departments left', async () => {
    await pressBack(settings.page);
    await expect(line('Departments')).toContainText('Kitchen, Bar');
  });
});

test.describe.serial('when the Owner tries to archive a Department with a Role', () => {
  test.beforeAll(async () => {
    settings = shared;
    await openSettingsTab(settings.page, settings.venueId);
    await line('Departments').click();
    await dialog('Departments').getByRole('button', { name: 'Kitchen' }).click();
  });

  test('the Archive button is above the pinned Save', async () => {
    const archive = await dialog('Kitchen').getByRole('button', { name: 'Archive Kitchen' }).boundingBox();
    const save = await dialog('Kitchen').getByRole('button', { name: 'Save' }).boundingBox();
    expect((archive?.y ?? 0) + (archive?.height ?? 0)).toBeLessThan(save?.y ?? 0);
  });

  test('Archive Kitchen asks first, saying its Managers lose their access', async ({ browserName }, testInfo) => {
    await dialog('Kitchen').getByRole('button', { name: 'Archive Kitchen' }).click();
    const question = settings.page.getByRole('alertdialog');
    await expect(question).toBeVisible();
    await screenshotCloseUp(question, { name: 'archive-question-phone', browserName, testInfo });
    await expect(question).toContainText('Any Manager with access to it loses that access.');
  });

  test('the question says why it cannot be archived', async () => {
    const confirmation = settings.page.getByRole('alertdialog');
    await confirmation.getByRole('button', { name: 'Archive' }).click();
    await expect(confirmation.getByRole('alert')).toContainText('This Department still has Roles.');
  });

  test('no toast shows', async () => {
    await expect(settings.page.locator('[data-sonner-toast]')).toHaveCount(0);
  });

  test('Cancel closes the question', async () => {
    const confirmation = settings.page.getByRole('alertdialog');
    await confirmation.getByRole('button', { name: 'Cancel' }).click();
    await expect(confirmation).toBeHidden();
  });

  test('Back closes the Department page', async () => {
    await pressBack(settings.page);
    await expect(dialog('Kitchen')).toBeHidden();
  });

  test('a second Back returns to the menu', async () => {
    await pressBack(settings.page);
    await expect(settings.page.getByRole('list', { name: 'Settings' })).toBeVisible();
  });
});

function line(name: string) {
  return settings.page.getByRole('list', { name: 'Settings' }).getByRole('button', { name: new RegExp(`^${name}`) });
}

function dialog(name: string) {
  return settings.page.getByRole('dialog', { name, exact: true });
}
