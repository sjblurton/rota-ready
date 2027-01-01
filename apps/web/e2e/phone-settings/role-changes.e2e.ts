import { ROLE_LIMIT } from '@rota-ready/shared';
import { expect, test, type Page } from '@playwright/test';
import { openPageIn, screenshotCloseUp, screenshotStep } from '../journey-page';
import { addRole, createVenue, logIn, moveRole, signUpOwner } from '../seed';
import {
  closeSettings,
  openRole,
  openSettingsTab,
  phone390,
  pressBack,
  setUpSettings,
  timeZone,
  writesToRoles,
  type Settings,
} from './setup';

const mergeRequest = '**/roles/*/merge';

let settings: Settings;

test.describe.serial('when the Owner looks for Add a Role', () => {
  test.beforeAll(async ({ browser, baseURL }) => {
    settings = await setUpSettings(browser, baseURL);
  });

  test.afterAll(async () => {
    await closeSettings(settings);
  });

  test('the button sits at the bottom of the screen within reach of a thumb', async ({ browserName }, testInfo) => {
    await line('Roles').click();
    const footer = dialog('Roles').locator('[data-slot="dialog-footer"]');
    const add = footer.getByRole('button', { name: 'Add a Role' });
    await expect
      .poll(async () => {
        const box = await footer.boundingBox();
        return (box?.y ?? 0) + (box?.height ?? 0);
      })
      .toBe(phone390.height);
    expect((await add.boundingBox())?.height).toBe(50);
    await screenshotCloseUp(dialog('Roles'), { name: 'roles-dialog', browserName, testInfo });
  });

  test('Back closes Roles', async () => {
    await pressBack(settings.page);
    await expect(dialog('Roles')).toBeHidden();
  });
});

test.describe.serial('when the Owner adds Roles', () => {
  test.beforeAll(async ({ browser, baseURL }) => {
    settings = await setUpSettings(browser, baseURL);
    await line('Roles').click();
  });

  test.afterAll(async () => {
    await closeSettings(settings);
  });

  test('Add a Role puts focus in New Role', async ({ browserName }, testInfo) => {
    await dialog('Roles').getByRole('button', { name: 'Add a Role' }).click();
    await expect(dialog('Add a Role').getByLabel('New Role')).toBeFocused();
    await screenshotCloseUp(dialog('Add a Role'), { name: 'add-role', browserName, testInfo });
  });

  test('Back returns to Roles', async () => {
    await pressBack(settings.page);
    await expect(dialog('Add a Role')).toBeHidden();
    await expect(dialog('Roles')).toBeVisible();
  });

  test('a Role added to Bar is listed', async () => {
    await addRoleFromTheFooter('Bar', 'Runner');
    await expect(dialog('Roles').getByRole('button', { name: 'Runner' })).toBeVisible();
  });

  test('a Role added to Kitchen is listed', async () => {
    await addRoleFromTheFooter('Kitchen', 'Server');
    await expect(dialog('Roles').getByRole('button', { name: 'Server' })).toBeVisible();
  });

  test('Roles counts all three', async () => {
    await expect(dialog('Roles')).toContainText('3 of 50 Roles');
  });

  test('the menu line counts all three', async () => {
    await pressBack(settings.page);
    await expect(line('Roles')).toContainText('3 Roles');
  });
});

test.describe.serial('when the Owner adds the last Role allowed', () => {
  let page: Page;

  test.beforeAll(async ({ browser, baseURL }) => {
    const owner = await signUpOwner(baseURL);
    const venueId = (await createVenue(owner, { name: 'The Crown', timeZone })).id;
    for (let number = 1; number < ROLE_LIMIT; number += 1) {
      await addRole(owner, { venueId, name: `Role ${number}` });
    }
    const context = await browser.newContext({ viewport: phone390, hasTouch: true, reducedMotion: 'reduce' });
    page = await openPageIn(context);
    await logIn(page, owner, 'The Crown');
    await page.getByRole('tab', { name: 'Settings' }).click();
    await page
      .getByRole('list', { name: 'Settings' })
      .getByRole('button', { name: /^Roles/ })
      .click();
    await page.getByRole('dialog', { name: 'Roles', exact: true }).getByRole('button', { name: 'Add a Role' }).click();
    await page.getByRole('dialog', { name: 'Add a Role' }).getByLabel('New Role').fill('Cellar Hand');
  });

  test.afterAll(async () => {
    await page.context().close();
  });

  test('focus lands on the new Role', async () => {
    const add = page.getByRole('dialog', { name: 'Add a Role' });
    await add.getByRole('button', { name: 'Add Role' }).click();
    await expect(add).toBeHidden();
    await expect(
      page.getByRole('dialog', { name: 'Roles', exact: true }).getByRole('button', { name: 'Cellar Hand' }),
    ).toBeFocused();
  });

  test('Add a Role is off', async () => {
    await expect(
      page.getByRole('dialog', { name: 'Roles', exact: true }).getByRole('button', { name: 'Add a Role' }),
    ).toBeDisabled();
  });
});

