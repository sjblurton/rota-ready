import { expect, test, type Page } from '@playwright/test';
import { addDays, formatLocalDate, type Venue } from '@rota-ready/shared';
import { openJourneyPage, screenshotStep } from './journey-page';
import {
  addRole,
  addShift,
  addStaffMember,
  createVenue,
  logIn,
  setOpeningHours,
  signUpOwner,
  thisWeekShownTo,
  type Owner,
} from './seed';

const venueName = 'The Rose & Crown';
const phoneHeight = 844;
const keyboardOpenHeight = 420;

type Screen = { width: number; height: number };

for (const width of [360, 390]) {
  test.describe.serial(`Dialogs on a ${width} px wide phone`, () => {
    let page: Page;
    let owner: Owner;
    let venue: Venue;
    let thisWeek: string;
    let plannedWeek: string;
    let rotaUrl: string;
    const day = () => addDays(plannedWeek, 3);
    const shiftDay = () => addDays(plannedWeek, 1);

    function addShiftButton() {
      return page.getByRole('button', { name: `Add Shift for Sam Jones, ${formatLocalDate(day())}` });
    }

    function editShiftButton() {
      return page.getByRole('button', {
        name: `Edit Sam Jones's Shift on ${formatLocalDate(shiftDay())}, 12:00–18:00`,
      });
    }

    function dialog() {
      return page.getByRole('dialog');
    }

    async function setScreen({ width: screenWidth, height }: Screen) {
      await page.setViewportSize({ width: screenWidth, height });
    }

    async function expectFillsTheScreen() {
      await expect.poll(() => dialog().boundingBox()).toEqual({ x: 0, y: 0, width, height: phoneHeight });
    }

    async function expectInsideTheScreen(locator: ReturnType<Page['locator']>, height: number) {
      await expect
        .poll(async () => {
          const box = await locator.boundingBox();
          if (!box) return false;
          return box.y >= 0 && box.y + box.height <= height && box.x + box.width <= width;
        })
        .toBe(true);
    }

    async function openAddShift() {
      await page.goto(rotaUrl);
      await addShiftButton().click();
      await expect(dialog()).toBeVisible();
    }

    test.beforeAll(async ({ browser, baseURL }) => {
      owner = await signUpOwner(baseURL);
      venue = await createVenue(owner, { name: venueName, timeZone: 'Europe/London' });
      await setOpeningHours(owner, venue.id, {
        weekdays: [1, 2, 3, 4, 5, 6],
        periods: [{ opensAt: '11:00', closesAt: '23:00' }],
      });
      const floor = await addRole(owner, { venueId: venue.id, name: 'Floor' });
      const sam = await addStaffMember(owner, venue.id, {
        name: 'Sam Jones',
        roleId: floor.id,
        email: 'sam@example.com',
      });
      page = await openJourneyPage(browser);
      await logIn(page, owner, venueName);
      thisWeek = await thisWeekShownTo(page, venue.id);
      plannedWeek = addDays(thisWeek, 14);
      rotaUrl = `/venues/${venue.id}/rota/${plannedWeek}`;
      await addShift(owner, venue, {
        staffMemberId: sam.id,
        date: shiftDay(),
        startTime: '12:00',
        endTime: '18:00',
      });
      await setScreen({ width, height: phoneHeight });
    });

    test.afterAll(async () => {
      await page.close();
      await owner.api.dispose();
    });

    test.afterEach(async ({ browserName }, testInfo) => {
      await screenshotStep(page, { browserName, testInfo });
    });

    test('Add Shift fills the screen, with its title and Close at the top and its buttons at the bottom', async () => {
      await openAddShift();
      await expectFillsTheScreen();
      await expectInsideTheScreen(dialog().getByRole('heading', { name: 'Add a Shift' }), phoneHeight);
      await expectInsideTheScreen(dialog().getByRole('button', { name: 'Close' }), phoneHeight);
      const save = await dialog().getByRole('button', { name: 'Add Shift' }).boundingBox();
      expect(save?.y).toBeGreaterThan(phoneHeight / 2);
      await expect(dialog().getByRole('button', { name: 'Close' })).toBeVisible();
    });

    test('Edit Shift fills the screen', async () => {
      await page.keyboard.press('Escape');
      await editShiftButton().click();
      await expect(dialog()).toBeVisible();
      await expectFillsTheScreen();
    });

    test('Manage Roles, a list, fills the screen', async () => {
      await page.goto(`/venues/${venue.id}`);
      await page.getByRole('tab', { name: 'Settings' }).click();
      await page.getByRole('button', { name: 'Manage Roles' }).click();
      await expect(dialog()).toBeVisible();
      await expectFillsTheScreen();
    });

    test('the Publish confirmation stays small', async () => {
      await page.goto(rotaUrl);
      await page.getByRole('button', { name: 'Publish' }).click();
      const confirmation = page.getByRole('alertdialog');
      await expect(confirmation).toBeVisible();
      const box = await confirmation.boundingBox();
      expect(box?.height).toBeLessThan(phoneHeight * 0.75);
      expect(box?.y).toBeGreaterThan(0);
      await confirmation.getByRole('button', { name: 'Cancel' }).click();
    });

    test('keeps the buttons in view when the screen is short, as with the keyboard open', async () => {
      await openAddShift();
      await setScreen({ width, height: keyboardOpenHeight });
      await expectInsideTheScreen(dialog().getByRole('button', { name: 'Add Shift' }), keyboardOpenHeight);
      await expectInsideTheScreen(dialog().getByRole('button', { name: 'Cancel' }), keyboardOpenHeight);
      await expectInsideTheScreen(dialog().getByRole('heading', { name: 'Add a Shift' }), keyboardOpenHeight);
      await dialog().getByLabel('End').focus();
      await expect(dialog().getByLabel('End')).toBeInViewport();
      await setScreen({ width, height: phoneHeight });
    });

    test('puts focus inside the dialog, and back on the button that opened it', async () => {
      await openAddShift();
      await expect(dialog().locator(':focus')).toHaveCount(1);
      await page.keyboard.press('Escape');
      await expect(dialog()).toBeHidden();
      await expect(addShiftButton()).toBeFocused();
    });

    let savedShifts = 0;
    const waysToClose = [
      { way: 'the Back button', close: () => page.goBack() },
      { way: 'Escape', close: () => page.keyboard.press('Escape') },
      { way: 'Close', close: () => dialog().getByRole('button', { name: 'Close' }).click() },
      { way: 'Cancel', close: () => dialog().getByRole('button', { name: 'Cancel' }).click() },
      {
        way: 'a saved Shift',
        close: async () => {
          const start = 13 + savedShifts * 3;
          savedShifts += 1;
          await dialog().getByLabel('Start').selectOption(`${start}:00`);
          await dialog()
            .getByLabel('End')
            .selectOption(`${start + 2}:00`);
          await dialog().getByRole('button', { name: 'Add Shift' }).click();
          await expect(dialog()).toBeHidden();
        },
      },
    ];
    for (const { way, close } of waysToClose) {
      test.describe(`when the dialog is closed with ${way}`, () => {
        let pageBefore: string;

        test.beforeEach(async () => {
          await page.goto(`/venues/${venue.id}/rota/${thisWeek}`);
          await page.getByRole('link', { name: 'Next Week' }).click();
          await expect(page).toHaveURL(new RegExp(`/rota/${addDays(thisWeek, 7)}$`));
          await expect(
            page.getByRole('heading', { name: `Week of ${formatLocalDate(addDays(thisWeek, 7), { withYear: true })}` }),
          ).toBeVisible();
          pageBefore = page.url();
          await page.getByRole('link', { name: 'Next Week' }).click();
          await expect(page).toHaveURL(rotaUrl);
          await addShiftButton().click();
          await expect(dialog()).toBeVisible();
          await dialog().getByLabel('Start').selectOption('09:00');
          await dialog().getByLabel('End').selectOption('12:00');
          await close();
        });

        test('closes it and stays on the Rota', async () => {
          await expect(dialog()).toBeHidden();
          expect(new URL(page.url()).pathname).toBe(rotaUrl);
        });

        test('sends the next Back to the page before the Rota', async () => {
          await page.goBack();
          await expect(page).toHaveURL(pageBefore);
        });
      });
    }
  });
}

test.describe('Dialogs on a computer', () => {
  let page: Page;
  let owner: Owner;

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone: 'Europe/London' });
    const floor = await addRole(owner, { venueId: venue.id, name: 'Floor' });
    await addStaffMember(owner, venue.id, { name: 'Sam Jones', roleId: floor.id, email: 'sam@example.com' });
    page = await openJourneyPage(browser);
    await logIn(page, owner, venueName);
    await page.setViewportSize({ width: 1280, height: 800 });
    const thisWeek = await thisWeekShownTo(page, venue.id);
    await page.goto(`/venues/${venue.id}/rota/${addDays(thisWeek, 14)}`);
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test('Add Shift stays a small dialog in the middle of the screen', async () => {
    await page
      .getByRole('button', { name: /^Add Shift for Sam Jones/ })
      .first()
      .click();
    const box = await page.getByRole('dialog').boundingBox();
    expect(box?.width).toBeLessThanOrEqual(384);
    expect(box?.x).toBeGreaterThan(400);
    expect(box?.y).toBeGreaterThan(0);
  });
});
