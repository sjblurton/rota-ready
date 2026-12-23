import { expect, test, type Page } from '@playwright/test';
import { plan } from '@rota-ready/shared';
import { openJourneyPage, phoneOptions, screenshotCloseUp, screenshotStep } from './journey-page';
import { addRole, addShiftNeed, createVenue, logIn, putVenueOnPlan, signUpOwner, type Owner } from './seed';

const venueName = 'The Rose & Crown';

test.describe.serial('A Shift Need on a phone', () => {
  let page: Page;
  let owner: Owner;

  function dialog(title: string) {
    return page.getByRole('dialog', { name: title, exact: true });
  }

  function footerButton(name: string) {
    return page
      .getByRole('dialog')
      .last()
      .locator('[data-slot="dialog-footer"]')
      .getByRole('button', { name, exact: true });
  }

  async function bottomOf(name: string) {
    const box = await footerButton(name).boundingBox();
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

  test('pins Remove, Cancel and Save in one row at the bottom of the screen', async ({ browserName }, testInfo) => {
    await page.getByRole('button', { name: 'Edit Shift Need: Bar staff, 18:00–23:00, 2 people' }).click();
    const screenHeight = page.viewportSize()?.height ?? 0;
    await expect.poll(() => bottomOf('Save')).toBeGreaterThan(screenHeight - 40);
    expect(await bottomOf('Remove')).toBe(await bottomOf('Save'));
    expect(await bottomOf('Cancel')).toBe(await bottomOf('Save'));
    await screenshotCloseUp(dialog("Friday's Shift Need"), { name: 'edit-shift-need', browserName, testInfo });
  });

  test('closes on Back and stays on Opening Hours', async () => {
    const url = page.url();
    await page.goBack();
    await expect(dialog("Friday's Shift Need")).toHaveCount(0);
    await expect(dialog('Opening Hours')).toBeVisible();
    await expect(page).toHaveURL(url);
  });

  test('puts the fields of a new Shift Need above Cancel and Save', async ({ browserName }, testInfo) => {
    await page.getByRole('button', { name: 'Add a Shift Need on Friday' }).click();
    await expect(dialog('Add a Shift Need on Friday').getByLabel('How many people')).toBeVisible();
    expect(await bottomOf('Cancel')).toBe(await bottomOf('Save'));
    await screenshotCloseUp(dialog('Add a Shift Need on Friday'), { name: 'add-shift-need', browserName, testInfo });
  });
});
