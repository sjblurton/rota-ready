import { ROLE_LIMIT } from '@rota-ready/shared';
import { expect, test, type BrowserContext, type CDPSession, type Locator, type Page } from '@playwright/test';
import { openPageIn, screenshotCloseUp, screenshotStep } from './journey-page';
import {
  addClosedSpecialDay,
  addDepartment,
  addRole,
  addShift,
  addStaffMember,
  createVenue,
  logIn,
  publishWeek,
  setDepartmentHours,
  setStaffMemberRoles,
  signUpOwner,
  type Owner,
} from './seed';
import { resizeWindow } from './resize-window';

function everything(screen: { width: number; height: number }) {
  return { x: 0, y: 0, width: screen.width, height: screen.height };
}

const venueName = 'The Bell';
const phone390 = { width: 390, height: 844 };
const menuLines = [
  'Venue name',
  'Staff app',
  'Departments',
  'Roles',
  'Managers',
  'Opening Hours',
  'Special Days',
  'Bank Holidays',
];

test.describe.serial('Settings on a phone', () => {
  let context: BrowserContext;
  let page: Page;
  let owner: Owner;

  function menu() {
    return page.getByRole('list', { name: 'Settings' });
  }

  function line(name: string) {
    return menu().getByRole('button', { name: new RegExp(`^${name}`) });
  }

  function dialog(name: string) {
    return page.getByRole('dialog', { name, exact: true });
  }

  async function expectFillsTheScreen(name: string, screen: { width: number; height: number }) {
    await expect
      .poll(() => dialog(name).boundingBox())
      .toMatchObject({ x: 0, y: 0, width: screen.width, height: screen.height });
  }

  async function pressBack() {
    await expect
      .poll(() =>
        page
          .locator('[role$="dialog"]')
          .evaluateAll((dialogs) => dialogs.map((shown) => getComputedStyle(shown).pointerEvents).join(' ')),
      )
      .toMatch(/^(none )*auto$/);
    await nextFrame();
    await nextFrame();
    await page.goBack();
  }

  async function sidewaysScroll() {
    return page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venueId = (await createVenue(owner, { name: venueName, timeZone: 'Europe/London' })).id;
    await addDepartment(owner, venueId, { name: 'Bar', currentDepartmentName: 'Kitchen' });
    await setDepartmentHours(owner, {
      venueId,
      departmentName: 'Kitchen',
      hours: { weekdays: [2, 3, 4, 5, 6, 7], periods: [{ opensAt: '09:00', closesAt: '17:00' }], closeDownMinutes: 30 },
    });
    await setDepartmentHours(owner, {
      venueId,
      departmentName: 'Bar',
      hours: {
        weekdays: [1, 2, 3, 4, 5, 6, 7],
        periods: [{ opensAt: '12:00', closesAt: '23:00' }],
        closeDownMinutes: 30,
      },
    });
    const chef = await addRole(owner, { venueId, name: 'Chef' });
    const sam = await addStaffMember(owner, venueId, { name: 'Sam', roleId: chef.id });
    await addShift(
      owner,
      { id: venueId, timeZone: 'Europe/London' },
      { staffMemberId: sam.id, date: '2027-09-07', startTime: '12:00', endTime: '20:00', departmentName: 'Kitchen' },
    );
    await publishWeek(owner, { venueId, weekStart: '2027-09-06', departmentName: 'Kitchen' });
    for (const month of ['01', '02', '03', '04', '05', '06', '07', '08']) {
      await addClosedSpecialDay(owner, { venueId, date: `2027-${month}-10` });
    }
    context = await browser.newContext({ viewport: phone390, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
    page = await openPageIn(context);
    await logIn(page, owner, venueName);
    await page.getByRole('tab', { name: 'Settings' }).click();
    await expect(menu()).toBeVisible();
  });

  test.afterAll(async () => {
    await context.close();
  });

  test('is a short menu that fits the screen, each line saying what is set', async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo });
    for (const name of menuLines) {
      await expect(line(name)).toBeVisible();
    }
    await expect(line('Venue name')).toContainText('The Bell');
    await expect(line('Departments')).toContainText('Kitchen, Bar');
    await expect(line('Roles')).toContainText('1 Role');
    await expect(line('Opening Hours')).toContainText('Kitchen closed Monday');
    await expect(line('Special Days')).toContainText(/Next: \w{3},? \d{1,2} \w{3}/);
    await expect(line('Bank Holidays')).toContainText('England and Wales');
    expect(await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)).toBeLessThanOrEqual(
      0,
    );
    expect(await sidewaysScroll()).toBeLessThanOrEqual(0);
  });

  test('renames the Venue full screen, goes back to the menu and shows the new name', async ({
    browserName,
  }, testInfo) => {
    await line('Venue name').click();
    await expect(dialog('Venue name')).toBeVisible();
    await screenshotStep(page, { browserName, testInfo });
    await expect
      .poll(async () => {
        const footer = await dialog('Venue name').locator('[data-slot="dialog-footer"]').boundingBox();
        return (footer?.y ?? 0) + (footer?.height ?? 0);
      })
      .toBe(phone390.height);
    await dialog('Venue name').getByLabel('Venue name').fill('The Bell Inn');
    await dialog('Venue name').getByRole('button', { name: 'Save', exact: true }).click();
    await expect(dialog('Venue name')).toBeHidden();
    await expect(line('Venue name')).toContainText('The Bell Inn');
  });

  test('opens a Department on a page of its own, and Back goes one step at a time', async ({
    browserName,
  }, testInfo) => {
    await line('Departments').click();
    await expect(dialog('Departments')).toBeVisible();
    await screenshotStep(page, { browserName, testInfo });
    await dialog('Departments').getByRole('button', { name: 'Bar' }).click();
    await expect(dialog('Bar')).toBeVisible();
    await expect(dialog('Bar')).toHaveAccessibleDescription('');
    await screenshotStep(page, { browserName, testInfo, name: 'department' });
    await pressBack();
    await expect(dialog('Bar')).toBeHidden();
    await expect(dialog('Departments')).toBeVisible();
    await pressBack();
    await expect(dialog('Departments')).toBeHidden();
    await expect(menu()).toBeVisible();
  });

  test('keeps Add a Department at the bottom of the screen, where a thumb reaches it', async ({
    browserName,
  }, testInfo) => {
    await line('Departments').click();
    const footer = dialog('Departments').locator('[data-slot="dialog-footer"]');
    const add = footer.getByRole('button', { name: 'Add a Department' });
    await expect
      .poll(async () => {
        const box = await footer.boundingBox();
        return (box?.y ?? 0) + (box?.height ?? 0);
      })
      .toBe(phone390.height);
    expect((await add.boundingBox())?.height).toBe(50);
    await screenshotCloseUp(dialog('Departments'), { name: 'departments-dialog', browserName, testInfo });
    await pressBack();
    await expect(dialog('Departments')).toBeHidden();
  });

  test('renames a Department and the menu line lists the new name', async () => {
    await line('Departments').click();
    await dialog('Departments').getByRole('button', { name: 'Bar' }).click();
    await dialog('Bar').getByLabel('Name', { exact: true }).fill('Taproom');
    await dialog('Bar').getByRole('button', { name: 'Save' }).click();
    await expect(dialog('Bar')).toBeHidden();
    await expect(dialog('Departments').getByRole('button', { name: 'Taproom' })).toBeVisible();
    await pressBack();
    await expect(line('Departments')).toContainText('Kitchen, Taproom');
  });

  test('adds a Department and archives it from its page', async ({ browserName }, testInfo) => {
    await line('Departments').click();
    await dialog('Departments').getByRole('button', { name: 'Add a Department' }).click();
    await dialog('Add a Department').getByLabel('Name of the new Department').fill('Cellar');
    await screenshotCloseUp(dialog('Add a Department'), { name: 'add-department', browserName, testInfo });
    await dialog('Add a Department').getByRole('button', { name: 'Add Department' }).click();
    await expect(dialog('Add a Department')).toBeHidden();
    await dialog('Departments').getByRole('button', { name: 'Cellar' }).click();
    await dialog('Cellar').getByRole('button', { name: 'Archive Cellar' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Archive' }).click();
    await expect(page.getByRole('alertdialog')).toBeHidden();
    await expect(dialog('Cellar')).toBeHidden();
    await expect(dialog('Departments').getByRole('button', { name: 'Cellar' })).toBeHidden();
    await pressBack();
    await expect(line('Departments')).toContainText('Kitchen, Taproom');
  });

  test('keeps the Archive button above the pinned Save on a Department page', async () => {
    await line('Departments').click();
    await dialog('Departments').getByRole('button', { name: 'Kitchen' }).click();
    const archive = await dialog('Kitchen').getByRole('button', { name: 'Archive Kitchen' }).boundingBox();
    const save = await dialog('Kitchen').getByRole('button', { name: 'Save' }).boundingBox();
    expect((archive?.y ?? 0) + (archive?.height ?? 0)).toBeLessThan(save?.y ?? 0);
    await pressBack();
    await expect(dialog('Kitchen')).toBeHidden();
    await pressBack();
    await expect(menu()).toBeVisible();
  });

  test('says inside the question why a Department with a Role cannot be archived', async () => {
    await line('Departments').click();
    await dialog('Departments').getByRole('button', { name: 'Kitchen' }).click();
    await dialog('Kitchen').getByRole('button', { name: 'Archive Kitchen' }).click();
    const confirmation = page.getByRole('alertdialog');
    await confirmation.getByRole('button', { name: 'Archive' }).click();
    await expect(confirmation.getByRole('alert')).toContainText('This Department still has Roles.');
    await expect(page.locator('[data-sonner-toast]')).toHaveCount(0);
    await confirmation.getByRole('button', { name: 'Cancel' }).click();
    await expect(confirmation).toBeHidden();
    await pressBack();
    await expect(dialog('Kitchen')).toBeHidden();
    await pressBack();
    await expect(menu()).toBeVisible();
  });

  async function openRole(name: string) {
    await line('Roles').click();
    await dialog('Roles').getByRole('button', { name }).click();
    await expect(dialog(name)).toBeVisible();
  }

  test('lists Roles by Department, opens one on a page of its own and Back goes one step at a time', async ({
    browserName,
  }, testInfo) => {
    await line('Roles').click();
    await expect(dialog('Roles')).toBeVisible();
    await expect(dialog('Roles').getByRole('list', { name: 'Roles in Kitchen' })).toContainText('Chef');
    await expect(dialog('Roles').getByRole('list', { name: 'Roles in Taproom' })).toBeHidden();
    await screenshotStep(page, { browserName, testInfo });
    await dialog('Roles').getByRole('button', { name: 'Chef' }).click();
    await expect(dialog('Chef')).toBeVisible();
    await expectFillsTheScreen('Chef', phone390);
    await expect(dialog('Chef')).toHaveAccessibleDescription('');
    await expect(dialog('Chef').getByRole('heading', { name: 'Chef' })).toBeFocused();
    await expect(dialog('Chef').getByRole('button', { name: 'Cancel' })).toHaveCount(0);
    await dialog('Chef').getByLabel('Name', { exact: true }).fill('Chef de partie');
    await dialog('Chef').getByLabel('Department', { exact: true }).selectOption('Taproom');
    await expect(dialog('Chef').getByLabel('Name', { exact: true })).toHaveValue('Chef de partie');
    await dialog('Chef').getByLabel('Department', { exact: true }).selectOption('Kitchen');
    await dialog('Chef').getByLabel('Name', { exact: true }).fill('Chef');
    await screenshotStep(page, { browserName, testInfo, name: 'role' });
    await resizeWindow(page, { width: 844, height: 390 });
    await expectFillsTheScreen('Chef', { width: 844, height: 390 });
    await resizeWindow(page, phone390);
    await expectFillsTheScreen('Chef', phone390);
    await pressBack();
    await expect(dialog('Chef')).toBeHidden();
    await expect(dialog('Roles')).toBeVisible();
    await pressBack();
    await expect(dialog('Roles')).toBeHidden();
    await expect(menu()).toBeVisible();
  });

  test('keeps one Save at the bottom of a Role page, off until something has changed', async ({
    browserName,
  }, testInfo) => {
    await openRole('Chef');
    const footer = dialog('Chef').locator('[data-slot="dialog-footer"]');
    const save = footer.getByRole('button', { name: 'Save', exact: true });
    const name = dialog('Chef').getByLabel('Name', { exact: true });
    const department = dialog('Chef').getByLabel('Department', { exact: true });
    await expect
      .poll(async () => {
        const box = await footer.boundingBox();
        return (box?.y ?? 0) + (box?.height ?? 0);
      })
      .toBe(phone390.height);
    expect((await save.boundingBox())?.height).toBe(50);
    await expect(footer.getByRole('button')).toHaveCount(1);
    await expect(save).toBeDisabled();
    await name.fill('Sous Chef');
    await expect(save).toBeEnabled();
    await name.fill('Chef ');
    await expect(save).toBeDisabled();
    await department.selectOption('Taproom');
    await expect(save).toBeEnabled();
    await screenshotCloseUp(dialog('Chef'), { name: 'role-page-footer', browserName, testInfo });
    await department.selectOption('Kitchen');
    await expect(save).toBeDisabled();
    await pressBack();
    await expect(dialog('Chef')).toBeHidden();
    await pressBack();
    await expect(menu()).toBeVisible();
  });

  test('asks before leaving a Role page with changes, and keeps them on Cancel', async () => {
    await openRole('Chef');
    const ask = page.getByRole('alertdialog', { name: 'Leave without saving?' });
    await dialog('Chef').getByLabel('Name', { exact: true }).fill('Sous Chef');
    await dialog('Chef').getByRole('button', { name: 'Back' }).click();
    await ask.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog('Chef').getByLabel('Name', { exact: true })).toHaveValue('Sous Chef');
    await pressBack();
    await ask.getByRole('button', { name: 'Discard changes' }).click();
    await expect(dialog('Chef')).toBeHidden();
    await expect(dialog('Roles').getByRole('button', { name: 'Chef' })).toBeFocused();
    await dialog('Roles').getByRole('button', { name: 'Chef' }).click();
    await dialog('Chef').getByLabel('Department', { exact: true }).selectOption('Taproom');
    await pressBack();
    await ask.getByRole('button', { name: 'Discard changes' }).click();
    await expect(dialog('Chef')).toBeHidden();
    await expect(ask).toBeHidden();
    await expect(dialog('Roles').getByRole('button', { name: 'Chef' })).toBeFocused();
    await pressBack();
    await expect(menu()).toBeVisible();
  });

  function writesToRoles() {
    const sent: string[] = [];
    page.on('request', (request) => {
      sent.push(`${request.method()} ${new URL(request.url()).pathname}`);
    });
    return () => sent.filter((write) => !write.startsWith('GET ') && write.includes('/roles'));
  }

  const aRename = expect.stringMatching(/^PATCH .*\/roles\/[^/]+$/) as unknown;
  const aMove = expect.stringMatching(/^POST .*\/roles\/[^/]+\/move$/) as unknown;

  function roleRow(department: string, name: string) {
    return dialog('Roles')
      .getByRole('list', { name: `Roles in ${department}` })
      .getByRole('button', { name: new RegExp(String.raw`^${name} \d+ staff$`) });
  }

  test('renames a Role without moving it', async () => {
    await openRole('Chef');
    const writes = writesToRoles();
    await dialog('Chef').getByLabel('Name', { exact: true }).fill('Cook');
    await dialog('Chef').getByRole('button', { name: 'Save', exact: true }).click();
    await expect(dialog('Chef')).toBeHidden();
    await expect(roleRow('Kitchen', 'Cook')).toBeFocused();
    expect(writes()).toEqual([aRename]);
    await pressBack();
    await expect(menu()).toBeVisible();
  });

  test('moves a Role to another Department without renaming it', async () => {
    await openRole('Cook');
    const writes = writesToRoles();
    await dialog('Cook').getByLabel('Department', { exact: true }).selectOption('Taproom');
    await dialog('Cook').getByRole('button', { name: 'Save', exact: true }).click();
    await expect(dialog('Cook')).toBeHidden();
    await expect(roleRow('Taproom', 'Cook')).toBeFocused();
    await expect(dialog('Roles').getByRole('list', { name: 'Roles in Kitchen' })).toBeHidden();
    expect(writes()).toEqual([aMove]);
    await pressBack();
    await expect(line('Roles')).toContainText('1 Role');
  });

  test('does not move a Role when the new name is refused', async () => {
    await openRole('Cook');
    const renameRequest = '**/roles/*';
    await page.route(renameRequest, (route) => route.fulfill({ status: 409, json: { code: 'role_name_taken' } }));
    const writes = writesToRoles();
    await dialog('Cook').getByLabel('Name', { exact: true }).fill('Head Cook');
    await dialog('Cook').getByLabel('Department', { exact: true }).selectOption('Kitchen');
    await dialog('Cook').getByRole('button', { name: 'Save', exact: true }).click();
    await expect(dialog('Cook').getByLabel('Name', { exact: true })).toHaveAttribute('aria-invalid', 'true');
    await expect(dialog('Cook').getByRole('button', { name: 'Save', exact: true })).toBeEnabled();
    await expect(dialog('Cook').getByLabel('Department', { exact: true }).locator('option:checked')).toHaveText(
      'Kitchen',
    );
    expect(writes()).toEqual([aRename]);
    await page.unroute(renameRequest);
    await pressBack();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Discard changes' }).click();
    await expect(dialog('Cook')).toBeHidden();
    await pressBack();
    await expect(menu()).toBeVisible();
  });

  test('stays on a Role page while it is saving, then moves and renames it', async () => {
    await openRole('Cook');
    const renameRequest = '**/roles/*';
    const held = Promise.withResolvers<undefined>();
    await page.route(renameRequest, async (route) => {
      await held.promise;
      await route.continue();
    });
    const writes = writesToRoles();
    await dialog('Cook').getByLabel('Name', { exact: true }).fill('Head Cook');
    await dialog('Cook').getByLabel('Department', { exact: true }).selectOption('Kitchen');
    await dialog('Cook').getByRole('button', { name: 'Save', exact: true }).click();
    await expect(dialog('Cook').getByRole('button', { name: 'Back' })).toBeDisabled();
    await page.keyboard.press('Escape');
    await nextFrame();
    await nextFrame();
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
    await pressBack();
    await nextFrame();
    await nextFrame();
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
    await expect(dialog('Cook')).toBeVisible();
    held.resolve(undefined);
    await expect(roleRow('Kitchen', 'Head Cook')).toBeFocused();
    expect(writes()).toEqual([aRename, aMove]);
    await page.unroute(renameRequest);
    await roleRow('Kitchen', 'Head Cook').click();
    await dialog('Head Cook').getByLabel('Name', { exact: true }).fill('Cook');
    await dialog('Head Cook').getByLabel('Department', { exact: true }).selectOption('Taproom');
    await dialog('Head Cook').getByRole('button', { name: 'Save', exact: true }).click();
    await expect(roleRow('Taproom', 'Cook')).toBeVisible();
    await pressBack();
    await expect(menu()).toBeVisible();
  });

  test('saves a new name and Department together, keeping the page open with the part that failed', async ({
    browserName,
  }, testInfo) => {
    await openRole('Cook');
    const moveRequest = '**/roles/*/move';
    await page.route(moveRequest, (route) => route.fulfill({ status: 500, json: { code: 'internal_error' } }));
    const writes = writesToRoles();
    await dialog('Cook').getByLabel('Name', { exact: true }).fill('Head Cook');
    await dialog('Cook').getByLabel('Department', { exact: true }).selectOption('Kitchen');
    await dialog('Cook').getByRole('button', { name: 'Save', exact: true }).click();
    const save = dialog('Head Cook').getByRole('button', { name: 'Save', exact: true });
    await expect(save).toBeEnabled();
    await expect(dialog('Head Cook').getByLabel('Department', { exact: true }).locator('option:checked')).toHaveText(
      'Kitchen',
    );
    expect(writes()).toEqual([aRename, aMove]);
    await screenshotCloseUp(dialog('Head Cook'), { name: 'move-failed', browserName, testInfo });
    await page.unroute(moveRequest);
    await save.click();
    await expect(dialog('Head Cook')).toBeHidden();
    await expect(roleRow('Kitchen', 'Head Cook')).toBeVisible();
    expect(writes()).toEqual([aRename, aMove, aMove]);
    await roleRow('Kitchen', 'Head Cook').click();
    await dialog('Head Cook').getByLabel('Name', { exact: true }).fill('Cook');
    await dialog('Head Cook').getByLabel('Department', { exact: true }).selectOption('Taproom');
    await dialog('Head Cook').getByRole('button', { name: 'Save', exact: true }).click();
    await expect(roleRow('Taproom', 'Cook')).toBeVisible();
    await pressBack();
    await expect(dialog('Roles')).toBeHidden();
  });

  test('keeps Add a Role at the bottom of the screen, where a thumb reaches it', async ({ browserName }, testInfo) => {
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
    await pressBack();
    await expect(dialog('Roles')).toBeHidden();
  });

  async function addRoleFromTheFooter(department: string, name: string) {
    await dialog('Roles').getByRole('button', { name: 'Add a Role' }).click();
    await expect(dialog('Add a Role').getByLabel('New Role')).toBeFocused();
    await dialog('Add a Role').getByLabel('New Role').fill(name);
    await dialog('Add a Role').getByLabel('Department').selectOption(department);
    await dialog('Add a Role').getByRole('button', { name: 'Add Role' }).click();
    await expect(dialog('Add a Role')).toBeHidden();
    await expect(dialog('Roles').getByRole('button', { name })).toBeVisible();
  }

  test('adds a Role and the Roles line counts it', async ({ browserName }, testInfo) => {
    await line('Roles').click();
    await dialog('Roles').getByRole('button', { name: 'Add a Role' }).click();
    await expect(dialog('Add a Role').getByLabel('New Role')).toBeFocused();
    await screenshotCloseUp(dialog('Add a Role'), { name: 'add-role', browserName, testInfo });
    await pressBack();
    await expect(dialog('Add a Role')).toBeHidden();
    await expect(dialog('Roles')).toBeVisible();
    await addRoleFromTheFooter('Taproom', 'Runner');
    await addRoleFromTheFooter('Kitchen', 'Server');
    await expect(dialog('Roles')).toContainText('3 of 50 Roles');
    await pressBack();
    await expect(line('Roles')).toContainText('3 Roles');
  });

  test("keeps one Role's typing out of another opened while the first is still closing", async () => {
    await openRole('Runner');
    const slowClose = await page.addStyleTag({
      content:
        '@keyframes slow-close { to { opacity: 0.99 } } [role="dialog"][data-state="closed"] { animation: slow-close 3s !important }',
    });
    await dialog('Runner').getByLabel('Name', { exact: true }).fill('Typed');
    await dialog('Runner').getByRole('button', { name: 'Back' }).click();
    await page
      .getByRole('alertdialog', { name: 'Leave without saving?' })
      .getByRole('button', { name: 'Discard changes' })
      .click();
    await page.getByRole('button', { name: /^Server \d+ staff$/, includeHidden: true }).dispatchEvent('click');
    await expect(dialog('Server').getByRole('textbox')).toHaveValue('Server');
    await slowClose.evaluate((style) => (style as HTMLStyleElement).remove());
    await pressBack();
    await expect(dialog('Server')).toBeHidden();
    await pressBack();
    await expect(menu()).toBeVisible();
  });

  function mergeButton(role: string) {
    return dialog(role).getByRole('button', { name: 'Merge into another Role' });
  }

  function mergeChoice() {
    return dialog('Merge Runner');
  }

  function mergeQuestion() {
    return page.getByRole('alertdialog', { name: 'Merge Runner into Cook?' });
  }

  test('offers no merge to a Role that is alone in its Department', async () => {
    await openRole('Server');
    await expect(mergeButton('Server')).toBeHidden();
    await pressBack();
    await expect(dialog('Server')).toBeHidden();
  });

  test('opens the choice of Role on a screen of its own, and Back returns to the Role page', async ({
    browserName,
  }, testInfo) => {
    await dialog('Roles').getByRole('button', { name: 'Runner' }).click();
    await expect(page.locator('[data-sonner-toast]')).toHaveCount(0, { timeout: 10_000 });
    await screenshotStep(page, { browserName, testInfo, name: 'role-with-merge' });
    await mergeButton('Runner').click();
    await expectFillsTheScreen('Merge Runner', phone390);
    await expect(mergeChoice().getByRole('heading', { name: 'Merge Runner' })).toBeFocused();
    await screenshotStep(page, { browserName, testInfo, name: 'merge-choice' });
    await pressBack();
    await expect(mergeChoice()).toBeHidden();
    await expect(mergeButton('Runner')).toBeFocused();
  });

  test('asks before merging, naming both Roles, and Cancel keeps both', async ({ browserName }, testInfo) => {
    const writes = writesToRoles();
    await mergeButton('Runner').click();
    await mergeChoice().getByLabel('Merge Runner into').selectOption('Cook');
    await mergeChoice().getByRole('button', { name: 'Merge', exact: true }).click();
    await expect(mergeQuestion()).toHaveAccessibleDescription(
      "Everyone and every Shift with Runner moves to Cook, and Runner is removed. This can't be undone.",
    );
    await screenshotStep(page, { browserName, testInfo, name: 'merge-question' });
    await mergeQuestion().getByRole('button', { name: 'Cancel' }).click();
    await expect(mergeQuestion()).toBeHidden();
    await expect(mergeChoice().getByLabel('Merge Runner into').locator('option:checked')).toHaveText('Cook');
    expect(writes()).toEqual([]);
  });

  test('says in the question that a merge failed, then merges and returns to the Roles', async () => {
    const mergeRequest = '**/roles/*/merge';
    await page.route(mergeRequest, (route) => route.fulfill({ status: 500, json: { code: 'internal_error' } }), {
      times: 1,
    });
    await mergeChoice().getByRole('button', { name: 'Merge', exact: true }).click();
    await mergeQuestion().getByRole('button', { name: 'Merge', exact: true }).click();
    await expect(mergeQuestion().getByRole('alert')).toBeVisible();
    await expect(page.locator('[data-sonner-toast]')).toHaveCount(0);
    const held = Promise.withResolvers<undefined>();
    await page.route(mergeRequest, async (route) => {
      await held.promise;
      await route.continue();
    });
    await mergeQuestion().getByRole('button', { name: 'Merge', exact: true }).click();
    await mergeQuestion().getByRole('button', { name: 'Close' }).click();
    await expect(mergeChoice().getByRole('button', { name: 'Merge', exact: true })).toBeDisabled();
    await pressBack();
    await expect(mergeChoice()).toBeHidden();
    await expect(dialog('Runner').getByRole('button', { name: 'Archive Runner' })).toBeDisabled();
    held.resolve(undefined);
    await expect(dialog('Runner')).toBeHidden();
    await page.unroute(mergeRequest);
    await expect(dialog('Roles').getByRole('button', { name: 'Add a Role' })).toBeFocused();
    await expect(dialog('Roles').getByRole('button', { name: 'Runner' })).toBeHidden();
    await pressBack();
    await expect(line('Roles')).toContainText('2 Roles');
  });

  test('archives a Role from its page', async () => {
    await openRole('Server');
    await dialog('Server').getByRole('button', { name: 'Archive Server' }).click();
    const confirmation = page.getByRole('alertdialog');
    await page.route(
      (url) => url.pathname.endsWith('/archive'),
      (route) => route.fulfill({ status: 409, json: { code: 'role_is_usual_role' } }),
      { times: 1 },
    );
    await confirmation.getByRole('button', { name: 'Archive', exact: true }).click();
    await expect(confirmation.getByRole('alert')).toContainText('usual Role');
    await expect(page.locator('[data-sonner-toast]')).toHaveCount(0);
    await confirmation.getByRole('button', { name: 'Archive', exact: true }).click();
    await expect(confirmation).toBeHidden();
    await expect(dialog('Server')).toBeHidden();
    await expect(dialog('Roles').getByRole('button', { name: 'Server' })).toBeHidden();
    await expect(dialog('Roles').getByRole('button', { name: 'Add a Role' })).toBeFocused();
    await pressBack();
    await expect(line('Roles')).toContainText('1 Role');
  });

  test('still shows and opens every line when Opening Hours fail to load', async () => {
    await line('Departments').click();
    await page.route(
      (url) => url.pathname.endsWith('/opening-hours'),
      (route) => route.fulfill({ status: 500, json: { code: 'internal_error' } }),
    );
    await dialog('Departments').getByRole('button', { name: 'Add a Department' }).click();
    await dialog('Add a Department').getByLabel('Name of the new Department').fill('Terrace');
    await dialog('Add a Department').getByRole('button', { name: 'Add Department' }).click();
    await expect(dialog('Add a Department')).toBeHidden();
    await expect(dialog('Departments').getByRole('button', { name: 'Terrace' })).toBeVisible();
    await dialog('Departments').getByRole('button', { name: 'Back' }).click();
    await expect(line('Opening Hours')).toContainText('The usual week');
    await line('Roles').click();
    await expect(dialog('Roles')).toBeVisible();
    await pressBack();
    await expect(dialog('Roles')).toBeHidden();
    await page.unrouteAll({ behavior: 'ignoreErrors' });
  });

  test('opens the other parts full screen and Back returns to the menu', async ({ browserName }, testInfo) => {
    for (const [name, content] of [
      ['Managers', 'Managers'],
      ['Opening Hours', 'Close-down Time'],
      ['Special Days', 'Add a Special Day'],
      ['Bank Holidays', 'Part of the UK'],
    ] as const) {
      await line(name).click();
      await expect(dialog(name)).toBeVisible();
      await expect(dialog(name)).toContainText(content);
      await screenshotCloseUp(dialog(name), { name: name.split(' ', 1)[0] ?? name, browserName, testInfo });
      await pressBack();
      await expect(dialog(name)).toBeHidden();
    }
  });

  const screens = [
    { label: '390 by 844', width: 390, height: 844 },
    { label: '412 by 915', width: 412, height: 915 },
    { label: 'landscape 844 by 390', width: 844, height: 390 },
  ];

  function nextFrame() {
    return page.evaluate(() => new Promise((resolve) => requestAnimationFrame(resolve)));
  }

  async function dragUp(touch: CDPSession, width: number, height: number) {
    const steps = 10;
    const x = width / 2;
    const from = height * 0.8;
    const to = height * 0.3;
    await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y: from }] });
    for (let step = 1; step <= steps; step += 1) {
      await touch.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [{ x, y: from + ((to - from) * step) / steps }],
      });
      await nextFrame();
    }
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await nextFrame();
  }

  async function scrollByTouchUntilInView(last: Locator, scrollingBottom: number) {
    const touch = await page.context().newCDPSession(page);
    await expect
      .poll(async () => {
        const box = await last.boundingBox();
        if (box && box.y + box.height <= scrollingBottom) {
          return true;
        }
        const viewport = page.viewportSize();
        await dragUp(touch, viewport?.width ?? 0, scrollingBottom);
        return false;
      })
      .toBe(true);
  }

  for (const screen of screens) {
    test.describe(`on a ${screen.label} screen`, () => {
      test.beforeAll(async () => {
        await resizeWindow(page, screen);
      });

      test.afterAll(async () => {
        await resizeWindow(page, phone390);
      });

      for (const name of menuLines) {
        test(`${name} fills the screen`, async () => {
          await line(name).click();
          await expectFillsTheScreen(name, screen);
          await pressBack();
          await expect(dialog(name)).toBeHidden();
        });
      }

      test('the dialogs opened from Opening Hours and Special Days fill the screen', async () => {
        const opened = page.getByRole('dialog');
        await line('Opening Hours').click();
        await dialog('Opening Hours')
          .getByRole('button', { name: /^Monday/ })
          .click();
        await expect.poll(() => opened.boundingBox()).toMatchObject(everything(screen));
        await pressBack();
        await expect(dialog('Opening Hours')).toBeVisible();
        await pressBack();
        await expect(menu()).toBeVisible();
        await line('Special Days').click();
        await dialog('Special Days').getByRole('button', { name: 'Add a Special Day' }).click();
        await expect.poll(() => opened.boundingBox()).toMatchObject(everything(screen));
        await pressBack();
        await expect(dialog('Special Days')).toBeVisible();
        await dialog('Special Days').getByRole('list', { name: 'Special Days' }).getByRole('button').first().click();
        await expect.poll(() => opened.boundingBox()).toMatchObject(everything(screen));
        await pressBack();
        await expect(dialog('Special Days')).toBeVisible();
        await pressBack();
        await expect(menu()).toBeVisible();
      });

      test('Opening Hours scrolls by touch to its last day', async () => {
        await line('Opening Hours').click();
        const lastLine = dialog('Opening Hours').getByRole('button', { name: /^Close-down Time/ });
        await scrollByTouchUntilInView(lastLine, screen.height);
        await expect(lastLine).toBeInViewport();
        await pressBack();
      });

      test('Special Days scrolls by touch to the last item', async () => {
        await line('Special Days').click();
        const lastItem = dialog('Special Days').getByRole('list', { name: 'Special Days' }).getByRole('button').last();
        const footer = await dialog('Special Days').locator('[data-dialog-footer]').boundingBox();
        await scrollByTouchUntilInView(lastItem, footer?.y ?? screen.height);
        await expect(lastItem).toBeInViewport();
        await pressBack();
      });
    });
  }
});

