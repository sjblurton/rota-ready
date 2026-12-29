import { addDays } from '@rota-ready/shared';
import { expect, test, type Browser, type BrowserContext, type Locator, type Page } from '@playwright/test';
import { openPageIn, pickDate, screenshotCloseUp, screenshotStep } from './journey-page';
import {
  addDepartment,
  addRoleToDepartment,
  addStaffMember,
  addUnavailableDate,
  addUnavailableEveryWeek,
  createVenue,
  logIn,
  setStaffMemberRoles,
  signUpOwner,
  staffMemberNamed,
  thisWeekShownTo,
  type Owner,
} from './seed';
import { resizeWindow } from './resize-window';

const venueName = 'The Bell';
const phone = { width: 390, height: 844 };
const departments = [
  'Front of House and Table Service',
  'Kitchen and Cellar Preparation',
  'Cocktail and Wine Bar Upstairs',
  'Supercalifragilisticexpialidocious',
  'Events',
] as const;
const longRole = 'Senior Extraordinarilyoverqualified Head Sommelier';
const longFirstName = 'Alexandrinawilhelminaconstantina';
const longName = `${longFirstName} Featherstonehaugh-Cholmondeley`;
const addedName = 'Bartholomew Wolfeschlegelsteinhausen';
const kitchenFirstName = 'Marisol Quintero';
const screens = [
  { width: 320, textSize: '100%' },
  { width: 360, textSize: '100%' },
  { width: 390, textSize: '100%' },
  { width: 320, textSize: '130%' },
  { width: 360, textSize: '130%' },
  { width: 390, textSize: '130%' },
] as const;

async function expectNothingOffTheSide(page: Page, scope: Locator) {
  await expect
    .poll(() =>
      scope.evaluate((root) =>
        [root, ...root.querySelectorAll('*')]
          .filter((element) => !element.closest('select, .sr-only, input[aria-hidden]'))
          .filter((element) => {
            const box = element.getBoundingClientRect();
            return box.width > 1 && (box.left < -0.5 || box.right > window.innerWidth + 0.5);
          })
          .map((element) => `${element.tagName} ${element.textContent.slice(0, 40)}`),
      ),
    )
    .toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
}

