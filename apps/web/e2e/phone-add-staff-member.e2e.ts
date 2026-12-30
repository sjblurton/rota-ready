import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { openPageIn, screenshotCloseUp, screenshotStep } from './journey-page';
import { startGif } from './record-gif';
import { addDepartment, addRole, addRoleToDepartment, addStaffMember, createVenue, logIn, signUpOwner } from './seed';
import { resizeWindow } from './resize-window';

const venueName = 'The Bell';
const phone = { width: 390, height: 844 };
const freeStaffMemberLimit = 15;
const longerThanTheLayoutTakesToSwitch = 1000;

test.describe.serial('Adding a Staff Member on a phone', () => {
  let context: BrowserContext;
  let page: Page;
  let venueId: string;
  let chefId: string;
  let owner: Awaited<ReturnType<typeof signUpOwner>>;

  function addButton() {
    return page.getByRole('button', { name: 'Add a staff member' });
  }

  function addScreen() {
    return page.getByRole('dialog', { name: 'Add a staff member' });
  }

  function list() {
    return page.getByRole('list', { name: 'Staff' });
  }

  function leaveQuestion() {
    return page.getByRole('alertdialog', { name: 'Leave without saving?' });
  }

  function tick(role: string) {
    return addScreen().getByRole('checkbox', { name: role, exact: true });
  }

  function addRoleScreen() {
    return page.getByRole('dialog', { name: 'Add a Role' });
  }

  async function letTwoFramesPass() {
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  }

  async function fillInAndAdd(name: string, role: string) {
    await addButton().click();
    await addScreen().getByLabel('Name').fill(name);
    await tick(role).check();
    await addScreen().getByRole('button', { name: 'Add', exact: true }).click();
    await expect(addScreen()).toBeHidden();
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    venueId = (await createVenue(owner, { name: venueName, timeZone: 'Europe/London' })).id;
    chefId = (await addRole(owner, { venueId, name: 'Chef' })).id;
    context = await browser.newContext({ viewport: phone, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
    page = await openPageIn(context);
    await page.clock.install();
    await logIn(page, owner, venueName);
    await page.getByRole('tab', { name: 'Staff' }).click();
    await expect(page).toHaveURL(/\/staff$/);
  });

  test.afterAll(async () => {
    await context.close();
    await owner.api.dispose();
  });

  test('offers to add the first person from a button at the bottom, with no form in the page', async ({
    browserName,
  }, testInfo) => {
    await expect(page.getByText('No Staff Members yet. Add the first one below.')).toBeVisible();
    await expect(addButton()).toBeInViewport({ ratio: 1 });
    await expect(page.getByLabel('Name')).toHaveCount(0);
    await screenshotStep(page, { browserName, testInfo });
  });

  test('fills the screen with the form, with Add at the bottom and no Cancel', async ({ browserName }, testInfo) => {
    await addButton().click();
    await expect.poll(() => addScreen().boundingBox()).toEqual({ x: 0, y: 0, ...phone });
    await expect(addScreen().getByRole('button', { name: 'Cancel' })).toHaveCount(0);
    const submit = await addScreen().getByRole('button', { name: 'Add', exact: true }).boundingBox();
    expect((submit?.y ?? 0) + (submit?.height ?? 0)).toBeGreaterThan(phone.height - 20);
    await screenshotCloseUp(addScreen(), { name: 'add-screen', browserName, testInfo });
  });

  test('closes on Back with nothing typed, and returns focus to the button', async () => {
    await page.goBack();
    await expect(addScreen()).toBeHidden();
    await expect(leaveQuestion()).toHaveCount(0);
    await expect(addButton()).toBeFocused();
  });

  test('asks before losing what was typed, and returns focus to the button once discarded', async () => {
    await addButton().click();
    await addScreen().getByLabel('Name').fill('Ana Ash');
    await page.goBack();
    await leaveQuestion().getByRole('button', { name: 'Cancel' }).click();
    await expect(addScreen().getByLabel('Name')).toHaveValue('Ana Ash');
    await addScreen().getByRole('button', { name: 'Back' }).click();
    await leaveQuestion().getByRole('button', { name: 'Discard changes' }).click();
    await expect(addScreen()).toBeHidden();
    await expect(addButton()).toBeFocused();
  });

  test('will not save with no Role ticked', async ({ browserName }, testInfo) => {
    await addButton().click();
    await addScreen().getByLabel('Name').fill('Nia None');
    await addScreen().getByRole('button', { name: 'Add', exact: true }).click();
    await expect(addScreen().getByText('Tick at least one Role.')).toBeVisible();
    await expect(tick('Chef')).toBeFocused();
    await screenshotStep(page, { browserName, testInfo, viewportOnly: true });
    await addScreen().getByRole('button', { name: 'Back' }).click();
    await leaveQuestion().getByRole('button', { name: 'Discard changes' }).click();
    await expect(addScreen()).toBeHidden();
  });

  test('adds a new Role from the form and ticks it, keeping what was typed', async ({ browserName }, testInfo) => {
    await addButton().click();
    await addScreen().getByLabel('Name').fill('Rae Role');
    await tick('Chef').check();
    await addScreen().getByRole('button', { name: 'Add a Role' }).click();
    await expect(addRoleScreen().getByLabel('New Role')).toBeFocused();
    await addRoleScreen().getByRole('button', { name: 'Back' }).click();
    await expect(addRoleScreen()).toBeHidden();
    await expect(addScreen().getByLabel('Name')).toHaveValue('Rae Role');
    await expect(tick('Chef')).toBeChecked();
    await addScreen().getByRole('button', { name: 'Add a Role' }).click();
    await addRoleScreen().getByLabel('New Role').fill('Porter');
    await addRoleScreen().getByRole('button', { name: 'Add Role' }).click();
    await expect(addRoleScreen()).toBeHidden();
    await expect(tick('Porter')).toBeChecked();
    await expect(addScreen().getByLabel('Name')).toHaveValue('Rae Role');
    await screenshotStep(page, { browserName, testInfo, viewportOnly: true });
    await addScreen().getByRole('button', { name: 'Back' }).click();
    await leaveQuestion().getByRole('button', { name: 'Discard changes' }).click();
    await expect(list().getByRole('button', { name: /Rae Role/ })).toHaveCount(0);
  });

  test('keeps Add a Role open while it saves, then ticks the new Role beside the others', async () => {
    const rolesRequest = '**/roles';
    const held = Promise.withResolvers<undefined>();
    await page.route(rolesRequest, async (route) => {
      if (route.request().method() === 'POST') {
        await held.promise;
      }
      await route.continue();
    });
    await addButton().click();
    await addScreen().getByLabel('Name').fill('Lou Late');
    await addScreen().getByRole('button', { name: 'Add a Role' }).click();
    await addRoleScreen().getByLabel('New Role').fill('Runner');
    await addRoleScreen().getByRole('button', { name: 'Add Role' }).click();
    await expect(addRoleScreen().getByRole('button', { name: 'Back' })).toBeDisabled();
    await page.keyboard.press('Escape');
    await expect(addRoleScreen()).toHaveAttribute('data-state', 'open');
    held.resolve(undefined);
    await expect(addRoleScreen()).toBeHidden();
    await expect(tick('Runner')).toBeChecked();
    await tick('Chef').check();
    await expect(tick('Chef')).toBeChecked();
    await page.unroute(rolesRequest);
    await addScreen().getByRole('button', { name: 'Back' }).click();
    await leaveQuestion().getByRole('button', { name: 'Discard changes' }).click();
    await expect(addScreen()).toBeHidden();
  });

  test('stays open while it is saving, and lets them leave once the save fails', async () => {
    const staffMembersRequest = '**/staff-members';
    const held = Promise.withResolvers<undefined>();
    await page.route(staffMembersRequest, async (route) => {
      if (route.request().method() !== 'POST') {
        await route.continue();
        return;
      }
      await held.promise;
      await route.fulfill({ status: 500, json: { code: 'internal_error' } });
    });
    await addButton().click();
    await addScreen().getByLabel('Name').fill('Sid Slow');
    await tick('Chef').check();
    const submit = addScreen().getByRole('button', { name: 'Add', exact: true });
    await submit.click();
    await expect(submit).toBeDisabled();
    await expect(addScreen().getByRole('button', { name: 'Back' })).toBeDisabled();
    await page.keyboard.press('Escape');
    await letTwoFramesPass();
    await expect(leaveQuestion()).toHaveCount(0);
    await page.goBack();
    await letTwoFramesPass();
    await expect(leaveQuestion()).toHaveCount(0);
    await expect(addScreen()).toBeVisible();
    held.resolve(undefined);
    await expect(submit).toBeEnabled();
    await addScreen().getByRole('button', { name: 'Back' }).click();
    await leaveQuestion().getByRole('button', { name: 'Discard changes' }).click();
    await expect(addScreen()).toBeHidden();
    await page.unroute(staffMembersRequest);
  });

  test('keeps what was typed in the form in the page when the window narrows', async ({ browserName }, testInfo) => {
    const computer = { width: 1280, height: 800 };
    const inPage = page.getByRole('button', { name: 'Add staff member' });
    await resizeWindow(page, computer);
    await expect(inPage).toBeVisible();
    await page.getByLabel('Name').fill('Tia Typed');
    await resizeWindow(page, phone);
    await page.clock.runFor(longerThanTheLayoutTakesToSwitch);
    await expect(page.getByLabel('Name')).toHaveValue('Tia Typed');
    await screenshotStep(page, { browserName, testInfo });
    await page.getByLabel('Name').clear();
    await expect(addButton()).toBeVisible();
    await expect(inPage).toHaveCount(0);
  });

  test('switches an untouched page both ways, and keeps a full-screen form until it closes', async () => {
    const inPage = page.getByRole('button', { name: 'Add staff member' });
    await resizeWindow(page, { width: 1280, height: 800 });
    await expect(inPage).toBeVisible();
    await resizeWindow(page, phone);
    await expect(addButton()).toBeVisible();
    await addButton().click();
    await addScreen().getByLabel('Name').fill('Una Upright');
    await resizeWindow(page, { width: 1280, height: 800 });
    await page.clock.runFor(longerThanTheLayoutTakesToSwitch);
    await expect(addScreen().getByLabel('Name')).toHaveValue('Una Upright');
    await addScreen().getByRole('button', { name: 'Back' }).click();
    await leaveQuestion().getByRole('button', { name: 'Discard changes' }).click();
    await expect(inPage).toBeVisible();
    await resizeWindow(page, phone);
    await expect(addButton()).toBeVisible();
  });

  test('saves several Roles under their Departments, with the usual Role chosen from those ticked', async ({
    browserName,
  }, testInfo) => {
    const bar = await addDepartment(owner, venueId, { name: 'Bar', currentDepartmentName: 'Kitchen' });
    await addRoleToDepartment(owner, { venueId, departmentName: 'Bar', name: 'Bartender' });
    await addStaffMember(owner, venueId, { name: 'Ana Ash', roleId: chefId });
    await page.reload();
    await page.getByRole('combobox', { name: 'Department' }).selectOption(bar.id);
    await addButton().click();
    await addScreen().getByLabel('Name').fill('Bo Birch');
    await addScreen()
      .getByRole('group', { name: 'Bar', exact: true })
      .getByRole('checkbox', { name: 'Bartender' })
      .check();
    const usualRole = addScreen().getByLabel('Usual Role');
    await expect(usualRole).toHaveCount(0);
    await addScreen()
      .getByRole('group', { name: 'Kitchen', exact: true })
      .getByRole('checkbox', { name: 'Chef' })
      .check();
    await expect(usualRole.locator('option:checked')).toHaveText('Bartender');
    await usualRole.selectOption({ label: 'Chef' });
    await expect(tick('Chef')).toBeChecked();
    await expect(tick('Bartender')).toBeChecked();
    await usualRole.scrollIntoViewIfNeeded();
    await screenshotStep(page, { browserName, testInfo, viewportOnly: true });
    await screenshotCloseUp(addScreen(), { name: 'two-roles', browserName, testInfo });
    await addScreen().getByRole('button', { name: 'Add', exact: true }).click();
    await expect(addScreen()).toBeHidden();
    await expect(page.getByRole('combobox', { name: 'Department' })).toHaveValue('');
    await list()
      .getByRole('button', { name: /Bo Birch/ })
      .click();
    const person = page.getByRole('dialog', { name: 'Bo Birch' });
    await person.getByRole('button', { name: /^Roles/ }).click();
    const roles = page.getByRole('dialog', { name: 'Roles' });
    await expect(roles.getByRole('checkbox', { name: 'Bartender' })).toBeChecked();
    await expect(roles.getByRole('checkbox', { name: 'Chef' })).toBeChecked();
    await expect(roles.getByLabel('Usual Role').locator('option:checked')).toHaveText('Chef');
    await page.goBack();
    await expect(roles).toBeHidden();
    await page.goBack();
    await expect(person).toBeHidden();
  });

  test('keeps the last person clear of the button', async ({ browserName }, testInfo) => {
    for (let number = 3; number < freeStaffMemberLimit; number++) {
      await addStaffMember(owner, venueId, {
        name: `Staff Member ${String(number).padStart(2, '0')}`,
        roleId: chefId,
        email: `staff-${number}@example.com`,
      });
    }
    await page.reload();
    await expect(list().getByRole('button')).toHaveCount(freeStaffMemberLimit - 1);
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    const last = await list().getByRole('button').last().boundingBox();
    const content = await page.getByRole('main').boundingBox();
    const button = await addButton().boundingBox();
    expect((last?.y ?? 0) + (last?.height ?? 0)).toBeLessThan(button?.y ?? 0);
    expect((content?.y ?? 0) + (content?.height ?? 0)).toBeLessThan(button?.y ?? 0);
    await screenshotStep(page, { browserName, testInfo });
  });

  test('takes the button away once the Plan is full, and moves focus to the list', async ({
    browserName,
  }, testInfo) => {
    await fillInAndAdd('Zed Young', 'Chef');
    await expect(addButton()).toHaveCount(0);
    await expect(list()).toBeFocused();
    await expect(
      page.getByRole('heading', { name: `This Venue's Plan allows up to ${freeStaffMemberLimit} Staff Members` }),
    ).toBeVisible();
    await screenshotStep(page, { browserName, testInfo });
  });
});

test.describe.serial('when the Owner adds a Staff Member before ticking a Role', () => {
  let context: BrowserContext;
  let page: Page;
  let owner: Awaited<ReturnType<typeof signUpOwner>>;
  let gif: Awaited<ReturnType<typeof startGif>>;

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const { id: venueId } = await createVenue(owner, { name: venueName, timeZone: 'Europe/London' });
    await addRole(owner, { venueId, name: 'Chef' });
    context = await browser.newContext({ viewport: phone, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
    page = await openPageIn(context);
    await page.clock.install();
    await logIn(page, owner, venueName);
    await page.getByRole('tab', { name: 'Staff' }).click();
    await page.getByRole('button', { name: 'Add a staff member' }).click();
    await expect(page.getByRole('dialog', { name: 'Add a staff member' })).toBeVisible();
    gif = await startGif(page.locator('body'), { name: 'add-staff-member' });
  });

  test.afterAll(async () => {
    await gif.stop();
    await context.close();
    await owner.api.dispose();
  });

  test('the name can be typed', async () => {
    await gif.type(page.getByLabel('Name'), 'Ana Ash');
    await expect(page.getByLabel('Name')).toHaveValue('Ana Ash');
  });

  test('Add asks for a Role', async () => {
    await gif.press(page.getByRole('dialog').getByRole('button', { name: 'Add', exact: true }));
    await expect(page.getByText('Tick at least one Role.')).toBeVisible();
  });

  test('a Role can be ticked', async () => {
    await gif.press(page.getByRole('checkbox', { name: 'Chef', exact: true }));
    await expect(page.getByRole('checkbox', { name: 'Chef', exact: true })).toBeChecked();
  });

  test('Add saves and goes back to the list', async ({ browserName }, testInfo) => {
    await gif.press(page.getByRole('dialog').getByRole('button', { name: 'Add', exact: true }));
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(page.getByRole('list', { name: 'Staff' }).getByRole('button', { name: /Ana Ash/ })).toBeVisible();
    await screenshotStep(page, { browserName, testInfo });
  });

  test('focus returns to the button', async () => {
    await expect(page.getByRole('button', { name: 'Add a staff member' })).toBeFocused();
  });
});