test.describe.serial('when a Role is alone in its Department', () => {
  test.beforeAll(async ({ browser, baseURL }) => {
    settings = await setUpSettings(browser, baseURL);
    await addServerToBar();
    await openSettingsTab(settings.page, settings.venueId);
  });

  test.afterAll(async () => {
    await closeSettings(settings);
  });

  test('its page offers no merge', async () => {
    await openRole(settings.page, 'Server');
    await expect(mergeButton('Server')).toBeHidden();
  });

  test('Back closes the page', async () => {
    await pressBack(settings.page);
    await expect(dialog('Server')).toBeHidden();
  });
});

test.describe.serial('when the Owner chooses a Role to merge into', () => {
  let writes: () => string[];

  test.beforeAll(async ({ browser, baseURL }) => {
    settings = await setUpSettings(browser, baseURL);
    await addRole(settings.owner, { venueId: settings.venueId, name: 'Runner' });
    await openSettingsTab(settings.page, settings.venueId);
    await openRole(settings.page, 'Runner');
    writes = writesToRoles(settings.page);
  });

  test.afterAll(async () => {
    await closeSettings(settings);
  });

  test('the choice opens on a screen of its own', async ({ browserName }, testInfo) => {
    await expect(settings.page.locator('[data-sonner-toast]')).toHaveCount(0, { timeout: 10_000 });
    await screenshotStep(settings.page, { browserName, testInfo, name: 'role-with-merge' });
    await mergeButton('Runner').click();
    await expect.poll(() => dialog('Merge Runner').boundingBox()).toMatchObject({ x: 0, y: 0, ...phone390 });
  });

  test('the heading takes focus', async ({ browserName }, testInfo) => {
    await expect(dialog('Merge Runner').getByRole('heading', { name: 'Merge Runner' })).toBeFocused();
    await screenshotStep(settings.page, { browserName, testInfo, name: 'merge-choice' });
  });

  test('Back returns to the Merge button', async () => {
    await pressBack(settings.page);
    await expect(dialog('Merge Runner')).toBeHidden();
    await expect(mergeButton('Runner')).toBeFocused();
  });

  test('the question names both Roles', async ({ browserName }, testInfo) => {
    await mergeButton('Runner').click();
    await dialog('Merge Runner').getByLabel('Merge Runner into').selectOption('Chef');
    await dialog('Merge Runner').getByRole('button', { name: 'Merge', exact: true }).click();
    await expect(mergeQuestion()).toHaveAccessibleDescription(
      "Everyone and every Shift with Runner moves to Chef, and Runner is removed. This can't be undone.",
    );
    await screenshotStep(settings.page, { browserName, testInfo, name: 'merge-question' });
  });

  test('Cancel closes the question', async () => {
    await mergeQuestion().getByRole('button', { name: 'Cancel' }).click();
    await expect(mergeQuestion()).toBeHidden();
  });

  test('the chosen Role stays chosen', async () => {
    await expect(dialog('Merge Runner').getByLabel('Merge Runner into').locator('option:checked')).toHaveText('Chef');
  });

  test('nothing is sent', () => {
    expect(writes()).toEqual([]);
  });
});