test.describe('Adding the last Role on a phone', () => {
  test('puts focus on the new Role, as Add a Role is then off', async ({ browser, baseURL }) => {
    const owner = await signUpOwner(baseURL);
    const venueId = (await createVenue(owner, { name: 'The Crown', timeZone: 'Europe/London' })).id;
    for (let number = 1; number < ROLE_LIMIT; number += 1) {
      await addRole(owner, { venueId, name: `Role ${number}` });
    }
    const context = await browser.newContext({ viewport: phone390, hasTouch: true, reducedMotion: 'reduce' });
    const page = await openPageIn(context);
    await logIn(page, owner, 'The Crown');
    await page.getByRole('tab', { name: 'Settings' }).click();
    await page
      .getByRole('list', { name: 'Settings' })
      .getByRole('button', { name: /^Roles/ })
      .click();
    const roles = page.getByRole('dialog', { name: 'Roles', exact: true });
    await roles.getByRole('button', { name: 'Add a Role' }).click();
    const add = page.getByRole('dialog', { name: 'Add a Role' });
    await add.getByLabel('New Role').fill('Cellar Hand');
    await add.getByRole('button', { name: 'Add Role' }).click();
    await expect(add).toBeHidden();
    await expect(roles.getByRole('button', { name: 'Cellar Hand' })).toBeFocused();
    await expect(roles.getByRole('button', { name: 'Add a Role' })).toBeDisabled();
    await context.close();
  });
});

