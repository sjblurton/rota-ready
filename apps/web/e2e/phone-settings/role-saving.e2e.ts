import { apiErrorCode } from '@rota-ready/shared';
import { expect, test } from '@playwright/test';
import { screenshotCloseUp } from '../journey-page';
import { addRole } from '../seed';
import {
  closeSettings,
  nextFrame,
  openSettingsTab,
  pressBack,
  setUpSettings,
  writesToRoles,
  type Settings,
} from './setup';

const aRename = expect.stringMatching(/^PATCH .*\/roles\/[^/]+$/) as unknown;
const aMove = expect.stringMatching(/^POST .*\/roles\/[^/]+\/move$/) as unknown;
const renameRequest = '**/roles/*';
const moveRequest = '**/roles/*/move';

let shared: Settings;
let settings: Settings;
let writes: () => string[];

test.beforeAll(async ({ browser, baseURL }) => {
  shared = await setUpSettings(browser, baseURL, async (owner, venueId) => {
    await addRole(owner, { venueId, name: 'Runner' });
    await addRole(owner, { venueId, name: 'Server' });
  });
});

test.afterAll(async () => {
  await closeSettings(shared);
});

test.describe.serial('when the Owner renames a Role', () => {
  test.beforeAll(async ({ browser, baseURL }) => {
    settings = await setUpSettings(browser, baseURL);
    await settings.page
      .getByRole('list', { name: 'Settings' })
      .getByRole('button', { name: /^Roles/ })
      .click();
    await dialog('Roles').getByRole('button', { name: 'Chef' }).click();
    await expect(dialog('Chef')).toBeVisible();
    writes = writesToRoles(settings.page);
    await dialog('Chef').getByLabel('Name', { exact: true }).fill('Cook');
  });

  test.afterAll(async () => {
    await closeSettings(settings);
  });

  test('Save closes the Role page', async () => {
    await dialog('Chef').getByRole('button', { name: 'Save', exact: true }).click();
    await expect(dialog('Chef')).toBeHidden();
  });

  test('focus lands on the renamed Role in the same Department', async () => {
    await expect(roleRow('Kitchen', 'Cook')).toBeFocused();
  });

  test('only the rename is sent', () => {
    expect(writes()).toEqual([aRename]);
  });

  test('Back returns to the menu', async () => {
    await pressBack(settings.page);
    await expect(settings.page.getByRole('list', { name: 'Settings' })).toBeVisible();
  });
});

test.describe.serial('when the Owner moves a Role to another Department', () => {
  test.beforeAll(async ({ browser, baseURL }) => {
    settings = await setUpSettings(browser, baseURL);
    await settings.page
      .getByRole('list', { name: 'Settings' })
      .getByRole('button', { name: /^Roles/ })
      .click();
    await dialog('Roles').getByRole('button', { name: 'Chef' }).click();
    await expect(dialog('Chef')).toBeVisible();
    writes = writesToRoles(settings.page);
    await dialog('Chef').getByLabel('Department', { exact: true }).selectOption('Bar');
  });

  test.afterAll(async () => {
    await closeSettings(settings);
  });

  test('Save closes the Role page', async () => {
    await dialog('Chef').getByRole('button', { name: 'Save', exact: true }).click();
    await expect(dialog('Chef')).toBeHidden();
  });

  test('focus lands on the Role in its new Department', async () => {
    await expect(roleRow('Bar', 'Chef')).toBeFocused();
  });

  test('the old Department has no list left', async () => {
    await expect(dialog('Roles').getByRole('list', { name: 'Roles in Kitchen' })).toBeHidden();
  });

  test('only the move is sent', () => {
    expect(writes()).toEqual([aMove]);
  });

  test('the menu line still counts one Role', async () => {
    await pressBack(settings.page);
    await expect(
      settings.page.getByRole('list', { name: 'Settings' }).getByRole('button', { name: /^Roles/ }),
    ).toContainText('1 Role');
  });
});

