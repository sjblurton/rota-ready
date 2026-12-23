import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { openPageIn, screenshotCloseUp, screenshotStep } from './journey-page';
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
    await screenshotStep(page, { browserName, testInfo });
    await row().click();
    await expect.poll(() => managerPage().boundingBox()).toMatchObject({ x: 0, y: 0, ...phone390 });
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

  test('asks in the bottom bar before removing, with Cancel where Remove was tapped', async ({
    browserName,
  }, testInfo) => {
    await openManager();
    await expect.poll(barBottom).toBe(phone390.height);
    const remove = bar().getByRole('button', { name: 'Remove', exact: true });
    const tapped = await remove.boundingBox();
    expect(tapped?.height).toBe(50);
    await screenshotCloseUp(managerPage(), { name: 'manager-page', browserName, testInfo });
    await remove.click();
    const cancel = bar().getByRole('button', { name: 'Cancel' });
    await expect(cancel).toBeFocused();
    await expect(bar()).toContainText(`Remove ${manager.email}?`);
    expect(await cancel.boundingBox()).toEqual(tapped);
    await screenshotCloseUp(managerPage(), { name: 'remove-manager-page', browserName, testInfo });
    await cancel.click();
    await expect(remove).toBeFocused();
    await page.goBack();
    await expect(managerPage()).toBeHidden();
    await page.goBack();
    await expect(menu()).toBeVisible();
  });

  test('removes the Manager and the Managers line counts none', async () => {
    await openManager();
    await bar().getByRole('button', { name: 'Remove', exact: true }).click();
    await bar().getByRole('button', { name: 'Remove', exact: true }).click();
    await expect(managerPage()).toBeHidden();
    await expect(dialog('Managers')).toContainText("You haven't got any Managers yet.");
    await page.goBack();
    await expect(line()).toContainText('0 Managers');
    expect(await accessInManagersApi()).toEqual([]);
  });
});