test.describe.serial('when a merge fails the first time', () => {
  const held = Promise.withResolvers<undefined>();

  test.beforeAll(async ({ browser, baseURL }) => {
    settings = await setUpSettings(browser, baseURL);
    await addRole(settings.owner, { venueId: settings.venueId, name: 'Runner' });
    await addServerToBar();
    await openSettingsTab(settings.page, settings.venueId);
    await openRole(settings.page, 'Runner');
    await mergeButton('Runner').click();
    await dialog('Merge Runner').getByLabel('Merge Runner into').selectOption('Chef');
    await settings.page.route(
      mergeRequest,
      (route) => route.fulfill({ status: 500, json: { code: 'internal_error' } }),
      { times: 1 },
    );
    await dialog('Merge Runner').getByRole('button', { name: 'Merge', exact: true }).click();
  });

  test.afterAll(async () => {
    await closeSettings(settings);
  });

  test('the question says it failed', async () => {
    await mergeQuestion().getByRole('button', { name: 'Merge', exact: true }).click();
    await expect(mergeQuestion().getByRole('alert')).toBeVisible();
  });

  test('no toast shows', async () => {
    await expect(settings.page.locator('[data-sonner-toast]')).toHaveCount(0);
  });

  test('Merge is off on the choice while a second try runs', async () => {
    await settings.page.route(mergeRequest, async (route) => {
      await held.promise;
      await route.continue();
    });
    await mergeQuestion().getByRole('button', { name: 'Merge', exact: true }).click();
    await mergeQuestion().getByRole('button', { name: 'Close' }).click();
    await expect(dialog('Merge Runner').getByRole('button', { name: 'Merge', exact: true })).toBeDisabled();
  });

  test('Back still closes the choice', async () => {
    await pressBack(settings.page);
    await expect(dialog('Merge Runner')).toBeHidden();
  });

  test('Archive is off on the Role page', async () => {
    await expect(dialog('Runner').getByRole('button', { name: 'Archive Runner' })).toBeDisabled();
  });

  test('the Role page closes when the merge ends', async () => {
    held.resolve(undefined);
    await expect(dialog('Runner')).toBeHidden();
  });

  test('focus lands on Add a Role', async () => {
    await settings.page.unroute(mergeRequest);
    await expect(dialog('Roles').getByRole('button', { name: 'Add a Role' })).toBeFocused();
  });

  test('the merged Role is gone', async () => {
    await expect(dialog('Roles').getByRole('button', { name: 'Runner' })).toBeHidden();
  });

  test('the menu line counts the two left', async () => {
    await pressBack(settings.page);
    await expect(line('Roles')).toContainText('2 Roles');
  });
});

test.describe.serial('when the Owner archives a Role', () => {
  test.beforeAll(async ({ browser, baseURL }) => {
    settings = await setUpSettings(browser, baseURL);
    await addServerToBar();
    await openSettingsTab(settings.page, settings.venueId);
    await openRole(settings.page, 'Server');
    await dialog('Server').getByRole('button', { name: 'Archive Server' }).click();
    await settings.page.route(
      (url) => url.pathname.endsWith('/archive'),
      (route) => route.fulfill({ status: 409, json: { code: 'role_is_usual_role' } }),
      { times: 1 },
    );
  });

  test.afterAll(async () => {
    await closeSettings(settings);
  });

  test('the question says why it was refused', async () => {
    const confirmation = settings.page.getByRole('alertdialog');
    await confirmation.getByRole('button', { name: 'Archive', exact: true }).click();
    await expect(confirmation.getByRole('alert')).toContainText('usual Role');
  });

  test('no toast shows', async () => {
    await expect(settings.page.locator('[data-sonner-toast]')).toHaveCount(0);
  });

  test('a second try closes the Role page', async () => {
    const confirmation = settings.page.getByRole('alertdialog');
    await confirmation.getByRole('button', { name: 'Archive', exact: true }).click();
    await expect(confirmation).toBeHidden();
    await expect(dialog('Server')).toBeHidden();
  });

  test('the Role is gone', async () => {
    await expect(dialog('Roles').getByRole('button', { name: 'Server' })).toBeHidden();
  });

  test('focus lands on Add a Role', async () => {
    await expect(dialog('Roles').getByRole('button', { name: 'Add a Role' })).toBeFocused();
  });

  test('the menu line counts the one left', async () => {
    await pressBack(settings.page);
    await expect(line('Roles')).toContainText('1 Role');
  });
});

function line(name: string) {
  return settings.page.getByRole('list', { name: 'Settings' }).getByRole('button', { name: new RegExp(`^${name}`) });
}

function dialog(name: string) {
  return settings.page.getByRole('dialog', { name, exact: true });
}

function mergeButton(role: string) {
  return dialog(role).getByRole('button', { name: 'Merge into another Role' });
}

function mergeQuestion() {
  return settings.page.getByRole('alertdialog', { name: 'Merge Runner into Chef?' });
}

async function addRoleFromTheFooter(department: string, name: string) {
  await dialog('Roles').getByRole('button', { name: 'Add a Role' }).click();
  await expect(dialog('Add a Role').getByLabel('New Role')).toBeFocused();
  await dialog('Add a Role').getByLabel('New Role').fill(name);
  await dialog('Add a Role').getByLabel('Department').selectOption(department);
  await dialog('Add a Role').getByRole('button', { name: 'Add Role' }).click();
  await expect(dialog('Add a Role')).toBeHidden();
}

async function addServerToBar() {
  const { owner, venueId } = settings;
  const server = await addRole(owner, { venueId, name: 'Server' });
  await moveRole(owner, { venueId, roleId: server.id, departmentName: 'Bar' });
}
