import { expect, test, type Page } from '@playwright/test';
import { openPageIn, screenshotCloseUp, screenshotStep } from '../journey-page';
import { addDepartment, addRole, addStaffMember, createVenue, logIn, setStaffMemberRoles, signUpOwner } from '../seed';
import {
  addHoursAndDates,
  closeSettings,
  phone390,
  pressBack,
  setUpSettings,
  timeZone,
  venueName,
  type Settings,
} from './setup';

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
const otherParts = [
  { name: 'Managers', content: 'Managers' },
  { name: 'Opening Hours', content: 'Close-down Time' },
  { name: 'Special Days', content: 'Add a Special Day' },
  { name: 'Bank Holidays', content: 'Part of the UK' },
];

let settings: Settings;

test.beforeAll(async ({ browser, baseURL }) => {
  settings = await setUpSettings(browser, baseURL, addHoursAndDates);
});

test.afterAll(async () => {
  await closeSettings(settings);
});

test.describe.serial('when the Owner opens Settings on a phone', () => {
  test('the menu lists every part', async ({ browserName }, testInfo) => {
    const { page } = settings;
    await screenshotStep(page, { browserName, testInfo });
    for (const name of menuLines) {
      await expect(line(page, name)).toBeVisible();
    }
  });

  test('each line says what is set', async () => {
    const { page } = settings;
    await expect(line(page, 'Venue name')).toContainText(venueName);
    await expect(line(page, 'Departments')).toContainText('Kitchen, Bar');
    await expect(line(page, 'Roles')).toContainText('1 Role');
    await expect(line(page, 'Opening Hours')).toContainText('Kitchen closed Monday');
    await expect(line(page, 'Special Days')).toContainText(/Next: \w{3},? \d{1,2} \w{3}/);
    await expect(line(page, 'Bank Holidays')).toContainText('England and Wales');
  });

  test('the menu fits the screen', async () => {
    const overflow = await settings.page.evaluate(() => ({
      down: document.documentElement.scrollHeight - window.innerHeight,
      sideways: document.documentElement.scrollWidth - window.innerWidth,
    }));
    expect(overflow.down).toBeLessThanOrEqual(0);
    expect(overflow.sideways).toBeLessThanOrEqual(0);
  });
});

for (const { name, content } of otherParts) {
  test.describe.serial(`when the Owner opens ${name} from the menu`, () => {
    test(`${name} shows on a page of its own`, async ({ browserName }, testInfo) => {
      const { page } = settings;
      await line(page, name).click();
      await expect(dialog(page, name)).toBeVisible();
      await expect(dialog(page, name)).toContainText(content);
      await screenshotCloseUp(dialog(page, name), { name: name.split(' ', 1)[0] ?? name, browserName, testInfo });
    });

    test(`Back closes ${name}`, async () => {
      const { page } = settings;
      await pressBack(page);
      await expect(dialog(page, name)).toBeHidden();
    });
  });
}

test.describe.serial('when the Owner renames the Venue', () => {
  let own: Settings;

  test.beforeAll(async ({ browser, baseURL }) => {
    own = await setUpSettings(browser, baseURL);
  });

  test.afterAll(async () => {
    await closeSettings(own);
  });

  test('Venue name opens full screen', async ({ browserName }, testInfo) => {
    await line(own.page, 'Venue name').click();
    await expect(dialog(own.page, 'Venue name')).toBeVisible();
    await screenshotStep(own.page, { browserName, testInfo });
    await expect
      .poll(async () => {
        const footer = await dialog(own.page, 'Venue name').locator('[data-slot="dialog-footer"]').boundingBox();
        return (footer?.y ?? 0) + (footer?.height ?? 0);
      })
      .toBe(phone390.height);
  });

  test('Save goes back to the menu', async () => {
    await dialog(own.page, 'Venue name').getByLabel('Venue name').fill('The Bell Inn');
    await dialog(own.page, 'Venue name').getByRole('button', { name: 'Save', exact: true }).click();
    await expect(dialog(own.page, 'Venue name')).toBeHidden();
  });

  test('the menu shows the new name', async () => {
    await expect(line(own.page, 'Venue name')).toContainText('The Bell Inn');
  });
});