test.describe('The phone Settings menu and lists', () => {
  test('reach both edges and count each Department and Role', async ({ browser, baseURL, browserName }, testInfo) => {
    const owner = await signUpOwner(baseURL);
    const venueId = (await createVenue(owner, { name: 'The Swan', timeZone: 'Europe/London' })).id;
    await addDepartment(owner, venueId, { name: 'Bar', currentDepartmentName: 'Kitchen' });
    const chef = await addRole(owner, { venueId, name: 'Chef' });
    const porter = await addRole(owner, { venueId, name: 'Porter' });
    const sam = await addStaffMember(owner, venueId, { name: 'Sam', roleId: chef.id });
    await setStaffMemberRoles(owner, {
      venueId,
      staffMemberId: sam.id,
      roles: { roleIds: [chef.id, porter.id], usualRoleId: chef.id },
    });
    const context = await browser.newContext({ viewport: phone390, hasTouch: true, isMobile: true });
    const page = await openPageIn(context);
    await logIn(page, owner, 'The Swan');
    await page.getByRole('tab', { name: 'Settings' }).click();

    const menu = page.getByRole('list', { name: 'Settings' });
    await expect.poll(() => menu.boundingBox()).toMatchObject({ x: 0, width: phone390.width });
    await screenshotStep(page, { browserName, testInfo, name: 'menu' });

    const requests: string[] = [];
    page.on('request', (request) => {
      requests.push(new URL(request.url()).pathname);
    });

    await menu.getByRole('button', { name: /^Departments/ }).click();
    const departments = page.getByRole('dialog', { name: 'Departments', exact: true });
    await expect(departments.getByRole('button', { name: 'Kitchen' })).toContainText('2 Roles');
    await expect(departments.getByRole('button', { name: 'Bar' })).toContainText('0 Roles');
    await expect(departments).toContainText('2 of 20 Departments');
    await expect(departments).toHaveAccessibleDescription('');
    await screenshotStep(page, { browserName, testInfo, name: 'departments' });
    await departments.getByRole('button', { name: 'Back' }).click();

    await menu.getByRole('button', { name: /^Roles/ }).click();
    const roles = page.getByRole('dialog', { name: 'Roles', exact: true });
    await expect(roles.getByRole('button', { name: 'Chef' })).toContainText('1 staff');
    await expect(roles.getByRole('button', { name: 'Porter' })).toContainText('1 staff');
    await expect(roles).toContainText('2 of 50 Roles');
    await expect(roles).toHaveAccessibleDescription('');
    await screenshotStep(page, { browserName, testInfo, name: 'roles' });
    expect(requests.filter((path) => path.startsWith('/api/venues/'))).toEqual([]);
    await context.close();
  });
});