test.describe.serial('when the new name of a Role is refused', () => {
  test.beforeAll(async () => {
    settings = shared;
    await openSettingsTab(settings.page, settings.venueId);
    await settings.page
      .getByRole('list', { name: 'Settings' })
      .getByRole('button', { name: /^Roles/ })
      .click();
    await dialog('Roles').getByRole('button', { name: 'Chef' }).click();
    await expect(dialog('Chef')).toBeVisible();
    await settings.page.route(renameRequest, (route) =>
      route.fulfill({ status: 409, json: { code: apiErrorCode.role_name_taken } }),
    );
    writes = writesToRoles(settings.page);
    await dialog('Chef').getByLabel('Name', { exact: true }).fill('Head Cook');
    await dialog('Chef').getByLabel('Department', { exact: true }).selectOption('Bar');
  });

  test.afterAll(async () => {
    await settings.page.unroute(renameRequest);
  });

  test('Save marks the name as wrong', async () => {
    await dialog('Chef').getByRole('button', { name: 'Save', exact: true }).click();
    await expect(dialog('Chef').getByLabel('Name', { exact: true })).toHaveAttribute('aria-invalid', 'true');
  });

  test('Save stays on', async () => {
    await expect(dialog('Chef').getByRole('button', { name: 'Save', exact: true })).toBeEnabled();
  });

  test('the chosen Department stays', async () => {
    await expect(dialog('Chef').getByLabel('Department', { exact: true }).locator('option:checked')).toHaveText('Bar');
  });

  test('the Role is not moved', () => {
    expect(writes()).toEqual([aRename]);
  });

  test('Back asks before leaving', async () => {
    await pressBack(settings.page);
    await expect(settings.page.getByRole('alertdialog')).toBeVisible();
  });

  test('Discard changes closes the page', async () => {
    await settings.page.getByRole('alertdialog').getByRole('button', { name: 'Discard changes' }).click();
    await expect(dialog('Chef')).toBeHidden();
  });

  test('Back returns to the menu', async () => {
    await pressBack(settings.page);
    await expect(settings.page.getByRole('list', { name: 'Settings' })).toBeVisible();
  });
});

test.describe.serial('when a Role is still saving', () => {
  const held = Promise.withResolvers<undefined>();

  test.beforeAll(async ({ browser, baseURL }) => {
    settings = await setUpSettings(browser, baseURL);
    await settings.page
      .getByRole('list', { name: 'Settings' })
      .getByRole('button', { name: /^Roles/ })
      .click();
    await dialog('Roles').getByRole('button', { name: 'Chef' }).click();
    await expect(dialog('Chef')).toBeVisible();
    await settings.page.route(renameRequest, async (route) => {
      await held.promise;
      await route.continue();
    });
    writes = writesToRoles(settings.page);
    await dialog('Chef').getByLabel('Name', { exact: true }).fill('Head Cook');
    await dialog('Chef').getByLabel('Department', { exact: true }).selectOption('Bar');
  });

  test.afterAll(async () => {
    await closeSettings(settings);
  });

  test('Back on the page is off', async () => {
    await dialog('Chef').getByRole('button', { name: 'Save', exact: true }).click();
    await expect(dialog('Chef').getByRole('button', { name: 'Back' })).toBeDisabled();
  });

  test('Escape asks nothing', async () => {
    await settings.page.keyboard.press('Escape');
    await nextFrame(settings.page);
    await nextFrame(settings.page);
    await expect(settings.page.getByRole('alertdialog')).toHaveCount(0);
  });

  test("the browser's Back stays on the Role page", async () => {
    await pressBack(settings.page);
    await nextFrame(settings.page);
    await nextFrame(settings.page);
    await expect(settings.page.getByRole('alertdialog')).toHaveCount(0);
    await expect(dialog('Chef')).toBeVisible();
  });

  test('focus lands on the Role when the save ends', async () => {
    held.resolve(undefined);
    await expect(roleRow('Bar', 'Head Cook')).toBeFocused();
  });

  test('the rename is sent before the move', () => {
    expect(writes()).toEqual([aRename, aMove]);
  });

  test('Back returns to the menu', async () => {
    await pressBack(settings.page);
    await expect(settings.page.getByRole('list', { name: 'Settings' })).toBeVisible();
  });
});