test.describe.serial('The phone Staff page with five Departments and long names', () => {
  let context: BrowserContext;
  let page: Page;
  let owner: Owner;
  let venueId: string;

  function list() {
    return page.getByRole('list', { name: 'Staff' });
  }

  function filter() {
    return page.getByRole('combobox', { name: 'Department' });
  }

  function screenNamed(name: string | RegExp) {
    return page.getByRole('dialog', { name });
  }

  function roles() {
    return screenNamed('Roles');
  }

  function line(person: string, heading: string) {
    return screenNamed(person).getByRole('button', { name: new RegExp(`^${heading}`) });
  }

  async function setScreen({ width, textSize }: (typeof screens)[number]) {
    await resizeWindow(page, { width, height: phone.height });
    await page.evaluate((size) => (document.documentElement.style.fontSize = size), textSize);
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    venueId = (await createVenue(owner, { name: venueName, timeZone: 'Europe/London' })).id;
    const [first, second, ...others] = departments;
    await addDepartment(owner, venueId, { name: second, currentDepartmentName: first });
    for (const name of others) {
      await addDepartment(owner, venueId, { name });
    }
    const waiter = await addRoleToDepartment(owner, { venueId, departmentName: departments[0], name: 'Waiter' });
    const chef = await addRoleToDepartment(owner, { venueId, departmentName: departments[1], name: 'Chef' });
    const sommelier = await addRoleToDepartment(owner, { venueId, departmentName: departments[2], name: longRole });
    const porter = await addRoleToDepartment(owner, { venueId, departmentName: departments[3], name: 'Porter' });
    const staffMember = await addStaffMember(owner, venueId, {
      name: longName,
      roleId: waiter.id,
      email: 'alexandrina.featherstonehaugh.cholmondeley@example.com',
      phone: '07700 900123',
    });
    const all = [waiter.id, chef.id, sommelier.id, porter.id];
    await setStaffMemberRoles(owner, {
      venueId,
      staffMemberId: staffMember.id,
      roles: { roleIds: all, usualRoleId: waiter.id },
    });
    await addUnavailableEveryWeek(owner, {
      venueId,
      staffMemberId: staffMember.id,
      entry: { days: 'monday', time: 'all_day' },
    });
    const usualInSecond = await addStaffMember(owner, venueId, { name: kitchenFirstName, roleId: chef.id });
    await setStaffMemberRoles(owner, {
      venueId,
      staffMemberId: usualInSecond.id,
      roles: { roleIds: [chef.id, waiter.id], usualRoleId: chef.id },
    });
    await addUnavailableDate(owner, {
      venueId,
      staffMemberId: staffMember.id,
      dates: { firstDate: '2099-01-05' },
    });
    context = await browser.newContext({ viewport: phone, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
    page = await openPageIn(context);
    await logIn(page, owner, venueName);
    await page.getByRole('tab', { name: 'Staff' }).click();
    await expect(page).toHaveURL(/\/staff$/);
  });

  test.afterAll(async () => {
    await context.close();
    await owner.api.dispose();
  });

  test('names the Department beside each Role only while all Departments show', async ({ browserName }, testInfo) => {
    const row = list().getByRole('button', { name: new RegExp(longName) });
    await expect(row).toContainText(`${departments[0]}: Waiter (usual), ${departments[1]}: Chef`);
    await expect(row).toContainText('No target or maximum hours');
    await expect(row).toContainText(/Unavailable .*5 Jan.*, Mondays/);
    await expect(page.getByRole('heading', { name: 'Staff', exact: true })).toHaveCount(0);
    expect((await filter().boundingBox())?.height).toBe(48);
    await screenshotStep(page, { browserName, testInfo, name: 'list-all' });
    await filter().selectOption({ label: departments[1] });
    await expect(row).toContainText('Chef');
    await expect(row).not.toContainText('Waiter');
    await expect(row).not.toContainText(`${departments[1]}:`);
    await screenshotStep(page, { browserName, testInfo, name: 'list-one-department' });
    await filter().selectOption({ label: 'All Departments' });
  });

  test('marks the usual Role and puts its Department first, on a phone and a computer', async ({
    browserName,
  }, testInfo) => {
    const row = list().getByRole('button', { name: new RegExp(kitchenFirstName) });
    await expect(row).toContainText(`${departments[1]}: Chef (usual), ${departments[0]}: Waiter`);
    await expect(row).toHaveAccessibleName(/Chef \(usual\) ?,/);
    await expect(row.getByText('Chef')).toHaveCSS('font-weight', '600');
    await expect(row.getByText('Waiter')).toHaveCSS('font-weight', '400');
    await screenshotCloseUp(row, { name: 'usual-role-row', browserName, testInfo });
    await filter().selectOption({ label: departments[0] });
    await expect(row).toContainText('Waiter');
    await expect(row).not.toContainText('(usual)');
    await expect(row.getByText('Waiter')).toHaveCSS('font-weight', '400');
    await filter().selectOption({ label: departments[1] });
    await expect(row).toContainText('Chef (usual)');
    await expect(row.getByText('Chef')).toHaveCSS('font-weight', '600');
    await filter().selectOption({ label: 'All Departments' });
    await resizeWindow(page, { width: 1280, height: phone.height });
    await expect(page.getByRole('row', { name: new RegExp(kitchenFirstName) })).toContainText(
      new RegExp(`${departments[1]}:.*Chef.*${departments[0]}:.*Waiter`),
    );
    await resizeWindow(page, phone);
  });

  test('leaves the Departments off a person’s Roles line, with the usual Role first', async ({
    browserName,
  }, testInfo) => {
    await list()
      .getByRole('button', { name: new RegExp(longName) })
      .click();
    await expect(line(longName, 'Roles')).toContainText('Waiter (usual), ');
    await expect(line(longName, 'Roles')).toHaveText(/^Roles(?!.*\(usual\).*\(usual\))/);
    for (const role of ['Chef', longRole, 'Porter']) {
      await expect(line(longName, 'Roles')).toContainText(role);
    }
    for (const department of departments) {
      await expect(line(longName, 'Roles')).not.toContainText(`${department}:`);
    }
    await screenshotCloseUp(screenNamed(longName), { name: 'person-roles', browserName, testInfo });
    await goBackFrom(screenNamed(longName));
    await expect(screenNamed(longName)).toBeHidden();
  });

  test('words a person’s Hours and Unavailable lines as their row in the list does', async () => {
    await list()
      .getByRole('button', { name: new RegExp(longName) })
      .click();
    await expect(line(longName, 'Hours')).toContainText('No target or maximum hours');
    await expect(line(longName, 'Unavailable')).toContainText(/5 Jan.*, Mondays/);
    await goBackFrom(screenNamed(longName));
    await expect(screenNamed(longName)).toBeHidden();
  });

  for (const screen of screens) {
    test(`fits the filter and long names at ${screen.width} px and ${screen.textSize} text`, async ({
      browserName,
    }, testInfo) => {
      const size = `${screen.width}-${screen.textSize.replace('%', '')}`;
      await setScreen(screen);
      await expect(filter().getByRole('option')).toHaveCount(departments.length + 1);
      await filter().focus();
      await filter().selectOption({ label: departments[3] });
      await expect(filter()).toBeFocused();
      await expect(list().getByRole('button', { name: new RegExp(longName) })).toBeVisible();
      await expectNothingOffTheSide(page, page.getByRole('main'));
      await screenshotStep(page, { browserName, testInfo, name: `list-${size}` });
      await filter().selectOption({ label: departments[4] });
      await expect(page.getByText(`No Staff Members work in ${departments[4]} yet.`)).toBeVisible();
      await filter().selectOption({ label: 'All Departments' });
      await list()
        .getByRole('button', { name: new RegExp(longName) })
        .click();
      const person = screenNamed(longName);
      await expect(person).toBeVisible();
      await expectNothingOffTheSide(page, person);
      await screenshotCloseUp(person, { name: `person-${size}`, browserName, testInfo });
      await line(longName, 'Roles').click();
      for (const department of departments) {
        await expect(roles().getByRole('group', { name: department, exact: true })).toBeVisible();
      }
      await expect(
        roles().getByRole('group', { name: departments[2], exact: true }).getByRole('checkbox', { name: longRole }),
      ).toBeChecked();
      await expect(roles().getByRole('group', { name: departments[4], exact: true })).toContainText('No Roles yet.');
      await expect(roles().getByRole('heading', { name: 'Roles', exact: true })).toBeFocused();
      await expectNothingOffTheSide(page, roles());
      await screenshotCloseUp(roles(), { name: `roles-${size}`, browserName, testInfo });
      await goBackFrom(roles());
      await expect(line(longName, 'Roles')).toBeFocused();
      for (const heading of ['Details', 'Hours', 'Note', 'Unavailable']) {
        await line(longName, heading).click();
        await expectNothingOffTheSide(page, screenNamed(heading));
        await goBackFrom(screenNamed(heading));
        await expect(line(longName, heading)).toBeFocused();
      }
      const staffLinkButton = person.getByRole('button', { name: `Staff Link for ${longName}` });
      await staffLinkButton.click();
      const staffLink = screenNamed('Staff Link');
      await expect(staffLink.getByRole('button', { name: 'Copy link' })).toBeVisible();
      await expect(staffLink).toContainText(`send it only to ${longFirstName}.`);
      await expectNothingOffTheSide(page, staffLink);
      await screenshotCloseUp(staffLink, { name: `staff-link-${size}`, browserName, testInfo });
      await staffLink.getByRole('button', { name: 'Make a new link' }).click();
      const newLinkQuestion = page.getByRole('alertdialog', { name: `Make a new link for ${longFirstName}?` });
      await expect(newLinkQuestion).toBeVisible();
      await expectNothingOffTheSide(page, newLinkQuestion);
      await screenshotCloseUp(newLinkQuestion, { name: `new-link-question-${size}`, browserName, testInfo });
      await newLinkQuestion.getByRole('button', { name: 'Cancel' }).click();
      await expect(newLinkQuestion).toBeHidden();
      await goBackFrom(staffLink);
      await expect(staffLinkButton).toBeFocused();
      await goBackFrom(person);
      await expect(list().getByRole('button', { name: new RegExp(longName) })).toBeFocused();
      await page.getByRole('button', { name: 'Add a staff member' }).click();
      const add = screenNamed('Add a staff member');
      await add.getByRole('checkbox', { name: longRole }).check();
      await expect(add.getByRole('group', { name: departments[4], exact: true })).toContainText('No Roles yet.');
      await expectNothingOffTheSide(page, add);
      await screenshotCloseUp(add, { name: `add-${size}`, browserName, testInfo });
      await goBackFrom(add);
      await page.getByRole('alertdialog').getByRole('button', { name: 'Discard changes' }).click();
      await expect(page.getByRole('dialog')).toHaveCount(0);
      await setScreen({ width: 390, textSize: '100%' });
    });
  }

  test('keeps a ticked Role on the form when its Department was added somewhere else', async ({
    browserName,
  }, testInfo) => {
    const departmentsBefore = (await (await owner.api.get(`/api/venues/${venueId}/departments`)).json()) as unknown;
    await addDepartment(owner, venueId, { name: 'Rooftop' });
    const runner = await addRoleToDepartment(owner, { venueId, departmentName: 'Rooftop', name: 'Runner' });
    const { id, roles: held, usualRole } = await staffMemberNamed(owner, { venueId, name: longName });
    await setStaffMemberRoles(owner, {
      venueId,
      staffMemberId: id,
      roles: { roleIds: [...held.map((role) => role.id), runner.id], usualRoleId: usualRole.id },
    });
    await page.route('**/departments', (route) => route.fulfill({ json: departmentsBefore }));
    await page.reload();
    await list()
      .getByRole('button', { name: new RegExp(longName) })
      .click();
    await line(longName, 'Roles').click();
    const other = roles().getByRole('group', { name: 'Other Roles' });
    await expect(other.getByRole('checkbox', { name: 'Runner' })).toBeChecked();
    await screenshotCloseUp(roles(), { name: 'roles-other', browserName, testInfo });
    await other.getByRole('checkbox', { name: 'Runner' }).uncheck();
    await roles().getByRole('button', { name: 'Save' }).click();
    await expect(roles()).toBeHidden();
    const saved = await staffMemberNamed(owner, { venueId, name: longName });
    expect(saved.roles.map((role) => role.name)).not.toContain('Runner');
    await page.unroute('**/departments');
  });
});

test.describe.serial('when the Owner adds someone on a phone', () => {
  let opened: OpenedStaffPage;

  test.beforeAll(async ({ browser, baseURL }) => {
    opened = await openStaffPageWithChefAndPorter({ browser, baseURL });
  });

  test.afterAll(async () => {
    await opened.close();
  });

  test('Add a staff member opens the form', async () => {
    await opened.page.getByRole('button', { name: 'Add a staff member' }).click();
    await expect(opened.page.getByRole('dialog', { name: 'Add a staff member' })).toBeVisible();
  });

  test('a name and a Role are enough to add them to the list', async () => {
    const add = opened.page.getByRole('dialog', { name: 'Add a staff member' });
    await add.getByLabel('Name').fill(addedName);
    await add.getByRole('checkbox', { name: 'Chef', exact: true }).check();
    await add.getByRole('button', { name: 'Add', exact: true }).click();
    await expect(add).toBeHidden();
    await expect(
      opened.page.getByRole('list', { name: 'Staff' }).getByRole('button', { name: new RegExp(addedName) }),
    ).toBeVisible();
  });

  test("their Role isn't marked as usual", async () => {
    const row = opened.page.getByRole('list', { name: 'Staff' }).getByRole('button', { name: new RegExp(addedName) });
    await expect(row).toBeVisible();
    await expect(row).not.toContainText('(usual)');
  });
});

test.describe.serial("when the Owner changes someone's Roles on a phone", () => {
  let opened: OpenedStaffPage;

  test.beforeAll(async ({ browser, baseURL }) => {
    opened = await openStaffPageWithChefAndPorter({ browser, baseURL });
  });

  test.afterAll(async () => {
    await opened.close();
  });

  test('tapping their name opens their screen', async () => {
    await opened.page
      .getByRole('list', { name: 'Staff' })
      .getByRole('button', { name: new RegExp(kitchenFirstName) })
      .click();
    await expect(opened.page.getByRole('dialog', { name: kitchenFirstName })).toBeVisible();
  });

  test('the Roles line opens the Roles form', async () => {
    await opened.page
      .getByRole('dialog', { name: kitchenFirstName })
      .getByRole('button', { name: /^Roles/ })
      .click();
    await expect(opened.page.getByRole('dialog', { name: 'Roles' })).toBeVisible();
  });

  test('saving another Role shows it on the line', async () => {
    const roles = opened.page.getByRole('dialog', { name: 'Roles' });
    await roles.getByRole('checkbox', { name: 'Porter' }).check();
    await roles.getByRole('button', { name: 'Save' }).click();
    await expect(roles).toBeHidden();
    await expect(
      opened.page.getByRole('dialog', { name: kitchenFirstName }).getByRole('button', { name: /^Roles/ }),
    ).toContainText('Porter');
  });

  test('focus is then on the Roles line', async () => {
    await expect(
      opened.page.getByRole('dialog', { name: kitchenFirstName }).getByRole('button', { name: /^Roles/ }),
    ).toBeFocused();
  });
});

test.describe.serial('when the Owner adds a day off on a phone', () => {
  let opened: OpenedStaffPage;

  test.beforeAll(async ({ browser, baseURL }) => {
    opened = await openStaffPageWithChefAndPorter({ browser, baseURL });
    await opened.page
      .getByRole('list', { name: 'Staff' })
      .getByRole('button', { name: new RegExp(kitchenFirstName) })
      .click();
  });

  test.afterAll(async () => {
    await opened.close();
  });

  test('the Unavailable line opens Unavailable', async () => {
    await opened.page
      .getByRole('dialog', { name: kitchenFirstName })
      .getByRole('button', { name: /^Unavailable/ })
      .click();
    await expect(opened.page.getByRole('dialog', { name: 'Unavailable' })).toBeVisible();
  });

  test('On dates opens their dates', async () => {
    await opened.page
      .getByRole('dialog', { name: 'Unavailable' })
      .getByRole('button', { name: /^On dates/ })
      .click();
    await expect(opened.page.getByRole('dialog', { name: 'On dates' })).toBeVisible();
  });

  test('Add dates opens the form', async () => {
    await opened.page.getByRole('dialog', { name: 'On dates' }).getByRole('button', { name: 'Add dates' }).click();
    await expect(opened.page.getByRole('dialog', { name: 'Add dates' })).toBeVisible();
  });

  test('saving a day closes the form', async () => {
    const datesForm = opened.page.getByRole('dialog', { name: 'Add dates' });
    await pickDate(datesForm.getByLabel('First date'), opened.dayOff);
    await datesForm.getByRole('button', { name: 'Save' }).click();
    await expect(datesForm).toBeHidden();
  });

  test('focus is then on Add dates', async () => {
    await expect(
      opened.page.getByRole('dialog', { name: 'On dates' }).getByRole('button', { name: 'Add dates' }),
    ).toBeFocused();
  });

  test('Back leaves On dates', async () => {
    const onDates = opened.page.getByRole('dialog', { name: 'On dates' });
    await goBackFrom(onDates);
    await expect(onDates).toBeHidden();
  });

  test('Back again leaves Unavailable', async ({ browserName }, testInfo) => {
    const unavailable = opened.page.getByRole('dialog', { name: 'Unavailable' });
    await goBackFrom(unavailable);
    await expect(unavailable).toBeHidden();
    await screenshotStep(opened.page, { browserName, testInfo, viewportOnly: true });
  });
});

test.describe.serial('when the Owner archives someone from More on a phone', () => {
  let opened: OpenedStaffPage;

  test.beforeAll(async ({ browser, baseURL }) => {
    opened = await openStaffPageWithChefAndPorter({ browser, baseURL });
    await addStaffMember(opened.owner, opened.venueId, { name: addedName, roleId: opened.chefRoleId });
    await opened.page.reload();
    await opened.page
      .getByRole('list', { name: 'Staff' })
      .getByRole('button', { name: new RegExp(addedName) })
      .click();
  });

  test.afterAll(async () => {
    await opened.close();
  });

  test('More offers to archive them', async () => {
    await opened.page.getByRole('dialog', { name: addedName }).getByRole('button', { name: 'More' }).click();
    await expect(
      opened.page.getByRole('dialog', { name: 'More' }).getByRole('button', { name: `Archive ${addedName}` }),
    ).toBeVisible();
  });

  test('Archive asks first', async () => {
    await opened.page.getByRole('button', { name: `Archive ${addedName}` }).click();
    await expect(opened.page.getByRole('alertdialog', { name: `Archive ${addedName}?` })).toBeVisible();
  });

  test('confirming takes you back to the list without them', async () => {
    await opened.page.getByRole('alertdialog').getByRole('button', { name: 'Archive' }).click();
    await expect(opened.page.getByRole('dialog')).toBeHidden();
    await expect(
      opened.page.getByRole('list', { name: 'Staff' }).getByRole('button', { name: new RegExp(addedName) }),
    ).toHaveCount(0);
  });

  test('focus is then on the list', async () => {
    await expect(opened.page.getByRole('list', { name: 'Staff' })).toBeFocused();
  });
});

type OpenedStaffPage = Awaited<ReturnType<typeof openStaffPageWithChefAndPorter>>;

type OpenStaffPageWithChefAndPorterArguments = { browser: Browser; baseURL: string | undefined };

async function openStaffPageWithChefAndPorter({ browser, baseURL }: OpenStaffPageWithChefAndPorterArguments) {
  const owner = await signUpOwner(baseURL);
  const venueId = (await createVenue(owner, { name: venueName, timeZone: 'Europe/London' })).id;
  await addDepartment(owner, venueId, { name: departments[1], currentDepartmentName: departments[0] });
  await addDepartment(owner, venueId, { name: departments[3] });
  const chef = await addRoleToDepartment(owner, { venueId, departmentName: departments[1], name: 'Chef' });
  await addRoleToDepartment(owner, { venueId, departmentName: departments[3], name: 'Porter' });
  await addStaffMember(owner, venueId, { name: kitchenFirstName, roleId: chef.id });
  const context = await browser.newContext({
    viewport: phone,
    hasTouch: true,
    isMobile: true,
    reducedMotion: 'reduce',
  });
  const page = await openPageIn(context);
  await logIn(page, owner, venueName);
  const dayOff = addDays(await thisWeekShownTo(page, venueId), 9);
  await page.getByRole('tab', { name: 'Staff' }).click();
  await expect(page).toHaveURL(/\/staff$/);
  async function close() {
    await context.close();
    await owner.api.dispose();
  }
  return { page, owner, venueId, chefRoleId: chef.id, dayOff, close };
}

async function goBackFrom(dialog: Locator) {
  await expect(dialog).toHaveAttribute('style', /pointer-events: auto/);
  await dialog
    .page()
    .evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  await dialog.page().goBack();
}
