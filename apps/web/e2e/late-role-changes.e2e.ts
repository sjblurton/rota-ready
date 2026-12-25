import { expect, test, type Page } from '@playwright/test';
import { openPageIn, screenshotStep } from './journey-page';
import { addRole, createVenue, logIn, signUpOwner, type Owner } from './seed';

const venueName = 'The Anchor';
const anyRoleChange = /\/roles\/[^/]+\/(merge|archive)$/;

async function holdRoleChange(page: Page) {
  const held = Promise.withResolvers<'succeed' | 'fail'>();
  await page.route(
    anyRoleChange,
    async (route) => {
      if ((await held.promise) === 'fail') {
        await route.fulfill({ status: 500, json: { code: 'internal_error' } });
        return;
      }
      await route.continue();
    },
    { times: 1 },
  );
  return held.resolve;
}

async function seedRoles(baseURL: string | undefined, names: string[]) {
  const owner = await signUpOwner(baseURL);
  const venueId = (await createVenue(owner, { name: venueName, timeZone: 'Europe/London' })).id;
  for (const name of names) {
    await addRole(owner, { venueId, name });
  }
  return owner;
}

const roleNames = ['Barista', 'Cook', 'Host', 'Server'];

test.describe.serial('A Role change that finishes late, on a phone', () => {
  let page: Page;
  let owner: Owner;

  function dialog(name: string) {
    return page.getByRole('dialog', { name, exact: true });
  }

  function question(name: string) {
    return page.getByRole('alertdialog', { name });
  }

  function roleRow(name: string) {
    return page
      .getByRole('dialog', { name: 'Roles', exact: true, includeHidden: true })
      .getByRole('button', { name: new RegExp(`^${name} `), includeHidden: true });
  }

  async function failAfterClosingTheQuestion(title: string, confirm: string) {
    const answer = await holdRoleChange(page);
    await question(title).getByRole('button', { name: confirm, exact: true }).click();
    await question(title).getByRole('button', { name: 'Close' }).click();
    answer('fail');
    await expect(page.locator('[data-sonner-toast]')).toContainText(`Not done: ${title}`);
  }

  async function typeOnServerThenTryAgain() {
    await dialog('Roles')
      .getByRole('button', { name: /^Server / })
      .click();
    await dialog('Server').getByLabel('Name', { exact: true }).fill('Head Server');
    await page.getByRole('button', { name: 'Try again', includeHidden: true }).dispatchEvent('click');
  }

  function nextFrame() {
    return page.evaluate(() => new Promise((resolve) => requestAnimationFrame(resolve)));
  }

  async function expectServerStillBeingTyped() {
    await nextFrame();
    await nextFrame();
    await expect(dialog('Server')).toHaveAttribute('data-state', 'open');
    await expect(dialog('Server').getByLabel('Name', { exact: true })).toHaveValue('Head Server');
    await dialog('Server').getByRole('button', { name: 'Back' }).click();
    await question('Leave without saving?').getByRole('button', { name: 'Discard changes' }).click();
    await expect(dialog('Server')).toBeHidden();
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await seedRoles(baseURL, roleNames);
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
      reducedMotion: 'reduce',
    });
    page = await openPageIn(context);
    await logIn(page, owner, venueName);
    await page.getByRole('tab', { name: 'Settings' }).click();
    await page
      .getByRole('list', { name: 'Settings' })
      .getByRole('button', { name: /^Roles/ })
      .click();
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo });
  });

  test.afterAll(async () => {
    await page.context().close();
    await owner.api.dispose();
  });

  test('leaves the open Role and its typing alone when a merge tried again succeeds', async () => {
    await roleRow('Barista').click();
    await dialog('Barista').getByRole('button', { name: 'Merge into another Role' }).click();
    await dialog('Merge Barista').getByLabel('Merge Barista into').selectOption('Cook');
    await dialog('Merge Barista').getByRole('button', { name: 'Merge', exact: true }).click();
    await failAfterClosingTheQuestion('Merge Barista into Cook?', 'Merge');
    await dialog('Merge Barista').getByRole('button', { name: 'Back' }).click();
    await dialog('Barista').getByRole('button', { name: 'Back' }).click();
    await typeOnServerThenTryAgain();
    await expect(roleRow('Barista')).toHaveCount(0);
    await expectServerStillBeingTyped();
  });

  test('leaves the open Role and its typing alone when an archive tried again succeeds', async () => {
    await roleRow('Host').click();
    await dialog('Host').getByRole('button', { name: 'Archive Host' }).click();
    await failAfterClosingTheQuestion('Archive Host?', 'Archive');
    await dialog('Host').getByRole('button', { name: 'Back' }).click();
    await typeOnServerThenTryAgain();
    await expect(roleRow('Host')).toHaveCount(0);
    await expectServerStillBeingTyped();
  });
});

