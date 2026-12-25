import { expect, test, type Page } from '@playwright/test';
import { addDays, formatLocalDate } from '@rota-ready/shared';
import {
  openJourneyPage,
  phoneOptions,
  pickDate,
  screenshotCloseUp,
  screenshotStep,
  waitForAnimations,
  pickTime,
} from './journey-page';
import { createVenue, logIn, signUpOwner, thisWeekShownTo, type Owner } from './seed';
import { resizeWindow } from './resize-window';

const venueName = 'The Plough';
const computerScreen = { width: 1280, height: 800 };
const screens = [
  { label: 'a phone', isPhoneLayout: true, size: { width: 390, height: 844 } },
  { label: 'a tablet', isPhoneLayout: true, size: { width: 820, height: 1180 } },
  { label: 'a computer', isPhoneLayout: false, size: computerScreen },
];

for (const { label, isPhoneLayout, size } of screens) {
  test.describe.serial(`Opening Hours and Special Day dialogs on ${label}`, () => {
    let page: Page;
    let owner: Owner;
    let specialDate: string;

    function dialog(name: string | RegExp) {
      return page.getByRole('dialog', { name, exact: true });
    }

    async function openPart(name: 'Opening Hours' | 'Special Days') {
      await page.getByRole('tab', { name: 'Settings' }).click();
      if (isPhoneLayout) {
        await page
          .getByRole('list', { name: 'Settings' })
          .getByRole('button', { name: new RegExp(`^${name}`) })
          .click();
      }
    }

    async function returnToTheSettingsMenu() {
      if (!isPhoneLayout) {
        return;
      }
      await page.goBack();
      await expect(page.getByRole('list', { name: 'Settings' })).toBeVisible();
    }

    async function expectFullScreenOnSmallScreens(name: string | RegExp) {
      await waitForAnimations(dialog(name));
      const box = await dialog(name).boundingBox();
      const isFullScreen = box?.width === size.width && box.height === size.height;
      expect(isFullScreen).toBe(isPhoneLayout);
    }

    async function closeOnBack(name: string | RegExp) {
      const url = page.url();
      await page.goBack();
      await expect(dialog(name)).toHaveCount(0);
      await expect(page).toHaveURL(url);
    }

    test.beforeAll(async ({ browser, baseURL }) => {
      owner = await signUpOwner(baseURL);
      const venue = await createVenue(owner, { name: venueName, timeZone: 'Europe/London' });
      page = await openJourneyPage(browser, isPhoneLayout ? phoneOptions(browser) : undefined);
      await resizeWindow(page, size);
      await logIn(page, owner, venueName);
      specialDate = addDays(await thisWeekShownTo(page, venue.id), 24);
    });

    test.afterEach(async ({ browserName }, testInfo) => {
      await screenshotStep(page, { browserName, testInfo });
    });

    test.afterAll(async () => {
      await page.close();
      await owner.api.dispose();
    });

    const newDayButtonName = isPhoneLayout ? 'Add a Special Day' : 'Add Special Day';
    const editTitle = isPhoneLayout ? 'Special Day' : /^Special Day on /;

    function openSpecialDay() {
      if (isPhoneLayout) {
        return page.getByRole('list', { name: 'Special Days' }).getByRole('button').click();
      }
      return page.getByRole('button', { name: /^Edit the Special Day on / }).click();
    }

    const mondayDialogTitle = isPhoneLayout ? 'Monday' : "Monday's Opening Hours";

    function openMonday() {
      const opener = isPhoneLayout ? /^Monday/ : "Edit Monday's Opening Hours";
      return page.getByRole('button', { name: opener }).click();
    }

    async function expectMondayUntil23() {
      if (isPhoneLayout) {
        await expect(page.getByRole('button', { name: /^Monday/ })).toContainText('12:00 to 23:00');
        return;
      }
      await expect(page.getByRole('listitem', { name: 'Monday' })).toContainText('12:00–23:00');
    }

    test('closes Edit Opening Hours on Back', async ({ browserName }, testInfo) => {
      const title = mondayDialogTitle;
      await openPart('Opening Hours');
      await openMonday();
      await expectFullScreenOnSmallScreens(title);
      await screenshotCloseUp(dialog(title), { name: `edit-opening-hours-${size.width}`, browserName, testInfo });
      await closeOnBack(title);
    });

    test('saves Edit Opening Hours and closes it', async ({ browserName }, testInfo) => {
      await openMonday();
      const opened = dialog(mondayDialogTitle);
      await opened.getByRole('button', { name: 'Add opening period' }).click();
      await pickTime(opened, 'Opens', '12:00');
      await pickTime(opened, 'Closes', '23:00');
      await screenshotCloseUp(opened, { name: `opening-period-${size.width}`, browserName, testInfo });
      await opened.getByRole('button', { name: 'Save' }).click();
      await expect(opened).toHaveCount(0);
      await expectMondayUntil23();
      await returnToTheSettingsMenu();
    });

    test('closes Add Special Day on Back', async ({ browserName }, testInfo) => {
      const title = 'Add a Special Day';
      await openPart('Special Days');
      await page.getByRole('button', { name: newDayButtonName, exact: true }).click();
      await expectFullScreenOnSmallScreens(title);
      await screenshotCloseUp(dialog(title), { name: `add-special-day-${size.width}`, browserName, testInfo });
      await closeOnBack(title);
    });

    test('saves a new Special Day and closes the dialog', async () => {
      await page.getByRole('button', { name: newDayButtonName, exact: true }).click();
      const opened = dialog('Add a Special Day');
      await pickDate(opened.getByLabel('Date', { exact: true }), specialDate);
      await opened.getByRole('button', { name: 'Save' }).click();
      await expect(opened).toHaveCount(0);
      await expect(page.getByRole('list', { name: 'Special Days' })).toContainText(
        formatLocalDate(specialDate, { withYear: true }),
      );
    });

    test('closes Edit Special Day on Back', async ({ browserName }, testInfo) => {
      await openSpecialDay();
      await expectFullScreenOnSmallScreens(editTitle);
      await screenshotCloseUp(dialog(editTitle), { name: `edit-special-day-${size.width}`, browserName, testInfo });
      await closeOnBack(editTitle);
    });

    test('saves Edit Special Day and closes it', async () => {
      await openSpecialDay();
      const opened = dialog(editTitle);
      await opened.getByLabel('Note (optional)').fill('Stocktake');
      await opened.getByRole('button', { name: 'Save' }).click();
      await expect(opened).toHaveCount(0);
      await expect(page.getByRole('list', { name: 'Special Days' })).toContainText('Stocktake');
    });
  });
}
