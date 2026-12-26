import { expect, test, type BrowserContext, type Locator, type Page } from '@playwright/test';
import { openPageIn, screenshotCloseUp, screenshotStep } from './journey-page';
import { addDepartment, addRole, addStaffMember, createVenue, logIn, signUpOwner, type Owner } from './seed';

const venueName = 'The Plough';
const phone = { width: 390, height: 844 };

const ringOf = (heading: Locator) => heading.evaluate((element) => getComputedStyle(element).boxShadow);

async function middleOf(locator: Locator) {
  const box = await locator.boundingBox();
  return (box?.y ?? 0) + (box?.height ?? 0) / 2;
}

test.describe.serial('Forms on a phone', () => {
  let context: BrowserContext;
  let page: Page;
  let owner: Owner;

  const dialog = (name: string) => page.getByRole('dialog', { name, exact: true });
  const title = (name: string) => dialog(name).getByRole('heading', { name, exact: true });
  const person = () => dialog('Sam Jones');
  const staffRow = () => page.getByRole('list', { name: 'Staff' }).getByRole('button', { name: /Sam Jones/ });
  const personLine = (name: string) => person().getByRole('button', { name: new RegExp(`^${name}`) });
  const settingsLine = (name: string) =>
    page.getByRole('list', { name: 'Settings' }).getByRole('button', { name: new RegExp(`^${name}`) });

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venueId = (await createVenue(owner, { name: venueName, timeZone: 'Europe/London' })).id;
    const chef = await addRole(owner, { venueId, name: 'Chef' });
    await addDepartment(owner, venueId, { name: 'Bar', currentDepartmentName: 'Kitchen' });
    await addStaffMember(owner, venueId, { name: 'Sam Jones', roleId: chef.id });
    context = await browser.newContext({ viewport: phone, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
    page = await openPageIn(context);
    await logIn(page, owner, venueName);
    await page.getByRole('tab', { name: 'Staff' }).click();
    await expect(staffRow()).toBeVisible();
  });

  test.afterAll(async () => {
    await context.close();
    await owner.api.dispose();
  });

  test('opens a person on their name, with no ring after a tap and no line under it', async ({
    browserName,
  }, testInfo) => {
    await staffRow().tap();
    await expect(title('Sam Jones')).toBeFocused();
    expect(await ringOf(title('Sam Jones'))).toBe('none');
    await expect(person()).toHaveAccessibleDescription('');
    await screenshotStep(page, { browserName, testInfo });
  });

  for (const form of ['Details', 'Roles', 'Hours', 'Note']) {
    test(`opens ${form} on its title, level with the arrow, and gives focus back on closing`, async ({
      browserName,
    }, testInfo) => {
      await personLine(form).tap();
      await expect(title(form)).toBeFocused();
      await expect(dialog(form).getByRole('button', { name: 'Save', exact: true })).toBeVisible();
      const arrow = dialog(form).getByRole('button', { name: 'Back' });
      const titleMiddle = await middleOf(title(form));
      const arrowMiddle = await middleOf(arrow);
      expect(Math.abs(titleMiddle - arrowMiddle)).toBeLessThanOrEqual(1);
      await screenshotStep(page, { browserName, testInfo });
      await screenshotCloseUp(dialog(form), { name: `${form.toLowerCase()}-form`, browserName, testInfo });
      await arrow.tap();
      await expect(dialog(form)).toBeHidden();
      await expect(personLine(form)).toBeFocused();
    });
  }

  test('shows a ring on the title to someone using the keyboard', async ({ browserName }, testInfo) => {
    await personLine('Details').press('Enter');
    await expect(title('Details')).toBeFocused();
    expect(await ringOf(title('Details'))).not.toBe('none');
    await screenshotCloseUp(dialog('Details'), { name: 'keyboard-ring', browserName, testInfo });
    await page.keyboard.press('Tab');
    await expect(dialog('Details').getByLabel('Name')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(dialog('Details')).toBeHidden();
    await dialog('Sam Jones').getByRole('button', { name: 'Back' }).tap();
  });

  test('opens Venue name on its title, with no line under it and a Save button', async ({ browserName }, testInfo) => {
    await page.getByRole('tab', { name: 'Settings' }).click();
    await settingsLine('Venue name').tap();
    await expect(title('Venue name')).toBeFocused();
    await expect(dialog('Venue name')).toHaveAccessibleDescription('');
    await expect(dialog('Venue name').getByRole('button', { name: 'Save', exact: true })).toBeVisible();
    await screenshotStep(page, { browserName, testInfo });
    await dialog('Venue name').getByRole('button', { name: 'Back' }).tap();
    await expect(settingsLine('Venue name')).toBeFocused();
  });

  test('opens a Department with Save greyed out until the name changes', async ({ browserName }, testInfo) => {
    await settingsLine('Departments').tap();
    await dialog('Departments').getByRole('button', { name: 'Bar' }).tap();
    await expect(title('Bar')).toBeFocused();
    const save = dialog('Bar').getByRole('button', { name: 'Save' });
    await expect(save).toBeDisabled();
    await screenshotStep(page, { browserName, testInfo });
    await dialog('Bar').getByLabel('Name', { exact: true }).fill('Bar ');
    await expect(save).toBeDisabled();
    await dialog('Bar').getByLabel('Name', { exact: true }).fill('Taproom');
    await expect(save).toBeEnabled();
    await save.tap();
    await expect(dialog('Bar')).toBeHidden();
    await expect(dialog('Departments').getByRole('button', { name: 'Taproom' })).toBeVisible();
  });
});