test.describe.serial('A Role change that finishes late, on a computer', () => {
  let page: Page;
  let owner: Owner;

  function manageRoles() {
    return page.getByRole('dialog', { name: 'Manage Roles' });
  }

  async function renameServer() {
    await manageRoles().getByRole('button', { name: 'Rename Server' }).click();
    await manageRoles().getByLabel('New name for Server').fill('Head Server');
  }

  async function expectServerStillBeingTyped() {
    await expect(manageRoles().getByLabel('New name for Server')).toHaveValue('Head Server');
    await manageRoles().getByRole('button', { name: 'Cancel' }).click();
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await seedRoles(baseURL, roleNames);
    page = await openPageIn(await browser.newContext({ reducedMotion: 'reduce' }));
    await logIn(page, owner, venueName);
    await page.getByRole('tab', { name: 'Settings' }).click();
    await page.getByRole('button', { name: 'Manage Roles' }).click();
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo });
  });

  test.afterAll(async () => {
    await page.context().close();
    await owner.api.dispose();
  });

  test("keeps another Role's rename open when a merge succeeds", async () => {
    await manageRoles().getByRole('button', { name: 'Merge Barista into another Role' }).click();
    await manageRoles().getByLabel('Merge Barista into').selectOption({ label: 'Cook' });
    await manageRoles().getByRole('button', { name: 'Merge', exact: true }).click();
    const answer = await holdRoleChange(page);
    const question = page.getByRole('alertdialog');
    await question.getByRole('button', { name: 'Merge', exact: true }).click();
    await question.getByRole('button', { name: 'Close' }).click();
    await manageRoles().getByRole('button', { name: 'Cancel' }).click();
    await renameServer();
    answer('succeed');
    await expect(manageRoles().getByRole('button', { name: 'Rename Barista' })).toHaveCount(0);
    await expectServerStillBeingTyped();
  });

  test("keeps another Role's rename open when an archive succeeds", async () => {
    await manageRoles().getByRole('button', { name: 'Archive Host' }).click();
    const answer = await holdRoleChange(page);
    await manageRoles().getByRole('button', { name: 'Archive', exact: true }).click();
    await manageRoles().getByRole('button', { name: 'Cancel' }).click();
    await renameServer();
    answer('succeed');
    await expect(manageRoles().getByRole('button', { name: 'Rename Host' })).toHaveCount(0);
    await expectServerStillBeingTyped();
  });

  test('asks no question when the Role chosen to merge into has left the list', async () => {
    await manageRoles().getByRole('button', { name: 'Archive Cook' }).click();
    const answer = await holdRoleChange(page);
    await manageRoles().getByRole('button', { name: 'Archive', exact: true }).click();
    await manageRoles().getByRole('button', { name: 'Cancel' }).click();
    await manageRoles().getByRole('button', { name: 'Merge Server into another Role' }).click();
    const into = manageRoles().getByLabel('Merge Server into');
    await into.selectOption({ label: 'Cook' });
    answer('succeed');
    await expect(into.getByRole('option', { name: 'Cook' })).toHaveCount(0);
    await manageRoles().getByRole('button', { name: 'Merge', exact: true }).click();
    await expect(into).toHaveAttribute('aria-invalid', 'true');
    await expect(into).toHaveValue('');
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
  });
});
