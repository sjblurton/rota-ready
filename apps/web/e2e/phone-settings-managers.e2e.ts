import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { expectEdgeToEdgeRows, expectRedOnWhite, openPageIn, screenshotCloseUp, screenshotStep } from './journey-page';
import { addDepartment, createVenue, logIn, putVenueOnPlan, signUpManager, signUpOwner, type Owner } from './seed';

const venueName = 'The Bell';
const phone390 = { width: 390, height: 844 };

test.describe.serial("Changing a Manager's access on a phone", () => {
  let context: BrowserContext;
  let page: Page;
  let owner: Owner;
  let manager: Owner;
  let venueId: string;

  function menu() {
    return page.getByRole('list', { name: 'Settings' });
  }

  function line() {
    return menu().getByRole('button', { name: /^Managers/ });
  }

  function dialog(name: string) {
    return page.getByRole('dialog', { name, exact: true });
  }

  function row() {
    return dialog('Managers').getByRole('button', { name: manager.email });
  }

  function managerPage() {
    return dialog(manager.email);
  }

  function bar() {
    return managerPage().locator('[data-slot="dialog-footer"]');
  }

  async function accessInManagersApi() {
    const managers = (await (await owner.api.get(`/api/venues/${venueId}/managers`)).json()) as {
      access: { level: string }[];
    }[];
    return managers.map(({ access }) => access.map(({ level }) => level));
  }

  async function barBottom() {
    const box = await bar().boundingBox();
    return (box?.y ?? 0) + (box?.height ?? 0);
  }

  async function goBackAndWaitForTheDialogToHandleIt() {
    const handled = page.evaluate(
      () =>
        new Promise<void>((resolve) => {
          let popped = 0;
          addEventListener('popstate', () => {
            popped += 1;
            if (popped === 2) {
              resolve();
            }
          });
        }),
    );
    await page.goBack();
    await handled;
  }

  async function openManager() {
    await line().click();
    await row().click();
    await expect(managerPage()).toBeVisible();
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    venueId = (await createVenue(owner, { name: venueName, timeZone: 'Europe/London' })).id;
    await putVenueOnPlan(venueId, 'pro');
    await addDepartment(owner, venueId, { name: 'Bar', currentDepartmentName: 'Kitchen' });
    manager = await signUpManager({ baseURL, venueId });
    context = await browser.newContext({ viewport: phone390, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
    page = await openPageIn(context);
    await logIn(page, owner, venueName);
    await page.getByRole('tab', { name: 'Settings' }).click();
    await expect(menu()).toBeVisible();
  });

  test.afterAll(async () => {
    await context.close();
    await owner.api.dispose();
    await manager.api.dispose();
  });

  test('lists Managers, opens one on a page of its own and Back goes one step at a time', async ({
    browserName,
  }, testInfo) => {
    await expect(line()).toContainText('1 Manager');
    await line().click();
    await expect(row()).toBeVisible();
    await expect(dialog('Managers')).toHaveAccessibleDescription('');
    await expectEdgeToEdgeRows(dialog('Managers').getByRole('listitem'), { count: 1, width: phone390.width });
    await screenshotStep(page, { browserName, testInfo });
    await row().click();
    await expect.poll(() => managerPage().boundingBox()).toMatchObject({ x: 0, y: 0, ...phone390 });
    await expect(managerPage().getByRole('heading', { name: manager.email })).toBeFocused();
    await expect(managerPage().locator('[data-slot="dialog-header"]')).not.toContainText(
      'A change saves straight away',
    );
    await expect(managerPage().locator('[data-slot="dialog-body"]')).toContainText(/^A change saves straight away/);
    await screenshotStep(page, { browserName, testInfo, name: 'manager' });
    await page.goBack();
    await expect(managerPage()).toBeHidden();
    await expect(row()).toBeFocused();
    await page.goBack();
    await expect(dialog('Managers')).toBeHidden();
    await expect(menu()).toBeVisible();
  });

  test('changes access to a Department and keeps it', async () => {
    await openManager();
    await managerPage().getByLabel('Bar').selectOption('view');
    await expect.poll(accessInManagersApi).toEqual([['view']]);
    await page.goBack();
    await expect(managerPage()).toBeHidden();
    await row().click();
    await expect(managerPage().getByLabel('Bar')).toHaveValue('view');
    await expect(managerPage().getByLabel('Kitchen')).toHaveValue('none');
    await page.goBack();
    await expect(managerPage()).toBeHidden();
    await page.goBack();
    await expect(menu()).toBeVisible();
  });

  function question() {
    return page.getByRole('alertdialog', { name: `Remove ${manager.email}?` });
  }

  function removeButton() {
    return bar().getByRole('button', { name: 'Remove', exact: true });
  }

  test('asks before removing from the bottom bar, and Back closes only the question', async ({
    browserName,
  }, testInfo) => {
    await openManager();
    await expect.poll(barBottom).toBe(phone390.height);
    expect((await removeButton().boundingBox())?.height).toBe(50);
    await expectRedOnWhite(removeButton());
    await screenshotCloseUp(managerPage(), { name: 'manager-page', browserName, testInfo });
    await removeButton().click();
    await expect(question()).toContainText('They can no longer open this Venue.');
    await screenshotCloseUp(question(), { name: 'remove-manager-question', browserName, testInfo });
    await goBackAndWaitForTheDialogToHandleIt();
    await expect(question()).toBeHidden();
    await expect(managerPage()).toHaveAttribute('data-state', 'open');
    await expect(removeButton()).toBeFocused();
    await removeButton().click();
    await question().getByRole('button', { name: 'Cancel' }).click();
    await expect(question()).toBeHidden();
    await expect(removeButton()).toBeFocused();
    await page.goBack();
    await expect(managerPage()).toBeHidden();
    await page.goBack();
    await expect(menu()).toBeVisible();
  });

  test('says why inside the question when the removal fails', async () => {
    const held = Promise.withResolvers<undefined>();
    await page.route('**/managers/*', async (route) => {
      await held.promise;
      await route.fulfill({ status: 403, json: { code: 'forbidden' } });
    });
    await openManager();
    await removeButton().click();
    await question().getByRole('button', { name: 'Remove', exact: true }).click();
    await expect(question().getByRole('button', { name: 'Close' })).toBeVisible();
    held.resolve(undefined);
    await expect(question().getByRole('alert')).toBeVisible();
    await expect(page.locator('[data-sonner-toast]')).toHaveCount(0);
    await page.unroute('**/managers/*');
    await goBackAndWaitForTheDialogToHandleIt();
    await expect(question()).toBeHidden();
    await expect(managerPage()).toHaveAttribute('data-state', 'open');
    await page.goBack();
    await expect(managerPage()).toBeHidden();
    await page.goBack();
    await expect(menu()).toBeVisible();
  });

  test('puts each Department’s label above a full-width dropdown', async () => {
    await openManager();
    for (const department of ['Kitchen', 'Bar']) {
      const box = await managerPage().getByLabel(department).boundingBox();
      const label = await managerPage().getByText(department, { exact: true }).boundingBox();
      expect(box?.height).toBeGreaterThanOrEqual(44);
      expect(box?.width).toBe(phone390.width - 32);
      expect(box?.y).toBeGreaterThanOrEqual((label?.y ?? 0) + (label?.height ?? 0));
    }
    await page.goBack();
    await expect(managerPage()).toBeHidden();
    await page.goBack();
    await expect(menu()).toBeVisible();
  });

  test('removes Managers with motion on, moving focus to the next one and then to the list', async ({ baseURL }) => {
    const another = await signUpManager({ baseURL, venueId });
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.reload();
    await page.getByRole('tab', { name: 'Settings' }).click();
    await line().click();
    const rows = dialog('Managers').getByRole('list', { name: 'Managers' }).getByRole('button');
    await expect(rows).toHaveCount(2);
    const [first = '', second = ''] = await rows.allInnerTexts();

    async function removeFromPage(email: string) {
      const openPage = dialog(email);
      await openPage.getByRole('button', { name: 'Remove', exact: true }).click();
      await page.getByRole('alertdialog').getByRole('button', { name: 'Remove', exact: true }).click();
      await expect(openPage).toBeHidden();
    }

    await rows.first().click();
    await removeFromPage(first);
    await expect(rows).toHaveCount(1);
    await expect(dialog('Managers').getByRole('button', { name: second })).toBeFocused();
    await rows.first().click();
    await removeFromPage(second);
    await expect(dialog('Managers')).toContainText("You haven't got any Managers yet.");
    await expect(dialog('Managers').locator('[data-slot="dialog-body"]')).toBeFocused();
    await page.goBack();
    await expect(line()).toContainText('0 Managers');
    expect(await accessInManagersApi()).toEqual([]);
    await another.api.dispose();
  });
});