test.describe.serial('when Opening Hours fail to load', () => {
  let own: Settings;

  test.beforeAll(async ({ browser, baseURL }) => {
    own = await setUpSettings(browser, baseURL);
    await line(own.page, 'Departments').click();
    await own.page.route(
      (url) => url.pathname.endsWith('/opening-hours'),
      (route) => route.fulfill({ status: 500, json: { code: 'internal_error' } }),
    );
    await dialog(own.page, 'Departments').getByRole('button', { name: 'Add a Department' }).click();
    await dialog(own.page, 'Add a Department').getByLabel('Name of the new Department').fill('Terrace');
  });

  test.afterAll(async () => {
    await own.page.unrouteAll({ behavior: 'ignoreErrors' });
    await closeSettings(own);
  });

  test('a new Department is still listed', async () => {
    await dialog(own.page, 'Add a Department').getByRole('button', { name: 'Add Department' }).click();
    await expect(dialog(own.page, 'Add a Department')).toBeHidden();
    await expect(dialog(own.page, 'Departments').getByRole('button', { name: 'Terrace' })).toBeVisible();
  });

  test('the Opening Hours line still shows', async () => {
    await dialog(own.page, 'Departments').getByRole('button', { name: 'Back' }).click();
    await expect(line(own.page, 'Opening Hours')).toContainText('The usual week');
  });

  test('another line still opens', async () => {
    await line(own.page, 'Roles').click();
    await expect(dialog(own.page, 'Roles')).toBeVisible();
  });

  test('Back closes it', async () => {
    await pressBack(own.page);
    await expect(dialog(own.page, 'Roles')).toBeHidden();
  });
});

test.describe.serial('when a Staff Member has two Roles', () => {
  const requests: string[] = [];
  let page: Page;

  test.beforeAll(async ({ browser, baseURL }) => {
    const owner = await signUpOwner(baseURL);
    const venueId = (await createVenue(owner, { name: 'The Swan', timeZone })).id;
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
    page = await openPageIn(context);
    await logIn(page, owner, 'The Swan');
    await page.getByRole('tab', { name: 'Settings' }).click();
  });

  test.afterAll(async () => {
    await page.context().close();
  });

  test('the menu reaches both edges', async ({ browserName }, testInfo) => {
    await expect
      .poll(() => page.getByRole('list', { name: 'Settings' }).boundingBox())
      .toMatchObject({ x: 0, width: phone390.width });
    await screenshotStep(page, { browserName, testInfo, name: 'menu' });
  });

  test('Departments counts the Roles in each', async ({ browserName }, testInfo) => {
    page.on('request', (request) => {
      requests.push(new URL(request.url()).pathname);
    });
    await line(page, 'Departments').click();
    const departments = dialog(page, 'Departments');
    await expect(departments.getByRole('button', { name: 'Kitchen' })).toContainText('2 Roles');
    await expect(departments.getByRole('button', { name: 'Bar' })).toContainText('0 Roles');
    await expect(departments).toContainText('2 of 20 Departments');
    await expect(departments).toHaveAccessibleDescription('');
    await screenshotStep(page, { browserName, testInfo, name: 'departments' });
  });

  test('Roles counts the staff in each', async ({ browserName }, testInfo) => {
    await dialog(page, 'Departments').getByRole('button', { name: 'Back' }).click();
    await line(page, 'Roles').click();
    const roles = dialog(page, 'Roles');
    await expect(roles.getByRole('button', { name: 'Chef' })).toContainText('1 staff');
    await expect(roles.getByRole('button', { name: 'Porter' })).toContainText('1 staff');
    await expect(roles).toContainText('2 of 50 Roles');
    await expect(roles).toHaveAccessibleDescription('');
    await screenshotStep(page, { browserName, testInfo, name: 'roles' });
  });

  test('opening the two lists fetches nothing more for the Venue', () => {
    expect(requests.filter((path) => path.startsWith('/api/venues/'))).toEqual([]);
  });
});

function line(page: Page, name: string) {
  return page.getByRole('list', { name: 'Settings' }).getByRole('button', { name: new RegExp(`^${name}`) });
}

function dialog(page: Page, name: string) {
  return page.getByRole('dialog', { name, exact: true });
}
