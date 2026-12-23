import { expect, test, type BrowserContext, type CDPSession, type Locator, type Page } from '@playwright/test';
import { openPageIn, screenshotCloseUp, screenshotStep } from './journey-page';
import {
  addClosedSpecialDay,
  addDepartment,
  addRole,
  createVenue,
  logIn,
  setDepartmentHours,
  signUpOwner,
  type Owner,
} from './seed';

function everything(screen: { width: number; height: number }) {
  return { x: 0, y: 0, width: screen.width, height: screen.height };
}

const venueName = 'The Bell';
const phone390 = { width: 390, height: 844 };
const menuLines = ['Venue name', 'Departments', 'Roles', 'Managers', 'Opening Hours', 'Special Days and Bank Holidays'];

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
    await addRole(owner, { venueId, name: 'Chef' });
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
    await expect(line('Special Days and Bank Holidays')).toContainText(
      '8 Special Days · Bank Holidays: England and Wales',
    );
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
    await dialog('Venue name').getByRole('button', { name: 'Save name' }).click();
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
    await screenshotStep(page, { browserName, testInfo, name: 'department' });
    await page.goBack();
    await expect(dialog('Bar')).toBeHidden();
    await expect(dialog('Departments')).toBeVisible();
    await page.goBack();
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
    await page.goBack();
    await expect(dialog('Departments')).toBeHidden();
  });

  test('renames a Department and the menu line lists the new name', async () => {
    await line('Departments').click();
    await dialog('Departments').getByRole('button', { name: 'Bar' }).click();
    await dialog('Bar').getByLabel('New name for Bar').fill('Taproom');
    await dialog('Bar').getByRole('button', { name: 'Save' }).click();
    await expect(dialog('Bar')).toBeHidden();
    await expect(dialog('Departments').getByRole('button', { name: 'Taproom' })).toBeVisible();
    await page.goBack();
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
    await page.goBack();
    await expect(line('Departments')).toContainText('Kitchen, Taproom');
  });

  test('keeps the Archive button above the pinned Save and Cancel on a Department page', async () => {
    await line('Departments').click();
    await dialog('Departments').getByRole('button', { name: 'Kitchen' }).click();
    const archive = await dialog('Kitchen').getByRole('button', { name: 'Archive Kitchen' }).boundingBox();
    const save = await dialog('Kitchen').getByRole('button', { name: 'Save' }).boundingBox();
    expect((archive?.y ?? 0) + (archive?.height ?? 0)).toBeLessThan(save?.y ?? 0);
    await page.goBack();
    await expect(dialog('Kitchen')).toBeHidden();
    await page.goBack();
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
    await expect(dialog('Chef').getByLabel('New name for Chef')).toBeFocused();
    await expect(dialog('Chef').getByRole('button', { name: 'Cancel' })).toHaveCount(0);
    await dialog('Chef').getByLabel('New name for Chef').fill('Chef de partie');
    await dialog('Chef').getByLabel('Move Chef to').selectOption('Taproom');
    await expect(dialog('Chef').getByLabel('New name for Chef')).toHaveValue('Chef de partie');
    await dialog('Chef').getByLabel('Move Chef to').selectOption('');
    await dialog('Chef').getByLabel('New name for Chef').fill('Chef');
    await screenshotStep(page, { browserName, testInfo, name: 'role' });
    await page.setViewportSize({ width: 844, height: 390 });
    await expectFillsTheScreen('Chef', { width: 844, height: 390 });
    await page.setViewportSize(phone390);
    await expectFillsTheScreen('Chef', phone390);
    await page.goBack();
    await expect(dialog('Chef')).toBeHidden();
    await expect(dialog('Roles')).toBeVisible();
    await page.goBack();
    await expect(dialog('Roles')).toBeHidden();
    await expect(menu()).toBeVisible();
  });

  test('keeps Save and Move on a Role page in the bar at the bottom of the screen', async ({
    browserName,
  }, testInfo) => {
    await openRole('Chef');
    const footer = dialog('Chef').locator('[data-slot="dialog-footer"]');
    await expect
      .poll(async () => {
        const box = await footer.boundingBox();
        return (box?.y ?? 0) + (box?.height ?? 0);
      })
      .toBe(phone390.height);
    for (const name of ['Move', 'Save']) {
      const button = footer.getByRole('button', { name, exact: true });
      expect((await button.boundingBox())?.height).toBe(50);
    }
    await footer.getByRole('button', { name: 'Move', exact: true }).click();
    await expect(dialog('Chef').getByLabel('Move Chef to')).toHaveAttribute('aria-invalid', 'true');
    await screenshotCloseUp(dialog('Chef'), { name: 'role-page-footer', browserName, testInfo });
    await page.goBack();
    await expect(dialog('Chef')).toBeHidden();
    await page.goBack();
    await expect(menu()).toBeVisible();
  });

  test('asks before leaving a Role page with changes, and keeps them on Keep editing', async () => {
    await openRole('Chef');
    const ask = page.getByRole('alertdialog', { name: 'Leave without saving?' });
    await dialog('Chef').getByLabel('New name for Chef').fill('Sous Chef');
    await dialog('Chef').getByRole('button', { name: 'Close' }).click();
    await ask.getByRole('button', { name: 'Keep editing' }).click();
    await expect(dialog('Chef').getByLabel('New name for Chef')).toHaveValue('Sous Chef');
    await page.goBack();
    await ask.getByRole('button', { name: 'Discard changes' }).click();
    await expect(dialog('Chef')).toBeHidden();
    await expect(dialog('Roles').getByRole('button', { name: 'Chef' })).toBeFocused();
    await dialog('Roles').getByRole('button', { name: 'Chef' }).click();
    await dialog('Chef').getByLabel('Move Chef to').selectOption('Taproom');
    await page.goBack();
    await ask.getByRole('button', { name: 'Discard changes' }).click();
    await expect(dialog('Chef')).toBeHidden();
    await expect(ask).toBeHidden();
    await expect(dialog('Roles').getByRole('button', { name: 'Chef' })).toBeFocused();
    await page.goBack();
    await expect(menu()).toBeVisible();
  });

  test('renames a Role and moves it to another Department', async () => {
    await openRole('Chef');
    await dialog('Chef').getByLabel('New name for Chef').fill('Cook');
    await dialog('Chef').getByRole('button', { name: 'Save', exact: true }).click();
    await expect(dialog('Chef')).toBeHidden();
    await expect(dialog('Roles').getByRole('list', { name: 'Roles in Kitchen' })).toContainText('Cook');
    await dialog('Roles').getByRole('button', { name: 'Cook' }).click();
    await dialog('Cook').getByLabel('Move Cook to').selectOption('Taproom');
    await dialog('Cook').getByRole('button', { name: 'Move', exact: true }).click();
    await expect(dialog('Cook')).toBeHidden();
    await expect(dialog('Roles').getByRole('list', { name: 'Roles in Taproom' })).toContainText('Cook');
    await expect(dialog('Roles').getByRole('list', { name: 'Roles in Kitchen' })).toBeHidden();
    await expect(dialog('Roles').getByRole('button', { name: 'Cook' })).toBeFocused();
    await page.goBack();
    await expect(line('Roles')).toContainText('1 Role');
  });

  test('keeps a Role page open after Move while the new name is not saved', async ({ browserName }, testInfo) => {
    await openRole('Cook');
    await expect(dialog('Cook').getByRole('status')).toHaveText('');
    await dialog('Cook').getByLabel('New name for Cook').fill('Head Cook');
    await dialog('Cook').getByLabel('Move Cook to').selectOption('Kitchen');
    await dialog('Cook').getByRole('button', { name: 'Move', exact: true }).click();
    await expect(dialog('Cook').getByRole('status')).toHaveText(
      "Moved to Kitchen. The new name isn't saved yet: tap Save.",
    );
    await expect(dialog('Cook').getByLabel('New name for Cook')).toHaveValue('Head Cook');
    await screenshotCloseUp(dialog('Cook'), { name: 'name-unsaved', browserName, testInfo });
    await dialog('Cook').getByRole('button', { name: 'Save', exact: true }).click();
    await expect(dialog('Head Cook')).toBeHidden();
    await expect(dialog('Roles').getByRole('list', { name: 'Roles in Kitchen' })).toContainText('Head Cook');
    await page.goBack();
    await expect(dialog('Roles')).toBeHidden();
  });

  test('keeps a Role page open after Save while it has not moved', async () => {
    await openRole('Head Cook');
    await dialog('Head Cook').getByLabel('New name for Head Cook').fill('Cook');
    await dialog('Head Cook').getByLabel('Move Head Cook to').selectOption('Taproom');
    await dialog('Head Cook').getByRole('button', { name: 'Save', exact: true }).click();
    await expect(dialog('Cook').getByRole('status')).toHaveText("Name saved. It hasn't moved yet: tap Move.");
    await dialog('Cook').getByRole('button', { name: 'Move', exact: true }).click();
    await expect(dialog('Cook')).toBeHidden();
    await expect(dialog('Roles').getByRole('list', { name: 'Roles in Taproom' })).toContainText('Cook');
    await page.goBack();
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
    await page.goBack();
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
    await page.goBack();
    await expect(dialog('Add a Role')).toBeHidden();
    await expect(dialog('Roles')).toBeVisible();
    await addRoleFromTheFooter('Taproom', 'Runner');
    await addRoleFromTheFooter('Kitchen', 'Server');
    await expect(dialog('Roles')).toContainText('3 of 50 Roles');
    await page.goBack();
    await expect(line('Roles')).toContainText('3 Roles');
  });

  test('merges a Role into another in its Department, and offers no merge when it is alone', async () => {
    await openRole('Server');
    await expect(dialog('Server').getByLabel(/^Merge Server into/)).toBeHidden();
    await page.goBack();
    await expect(dialog('Server')).toBeHidden();
    await dialog('Roles').getByRole('button', { name: 'Runner' }).click();
    await expect(dialog('Runner')).toBeVisible();
    await dialog('Runner').getByLabel('Merge Runner into').selectOption('Cook');
    const mergeRequest = '**/roles/*/merge';
    const held = Promise.withResolvers<undefined>();
    await page.route(mergeRequest, async (route) => {
      await held.promise;
      await route.continue();
    });
    await dialog('Runner').getByRole('button', { name: 'Merge', exact: true }).click();
    for (const name of ['Save', 'Move', 'Merge', 'Archive Runner']) {
      await expect(dialog('Runner').getByRole('button', { name, exact: true })).toBeDisabled();
    }
    held.resolve(undefined);
    await expect(dialog('Runner')).toBeHidden();
    await page.unroute(mergeRequest);
    await expect(dialog('Roles').getByRole('button', { name: 'Add a Role' })).toBeFocused();
    await expect(dialog('Roles').getByRole('button', { name: 'Runner' })).toBeHidden();
    await page.goBack();
    await expect(line('Roles')).toContainText('2 Roles');
  });

  test('archives a Role from its page', async () => {
    await openRole('Server');
    await dialog('Server').getByRole('button', { name: 'Archive Server' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Archive', exact: true }).click();
    await expect(page.getByRole('alertdialog')).toBeHidden();
    await expect(dialog('Server')).toBeHidden();
    await expect(dialog('Roles').getByRole('button', { name: 'Server' })).toBeHidden();
    await expect(dialog('Roles').getByRole('button', { name: 'Add a Role' })).toBeFocused();
    await page.goBack();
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
    await dialog('Departments').getByRole('button', { name: 'Close' }).click();
    await expect(line('Opening Hours')).toContainText('The usual week');
    await line('Roles').click();
    await expect(dialog('Roles')).toBeVisible();
    await page.goBack();
    await expect(dialog('Roles')).toBeHidden();
    await page.unrouteAll({ behavior: 'ignoreErrors' });
  });

  test('opens the other parts full screen and Back returns to the menu', async ({ browserName }, testInfo) => {
    for (const [name, content] of [
      ['Managers', 'Managers'],
      ['Opening Hours', 'A usual week'],
      ['Special Days and Bank Holidays', 'Part of the UK'],
    ] as const) {
      await line(name).click();
      await expect(dialog(name)).toBeVisible();
      await expect(dialog(name)).toContainText(content);
      await screenshotCloseUp(dialog(name), { name: name.split(' ', 1)[0] ?? name, browserName, testInfo });
      await page.goBack();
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

  async function scrollByTouchUntilInView(last: Locator, screenHeight: number) {
    const touch = await page.context().newCDPSession(page);
    await expect
      .poll(async () => {
        const box = await last.boundingBox();
        if (box && box.y + box.height <= screenHeight) {
          return true;
        }
        const viewport = page.viewportSize();
        await dragUp(touch, viewport?.width ?? 0, viewport?.height ?? 0);
        return false;
      })
      .toBe(true);
  }

  for (const screen of screens) {
    test.describe(`on a ${screen.label} screen`, () => {
      test.beforeAll(async () => {
        await page.setViewportSize(screen);
      });

      test.afterAll(async () => {
        await page.setViewportSize(phone390);
      });

      for (const name of menuLines) {
        test(`${name} fills the screen`, async () => {
          await line(name).click();
          await expectFillsTheScreen(name, screen);
          await page.goBack();
          await expect(dialog(name)).toBeHidden();
        });
      }

      test('the dialogs opened from Opening Hours and Special Days fill the screen', async () => {
        const opened = () => page.getByRole('dialog');
        await line('Opening Hours').click();
        await dialog('Opening Hours').getByRole('button', { name: "Edit Monday's Opening Hours" }).first().click();
        await expect.poll(() => opened().boundingBox()).toMatchObject(everything(screen));
        await page.goBack();
        await expect(dialog('Opening Hours')).toBeVisible();
        await page.goBack();
        await expect(menu()).toBeVisible();
        await line('Special Days and Bank Holidays').click();
        await dialog('Special Days and Bank Holidays').getByRole('button', { name: 'Add Special Day' }).click();
        await expect.poll(() => opened().boundingBox()).toMatchObject(everything(screen));
        await page.goBack();
        await expect(dialog('Special Days and Bank Holidays')).toBeVisible();
        await dialog('Special Days and Bank Holidays').getByRole('button', { name: /^Edit/ }).first().click();
        await expect.poll(() => opened().boundingBox()).toMatchObject(everything(screen));
        await page.goBack();
        await expect(dialog('Special Days and Bank Holidays')).toBeVisible();
        await page.goBack();
        await expect(menu()).toBeVisible();
      });

      test('Opening Hours scrolls by touch to its last day', async () => {
        await line('Opening Hours').click();
        const lastDay = dialog('Opening Hours').getByRole('heading', { name: 'Sunday' });
        await scrollByTouchUntilInView(lastDay, screen.height);
        await expect(lastDay).toBeInViewport();
        await page.goBack();
      });

      test('Special Days scrolls by touch to the last item', async () => {
        await line('Special Days and Bank Holidays').click();
        const lastItem = dialog('Special Days and Bank Holidays').getByText('Part of the UK');
        await scrollByTouchUntilInView(lastItem, screen.height);
        await expect(lastItem).toBeInViewport();
        await page.goBack();
      });
    });
  }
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
