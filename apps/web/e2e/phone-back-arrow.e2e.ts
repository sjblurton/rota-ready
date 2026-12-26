import { addDays, formatLocalDate } from '@rota-ready/shared';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { openJourneyPage, phoneOptions, screenshotCloseUp, screenshotStep, waitForAnimations } from './journey-page';
import {
  addRole,
  addShift,
  addStaffMember,
  createVenue,
  logIn,
  signUpOwner,
  thisWeekShownTo,
  type Owner,
} from './seed';
import { resizeWindow } from './resize-window';

const venueName = 'The Kingfisher';
const staffName = 'Nia Reed';
const computer = { width: 1280, height: 800 };
const MONDAY = 0;

function arrowOf(opened: Locator) {
  return opened.getByRole('button', { name: 'Back', exact: true });
}

async function expectArrowAtTheTopLeft(opened: Locator) {
  await waitForAnimations(opened);
  await expect(arrowOf(opened)).toBeVisible();
  const box = await arrowOf(opened).boundingBox();
  expect(box?.x).toBeLessThan(16);
  expect(box?.y).toBeLessThan(16);
  expect(box?.width).toBe(44);
  expect(box?.height).toBe(44);
  await expect(opened.getByRole('button', { name: 'Close', exact: true })).toHaveCount(0);
}

