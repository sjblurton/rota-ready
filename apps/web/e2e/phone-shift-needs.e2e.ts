import { expect, test, type Page } from '@playwright/test';
import { plan } from '@rota-ready/shared';
import {
  expectFullyShown,
  fastForwardOnceApiIsIdle,
  openJourneyPage,
  phoneOptions,
  pickTime,
  screenshotCloseUp,
  screenshotStep,
} from './journey-page';
import {
  addDepartment,
  addRole,
  addShiftNeed,
  createVenue,
  logIn,
  putVenueOnPlan,
  signUpOwner,
  type Owner,
} from './seed';
import { expectNothingCutOffSideways } from './phone-fit/check';
import { resizeWindow } from './resize-window';

const venueName = 'The Rose & Crown';

test.describe.serial('A Shift Need on a phone', () => {
  let page: Page;
  let owner: Owner;

  function dialog(title: string) {
    return page.getByRole('dialog', { name: title, exact: true });
  }

  async function bottomOfSave() {
    const box = await dialog('Friday').getByRole('button', { name: 'Save' }).boundingBox();
    return Math.round((box?.y ?? 0) + (box?.height ?? 0));
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone: 'Europe/London' });
    const role = await addRole(owner, { venueId: venue.id, name: 'Bar staff' });
    await putVenueOnPlan(venue.id, plan.preview);
    await addShiftNeed(owner, venue.id, {
      roleId: role.id,
      weekday: 5,
      startTime: '18:00',
      endTime: '23:00',
      headcount: 2,
    });
    page = await openJourneyPage(browser, phoneOptions(browser));
    await logIn(page, owner, venueName);
    await page.getByRole('tab', { name: 'Settings' }).click();
    await page
      .getByRole('list', { name: 'Settings' })
      .getByRole('button', { name: /^Opening Hours/ })
      .click();
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo });
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test('gives the Shift Need buttons and tick boxes their full size on a small phone with larger text', async ({
    browserName,
  }, testInfo) => {
    await page.getByRole('button', { name: /^Friday/ }).click();
    const friday = dialog('Friday');
    await friday.getByRole('button', { name: /^Shift Need 1:/ }).click();
    const screenWidth = page.viewportSize()?.width ?? 0;
    for (const name of ['Add Shift Need', 'Remove Shift Need 1']) {
      const box = await friday.getByRole('button', { name }).boundingBox();
      expect(box?.height).toBeGreaterThanOrEqual(44);
      expect(box?.width).toBeGreaterThan(screenWidth * 0.7);
    }
    for (const name of ['From opening', 'Until close']) {
      const box = await friday.getByRole('checkbox', { name }).boundingBox();
      expect(box?.width).toBeGreaterThanOrEqual(24);
    }
    await screenshotCloseUp(friday, { name: 'shift-need-open', browserName, testInfo });
    const size = page.viewportSize() ?? { width: 390, height: 844 };
    await resizeWindow(page, { width: 320, height: 640 });
    await page.evaluate(() => (document.documentElement.style.fontSize = '150%'));
    await friday.getByRole('button', { name: 'Remove Shift Need 1' }).scrollIntoViewIfNeeded();
    await screenshotStep(page, { browserName, testInfo, name: 'small-larger-text' });
    await expectNothingCutOffSideways(page);
    await page.evaluate(() => (document.documentElement.style.fontSize = ''));
    await resizeWindow(page, size);
    await page.goBack();
    await expect(friday).toHaveCount(0);
  });

  test("lists the day's Shift Needs on its page, above Save at the bottom of the screen", async ({
    browserName,
  }, testInfo) => {
    await page.getByRole('button', { name: /^Friday/ }).click();
    await expect(dialog('Friday').getByRole('button', { name: /Bar staff, 18:00–23:00, 2 people/ })).toBeVisible();
    const screenHeight = page.viewportSize()?.height ?? 0;
    await expect.poll(bottomOfSave).toBeGreaterThan(screenHeight - 40);
    await screenshotCloseUp(dialog('Friday'), { name: 'day-with-shift-need', browserName, testInfo });
  });

  test('closes on Back and stays on Opening Hours', async () => {
    const url = page.url();
    await page.goBack();
    await expect(dialog('Friday')).toHaveCount(0);
    await expect(dialog('Opening Hours')).toBeVisible();
    await expect(page).toHaveURL(url);
  });

  test('saves a Shift Need added on the day page', async ({ browserName }, testInfo) => {
    await page.getByRole('button', { name: /^Friday/ }).click();
    await dialog('Friday').getByRole('button', { name: 'Add Shift Need' }).click();
    await expect(dialog('Friday').getByLabel('How many people')).toBeVisible();
    await screenshotCloseUp(dialog('Friday'), { name: 'add-shift-need', browserName, testInfo });
    await pickTime(dialog('Friday'), 'Start', '11:00');
    await pickTime(dialog('Friday'), 'End', '15:00');
    await dialog('Friday').getByRole('button', { name: 'Save' }).click();
    await expect(dialog('Friday')).toBeHidden();
    await page.getByRole('button', { name: /^Friday/ }).click();
    await expect(dialog('Friday').getByRole('button', { name: /Bar staff, 11:00–15:00, 1 person/ })).toBeVisible();
  });

  test('shows all of a saved Shift Need when it is tapped, and saves a change to it', async () => {
    const friday = dialog('Friday');
    await friday.getByRole('button', { name: /^Shift Need 2: Bar staff, 18:00–23:00, 2 people/ }).click();
    const shiftNeed = friday.getByRole('group', { name: 'Shift Need 2' });
    await expectFullyShown(shiftNeed.getByLabel('Role'));
    await expectFullyShown(friday.getByRole('button', { name: 'Remove Shift Need 2' }));
    await shiftNeed.getByLabel('How many people').fill('3');
    await friday.getByRole('button', { name: 'Save' }).click();
    await expect(friday).toBeHidden();
    await page.getByRole('button', { name: /^Friday/ }).click();
    await expect(friday.getByRole('button', { name: /Bar staff, 18:00–23:00, 3 people/ })).toBeVisible();
  });
});

