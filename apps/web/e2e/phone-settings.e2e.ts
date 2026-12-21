import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { openPageIn, screenshotStep } from './journey-page';
import { addDepartment, addRole, createVenue, logIn, setDepartmentHours, signUpOwner, type Owner } from './seed';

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
      '0 Special Days · Bank Holidays: England and Wales',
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

  test('adds a Department and archives it from its page', async () => {
    await line('Departments').click();
    await dialog('Departments').getByRole('button', { name: 'Add a Department' }).click();
    await dialog('Add a Department').getByLabel('Name of the new Department').fill('Cellar');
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

  test('opens the other parts full screen and Back returns to the menu', async () => {
    for (const [name, content] of [
      ['Roles', 'Manage Roles'],
      ['Managers', 'Managers'],
      ['Opening Hours', 'A usual week'],
      ['Special Days and Bank Holidays', 'Part of the UK'],
    ] as const) {
      await line(name).click();
      await expect(dialog(name)).toBeVisible();
      await expect(dialog(name)).toContainText(content);
      await page.goBack();
      await expect(dialog(name)).toBeHidden();
    }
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