test.describe.serial('The back arrow on a phone', () => {
  let page: Page;
  let owner: Owner;
  let venueId: string;
  let week: string;

  function daySheet() {
    return page.getByRole('dialog', { name: formatLocalDate(week) });
  }

  function dialog(name: string | RegExp) {
    return page.getByRole('dialog', { name, exact: true });
  }

  function question() {
    return page.getByRole('alertdialog');
  }

  async function openDaySheet() {
    await page.getByRole('table', { name: 'Rota' }).getByRole('columnheader').nth(MONDAY).getByRole('button').click();
    await expect(daySheet()).toBeVisible();
  }

  async function openShift() {
    await daySheet()
      .getByRole('button', { name: new RegExp(`^Edit ${staffName}'s Shift`) })
      .click();
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    venueId = (await createVenue(owner, { name: venueName, timeZone: 'Europe/London' })).id;
    const role = await addRole(owner, { venueId, name: 'Bartender' });
    const staffMember = await addStaffMember(owner, venueId, { name: staffName, roleId: role.id });
    page = await openJourneyPage(browser, phoneOptions(browser));
    await logIn(page, owner, venueName);
    week = addDays(await thisWeekShownTo(page, venueId), 7);
    await addShift(
      owner,
      { id: venueId, timeZone: 'Europe/London' },
      { staffMemberId: staffMember.id, date: week, startTime: '10:00', endTime: '15:00' },
    );
    await page.goto(`/venues/${venueId}/rota/${week}`);
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo, viewportOnly: true });
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test('goes one step back from a Shift to the day, then to the Rota', async ({ browserName }, testInfo) => {
    await openDaySheet();
    await expectArrowAtTheTopLeft(daySheet());
    await screenshotCloseUp(daySheet(), { name: 'day-sheet', browserName, testInfo });
    await openShift();
    await expectArrowAtTheTopLeft(dialog('Edit Shift'));
    await expect(dialog('Edit Shift').getByRole('button', { name: 'Cancel' })).toHaveCount(0);
    await screenshotCloseUp(dialog('Edit Shift'), { name: 'edit-shift', browserName, testInfo });
    await arrowOf(dialog('Edit Shift')).click();
    await expect(dialog('Edit Shift')).toBeHidden();
    await expect(daySheet()).toBeVisible();
    await arrowOf(daySheet()).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('lands on the day again after saving a Shift and after deleting it', async () => {
    await openDaySheet();
    await openShift();
    await dialog('Edit Shift').getByLabel('Notes (optional)').fill('Cellar');
    await dialog('Edit Shift').getByRole('button', { name: 'Save changes' }).click();
    await expect(dialog('Edit Shift')).toBeHidden();
    await expect(daySheet()).toBeVisible();
    await openShift();
    await dialog('Edit Shift').getByRole('button', { name: 'Delete Shift' }).click();
    await expect(question().getByRole('button', { name: 'Cancel' })).toBeVisible();
    await expect(question().getByRole('button', { name: 'Back' })).toHaveCount(0);
    await question().getByRole('button', { name: 'Delete', exact: true }).click();
    await expect(dialog('Edit Shift')).toBeHidden();
    await expect(daySheet()).toBeVisible();
    await arrowOf(daySheet()).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('asks before the arrow throws away what was typed', async ({ browserName }, testInfo) => {
    await page.getByRole('tab', { name: 'Staff' }).click();
    await page
      .getByRole('list', { name: 'Staff' })
      .getByRole('button', { name: new RegExp(staffName) })
      .click();
    await expectArrowAtTheTopLeft(dialog(staffName));
    await dialog(staffName).getByRole('button', { name: /^Note/ }).click();
    await expectArrowAtTheTopLeft(dialog('Note'));
    await dialog('Note').getByLabel(/^Note/).fill('Keys to the cellar');
    await arrowOf(dialog('Note')).click();
    await expect(question()).toHaveAccessibleName('Leave without saving?');
    await expect(question().getByRole('button', { name: 'Back' })).toHaveCount(0);
    await screenshotCloseUp(question(), { name: 'question', browserName, testInfo });
    await question().getByRole('button', { name: 'Cancel' }).click();
    await expect(question()).toBeHidden();
    await expect(dialog('Note').getByLabel(/^Note/)).toHaveValue('Keys to the cellar');
    await arrowOf(dialog('Note')).click();
    await question().getByRole('button', { name: 'Discard changes' }).click();
    await expect(question()).toBeHidden();
    await expect(dialog('Note')).toBeHidden();
    await expect(dialog(staffName)).toBeVisible();
  });

  test('has the same arrow on each Unavailable sub-page and goes back one at a time', async ({
    browserName,
  }, testInfo) => {
    await dialog(staffName)
      .getByRole('button', { name: /^Unavailable/ })
      .click();
    await expectArrowAtTheTopLeft(dialog('Unavailable'));
    await dialog('Unavailable')
      .getByRole('button', { name: /^On dates/ })
      .click();
    await expectArrowAtTheTopLeft(dialog('On dates'));
    await screenshotCloseUp(dialog('On dates'), { name: 'on-dates', browserName, testInfo });
    await arrowOf(dialog('On dates')).click();
    await expect(dialog('On dates')).toBeHidden();
    await arrowOf(dialog('Unavailable')).click();
    await expect(dialog('Unavailable')).toBeHidden();
    await arrowOf(dialog(staffName)).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('stays on a Settings page while it saves', async () => {
    await page.getByRole('tab', { name: 'Settings' }).click();
    await page
      .getByRole('list', { name: 'Settings' })
      .getByRole('button', { name: /^Opening Hours/ })
      .click();
    await dialog('Opening Hours')
      .getByRole('button', { name: /^Close-down Time/ })
      .click();
    const closeDown = dialog('Close-down Time');
    await expectArrowAtTheTopLeft(closeDown);
    const { promise: released, resolve: release }: PromiseWithResolvers<void> = Promise.withResolvers();
    await page.route('**/departments/*', async (route) => {
      if (route.request().method() !== 'GET') {
        await released;
      }
      await route.continue();
    });
    await closeDown.getByLabel('Minutes after closing').fill('45');
    await closeDown.getByRole('button', { name: 'Save' }).click();
    await expect(closeDown.getByRole('button', { name: 'Save' })).toBeDisabled();
    await expect(arrowOf(closeDown)).toBeDisabled();
    await page.keyboard.press('Escape');
    await expect(closeDown).toBeVisible();
    await expect(question()).toHaveCount(0);
    release();
    await expect(closeDown).toBeHidden();
    await page.unroute('**/departments/*');
    await arrowOf(dialog('Opening Hours')).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('keeps the ✕ and Cancel on a computer', async ({ browserName }, testInfo) => {
    await resizeWindow(page, computer);
    await page.goto(`/venues/${venueId}/rota/${week}`);
    await page
      .getByRole('button', { name: new RegExp(`^Add Shift for ${staffName}, ${formatLocalDate(week)}`) })
      .click();
    const add = page.getByRole('dialog', { name: 'Add a Shift' });
    await expect(add.getByRole('button', { name: 'Close' })).toBeVisible();
    await expect(add.getByRole('button', { name: 'Cancel' })).toBeVisible();
    await expect(add.getByRole('button', { name: 'Back' })).toHaveCount(0);
    await screenshotCloseUp(add, { name: 'computer-add-shift', browserName, testInfo });
    await add.getByRole('button', { name: 'Close' }).click();
    await expect(add).toBeHidden();
  });
});