test.describe.serial('when a Role is saved again after a slow save', () => {
  test.beforeAll(async ({ browser, baseURL }) => {
    settings = await setUpSettings(browser, baseURL);
    const held = Promise.withResolvers<undefined>();
    await settings.page.route(renameRequest, async (route) => {
      await held.promise;
      await route.continue();
    });
    await settings.page
      .getByRole('list', { name: 'Settings' })
      .getByRole('button', { name: /^Roles/ })
      .click();
    await dialog('Roles').getByRole('button', { name: 'Chef' }).click();
    await expect(dialog('Chef')).toBeVisible();
    await dialog('Chef').getByLabel('Name', { exact: true }).fill('Head Cook');
    await dialog('Chef').getByLabel('Department', { exact: true }).selectOption('Bar');
    await dialog('Chef').getByRole('button', { name: 'Save', exact: true }).click();
    held.resolve(undefined);
    await expect(roleRow('Bar', 'Head Cook')).toBeFocused();
    await settings.page.unroute(renameRequest);
  });

  test.afterAll(async () => {
    await closeSettings(settings);
  });

  test('the Role opens from its new row', async () => {
    await roleRow('Bar', 'Head Cook').click();
    await expect(dialog('Head Cook')).toBeVisible();
  });

  test('saving both again lists the Role as changed', async () => {
    await dialog('Head Cook').getByLabel('Name', { exact: true }).fill('Cook');
    await dialog('Head Cook').getByLabel('Department', { exact: true }).selectOption('Kitchen');
    await dialog('Head Cook').getByRole('button', { name: 'Save', exact: true }).click();
    await expect(roleRow('Kitchen', 'Cook')).toBeVisible();
  });
});

test.describe.serial('when a Role is renamed but its move fails', () => {
  test.beforeAll(async ({ browser, baseURL }) => {
    settings = await setUpSettings(browser, baseURL);
    await settings.page
      .getByRole('list', { name: 'Settings' })
      .getByRole('button', { name: /^Roles/ })
      .click();
    await dialog('Roles').getByRole('button', { name: 'Chef' }).click();
    await expect(dialog('Chef')).toBeVisible();
    await settings.page.route(moveRequest, (route) =>
      route.fulfill({ status: 500, json: { code: apiErrorCode.internal_error } }),
    );
    writes = writesToRoles(settings.page);
    await dialog('Chef').getByLabel('Name', { exact: true }).fill('Head Cook');
    await dialog('Chef').getByLabel('Department', { exact: true }).selectOption('Bar');
  });

  test.afterAll(async () => {
    await closeSettings(settings);
  });

  test('the page stays open under the new name', async () => {
    await dialog('Chef').getByRole('button', { name: 'Save', exact: true }).click();
    await expect(dialog('Head Cook').getByRole('button', { name: 'Save', exact: true })).toBeEnabled();
  });

  test('the chosen Department stays', async ({ browserName }, testInfo) => {
    await expect(dialog('Head Cook').getByLabel('Department', { exact: true }).locator('option:checked')).toHaveText(
      'Bar',
    );
    await screenshotCloseUp(dialog('Head Cook'), { name: 'move-failed', browserName, testInfo });
  });

  test('the rename is sent before the move', () => {
    expect(writes()).toEqual([aRename, aMove]);
  });

  test('a second Save closes the Role page', async () => {
    await settings.page.unroute(moveRequest);
    await dialog('Head Cook').getByRole('button', { name: 'Save', exact: true }).click();
    await expect(dialog('Head Cook')).toBeHidden();
  });

  test('the Role is listed under Bar', async () => {
    await expect(roleRow('Bar', 'Head Cook')).toBeVisible();
  });

  test('only the move is sent again', () => {
    expect(writes()).toEqual([aRename, aMove, aMove]);
  });

  test('Back closes Roles', async () => {
    await pressBack(settings.page);
    await expect(dialog('Roles')).toBeHidden();
  });
});