test.describe('A day page opened long after Settings loaded', () => {
  test('opens from what the menu kept, for either Department', async ({ browser, baseURL, browserName }, testInfo) => {
    const owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone: 'Europe/London' });
    const role = await addRole(owner, { venueId: venue.id, name: 'Bar staff' });
    await putVenueOnPlan(venue.id, plan.preview);
    await addShiftNeed(owner, venue.id, {
      roleId: role.id,
      weekday: 5,
      startTime: '18:00',
      endTime: '23:00',
      headcount: 2,
    });
    await addDepartment(owner, venue.id, { name: 'Kitchen', currentDepartmentName: 'Bar' });
    const page = await openJourneyPage(browser, phoneOptions(browser));
    await logIn(page, owner, venueName);
    await page.getByRole('tab', { name: 'Settings' }).click();
    const openingHoursLine = page
      .getByRole('list', { name: 'Settings' })
      .getByRole('button', { name: /^Opening Hours/ });
    await expect(openingHoursLine).toContainText('Bar has no Opening Hours');
    await page.route(
      (url) => /\/(departments|roles|opening-hours|shift-needs)$/.test(url.pathname),
      (route) => route.fulfill({ status: 500, json: { code: 'internal_error' } }),
    );
    await fastForwardOnceApiIsIdle(page, 6 * 60_000);

    await openingHoursLine.click();
    const hours = page.getByRole('dialog', { name: 'Opening Hours', exact: true });
    await hours.getByRole('button', { name: /^Friday/ }).click();
    const barFriday = page.getByRole('dialog', { name: 'Friday, Bar', exact: true });
    await expect(barFriday.getByRole('button', { name: /Bar staff, 18:00–23:00, 2 people/ })).toBeVisible();
    await screenshotStep(page, { browserName, testInfo, name: 'bar' });
    await page.goBack();
    await expect(barFriday).toHaveCount(0);

    await hours.getByLabel('Department').selectOption({ label: 'Kitchen' });
    await hours.getByRole('button', { name: /^Friday/ }).click();
    const kitchenFriday = page.getByRole('dialog', { name: 'Friday, Kitchen', exact: true });
    await expect(kitchenFriday).toContainText('This Department has no Roles yet');
    await screenshotStep(page, { browserName, testInfo, name: 'kitchen' });

    await page.close();
    await owner.api.dispose();
  });
});
