import { expect, test, type Page } from '@playwright/test';
import { addDays, formatLocalDate } from '@rota-ready/shared';
import { openJourneyPage, pickTime, screenshotStep } from './journey-page';
import {
  addRole,
  addStaffMember,
  createVenue,
  goToWeek,
  logIn,
  signUpOwner,
  thisWeekShownTo,
  type Owner,
} from './seed';

const venueName = 'The First Shift';

test.describe.serial("Copy Last Week and a Venue's first Shift", () => {
  let page: Page;
  let owner: Owner;
  let thisWeek: string;

  function copyButton() {
    return page.getByRole('button', { name: 'Copy Last Week' });
  }

  function addShiftButton(date: string) {
    return page.getByRole('button', { name: `Add Shift for Sam Jones, ${formatLocalDate(date)}` });
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone: 'Europe/London' });
    const floor = await addRole(owner, { venueId: venue.id, name: 'Floor' });
    await addStaffMember(owner, venue.id, { name: 'Sam Jones', roleId: floor.id });
    page = await openJourneyPage(browser);
    await logIn(page, owner, venueName);
    thisWeek = await thisWeekShownTo(page, venue.id);
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo });
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test('shows no Copy Last Week button on either Week while the Venue has no Shifts', async () => {
    await goToWeek(page, { link: 'Next Week', weekStart: addDays(thisWeek, 7) });
    await expect(addShiftButton(addDays(thisWeek, 7))).toBeVisible();
    await expect(copyButton()).toHaveCount(0);
    await goToWeek(page, { link: 'Previous Week', weekStart: thisWeek });
    await expect(addShiftButton(thisWeek)).toBeVisible();
    await expect(copyButton()).toHaveCount(0);
  });

  test('shows the button on the next Week once the first Shift is added', async () => {
    await addShiftButton(thisWeek).click();
    const dialog = page.getByRole('dialog', { name: 'Add a Shift' });
    await pickTime(dialog, 'Start', '09:00');
    await pickTime(dialog, 'End', '17:00');
    await dialog.getByRole('button', { name: 'Add Shift' }).click();
    await expect(dialog).toHaveCount(0);
    await goToWeek(page, { link: 'Next Week', weekStart: addDays(thisWeek, 7) });
    await expect(copyButton()).toBeVisible();
  });
});