test.describe('Roles on a phone when the staff list cannot be fetched', () => {
  test('still open, and count the staff once the list is asked for again', async ({ browser, baseURL }) => {
    const owner = await signUpOwner(baseURL);
    const venueId = (await createVenue(owner, { name: 'The Plough', timeZone: 'Europe/London' })).id;
    const chef = await addRole(owner, { venueId, name: 'Chef' });
    await addStaffMember(owner, venueId, { name: 'Sam', roleId: chef.id });
    const context = await browser.newContext({ viewport: phone390, hasTouch: true, isMobile: true });
    const page = await openPageIn(context);
    await logIn(page, owner, 'The Plough');
    const staffList = '**/api/venues/*/staff-members';
    await page.route(staffList, (route) => route.fulfill({ status: 500, json: { code: 'internal_error' } }));
    await page.goto(`/venues/${venueId}`);

    const menu = page.getByRole('list', { name: 'Settings' });
    const roles = page.getByRole('dialog', { name: 'Roles', exact: true });
    await menu.getByRole('button', { name: /^Roles/ }).click();
    await expect(roles.getByRole('button', { name: 'Chef' })).toHaveText('Chef');
    await roles.getByRole('button', { name: 'Chef' }).click();
    const chefPage = page.getByRole('dialog', { name: 'Chef', exact: true });
    await expect(chefPage.getByLabel('Name', { exact: true })).toBeVisible();
    await chefPage.getByRole('button', { name: 'Back' }).click();
    await expect(chefPage).toBeHidden();
    await roles.getByRole('button', { name: 'Back' }).click();
    await expect(roles).toBeHidden();

    await page.unroute(staffList);
    await menu.getByRole('button', { name: /^Roles/ }).click();
    await expect(roles.getByRole('button', { name: 'Chef' })).toContainText('1 staff');
    await context.close();
  });
});

test.describe('Settings on a tablet', () => {
  test('opens each part over the whole screen', async ({ browser, baseURL }) => {
    const owner = await signUpOwner(baseURL);
    await createVenue(owner, { name: 'The Anchor', timeZone: 'Europe/London' });
    const tablet = { width: 820, height: 1180 };
    const context = await browser.newContext({ viewport: tablet, hasTouch: true, reducedMotion: 'reduce' });
    const page = await openPageIn(context);
    await logIn(page, owner, 'The Anchor');
    await page.getByRole('tab', { name: 'Settings' }).click();
    await page
      .getByRole('list', { name: 'Settings' })
      .getByRole('button', { name: /^Roles/ })
      .click();
    await expect
      .poll(() => page.getByRole('dialog', { name: 'Roles', exact: true }).boundingBox())
      .toMatchObject({ x: 0, y: 0, width: tablet.width, height: tablet.height });
    await context.close();
  });
});