test.describe.serial('when a Role is saved again after a failed move', () => {
  test.beforeAll(async ({ browser, baseURL }) => {
    settings = await setUpSettings(browser, baseURL);
    await settings.page.route(moveRequest, (route) =>
      route.fulfill({ status: 500, json: { code: apiErrorCode.internal_error } }),
    );
    await settings.page
      .getByRole('list', { name: 'Settings' })
      .getByRole('button', { name: /^Roles/ })
      .click();
    await dialog('Roles').getByRole('button', { name: 'Chef' }).click();
    await expect(dialog('Chef')).toBeVisible();
    await dialog('Chef').getByLabel('Name', { exact: true }).fill('Head Cook');
    await dialog('Chef').getByLabel('Department', { exact: true }).selectOption('Bar');
    await dialog('Chef').getByRole('button', { name: 'Save', exact: true }).click();
    await expect(dialog('Head Cook').getByRole('button', { name: 'Save', exact: true })).toBeEnabled();
    await settings.page.unroute(moveRequest);
    await dialog('Head Cook').getByRole('button', { name: 'Save', exact: true }).click();
    await expect(roleRow('Bar', 'Head Cook')).toBeVisible();
  });

  test.afterAll(async () => {
    await closeSettings(settings);
  });

  test('the Role opens from its new row', async () => {
    await roleRow('Bar', 'Head Cook').click();
    await expect(dialog('Head Cook')).toBeVisible();
  });

  test('saving both again lists the Role as changed', async () => {
    await dialog('Head Cook').getByLabel('Name', { exact: true }).fill('Cook');
    await dialog('Head Cook').getByLabel('Department', { exact: true }).selectOption('Kitchen');
    await dialog('Head Cook').getByRole('button', { name: 'Save', exact: true }).click();
    await expect(roleRow('Kitchen', 'Cook')).toBeVisible();
  });
});

test.describe.serial('when a Role is opened while another is still closing', () => {
  let slowClose: Awaited<ReturnType<Settings['page']['addStyleTag']>>;

  test.beforeAll(async () => {
    settings = shared;
    await openSettingsTab(settings.page, settings.venueId);
    await settings.page
      .getByRole('list', { name: 'Settings' })
      .getByRole('button', { name: /^Roles/ })
      .click();
    await dialog('Roles').getByRole('button', { name: 'Runner' }).click();
    await expect(dialog('Runner')).toBeVisible();
    slowClose = await settings.page.addStyleTag({
      content:
        '@keyframes slow-close { to { opacity: 0.99 } } [role="dialog"][data-state="closed"] { animation: slow-close 3s !important }',
    });
    await dialog('Runner').getByLabel('Name', { exact: true }).fill('Typed');
    await dialog('Runner').getByRole('button', { name: 'Back' }).click();
    await settings.page
      .getByRole('alertdialog', { name: 'Leave without saving?' })
      .getByRole('button', { name: 'Discard changes' })
      .click();
  });

  test('the second Role shows its own name', async () => {
    await settings.page.getByRole('button', { name: /^Server \d+ staff$/, includeHidden: true }).dispatchEvent('click');
    await expect(dialog('Server').getByRole('textbox')).toHaveValue('Server');
  });

  test('Back closes it', async () => {
    await slowClose.evaluate((style) => (style as HTMLStyleElement).remove());
    await pressBack(settings.page);
    await expect(dialog('Server')).toBeHidden();
    await expect(dialog('Roles')).toBeVisible();
  });

  test('a second Back returns to the menu', async () => {
    await pressBack(settings.page);
    await expect(settings.page.getByRole('list', { name: 'Settings' })).toBeVisible();
  });
});

function dialog(name: string) {
  return settings.page.getByRole('dialog', { name, exact: true });
}

function roleRow(department: string, name: string) {
  return dialog('Roles')
    .getByRole('list', { name: `Roles in ${department}` })
    .getByRole('button', { name: new RegExp(String.raw`^${name} \d+ staff$`) });
}
