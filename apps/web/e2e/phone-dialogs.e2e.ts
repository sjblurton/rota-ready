import { expect, test, type BrowserContext, type Locator, type Page } from '@playwright/test';
import { addDays, formatLocalDate, plan, type Venue } from '@rota-ready/shared';
import { openJourneyPage, phoneOptions, screenshotStep } from './journey-page';
import {
  addDepartment,
  addRole,
  addShift,
  addStaffMember,
  createVenue,
  logIn,
  publishWeek,
  putVenueOnPlan,
  setOpeningHours,
  signUpOwner,
  staffLinkOf,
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

    async function reachTheRotaByLinks() {
      await page.goto(`/venues/${venue.id}/rota/${thisWeek}`);
      await page.getByRole('link', { name: 'Next Week' }).click();
      await expect(page).toHaveURL(new RegExp(`/rota/${addDays(thisWeek, 7)}$`));
      await expect(
        page.getByRole('heading', { name: `Week of ${formatLocalDate(addDays(thisWeek, 7), { withYear: true })}` }),
      ).toBeVisible();
      const pageBefore = page.url();
      await page.getByRole('link', { name: 'Next Week' }).click();
      await expect(page).toHaveURL(rotaUrl);
      return pageBefore;
    }

    async function expectAbove(upper: Locator, lower: Locator) {
      await expect
        .poll(async () => {
          const upperBox = await upper.boundingBox();
          const lowerBox = await lower.boundingBox();
          if (!upperBox || !lowerBox) return false;
          return upperBox.y + upperBox.height <= lowerBox.y;
        })
        .toBe(true);
    }

    function footer() {
      return dialog().locator('[data-slot="dialog-footer"]');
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
      await putVenueOnPlan(venue.id, plan.preview);
      await addDepartment(owner, venue.id, { name: 'Kitchen', currentDepartmentName: 'Bar' });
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

    test.describe('when a form dialog is open on top of another', () => {
      test.beforeEach(async () => {
        await reachTheRotaByLinks();
        await addShiftButton().click();
        await dialog().getByLabel('Start').selectOption('09:00');
        await dialog().getByLabel('Role').selectOption({ label: 'New Role…' });
        await expect(page.getByRole('dialog', { name: 'New Role' })).toBeVisible();
        await page.goBack();
      });

      test('Back closes only the one on top', async () => {
        await expect(page.getByRole('dialog', { name: 'New Role' })).toBeHidden();
        await expect(page.getByRole('dialog', { name: 'Add a Shift' })).toBeVisible();
      });

      test('Back keeps what was typed in the one underneath', async () => {
        await expect(page.getByRole('dialog', { name: 'Add a Shift' }).getByLabel('Start')).toHaveValue('09:00');
      });
    });

    test.describe('when a small confirmation is open on top of a form dialog', () => {
      test.beforeEach(async () => {
        await reachTheRotaByLinks();
        await editShiftButton().click();
        await page.getByRole('button', { name: 'Delete Shift' }).click();
        await expect(page.getByRole('alertdialog', { name: 'Delete this Shift?' })).toBeVisible();
        await page.goBack();
      });

      test('Back closes the confirmation', async () => {
        await expect(page.getByRole('alertdialog')).toBeHidden();
      });

      test('Back leaves the form dialog open and the Shift in place', async () => {
        await expect(page.getByRole('dialog', { name: 'Edit Shift' })).toBeVisible();
      });
    });

    test.describe('when the screen is short, as with the keyboard open', () => {
      test.beforeEach(async () => {
        await openAddShift();
        await setScreen({ width, height: keyboardOpenHeight });
        await expect.poll(async () => (await dialog().boundingBox())?.height).toBe(keyboardOpenHeight);
      });

      test.afterEach(async () => {
        await setScreen({ width, height: phoneHeight });
      });

      test('a field the Owner taps into stays above the buttons', async () => {
        await dialog().getByLabel('End').focus();
        await page.keyboard.press('Tab');
        await page.keyboard.press('Tab');
        await expect(dialog().getByLabel('Notes (optional)')).toBeFocused();
        await expectAbove(dialog().getByLabel('Notes (optional)'), footer());
      });

      test('the first field with an error stays above the buttons', async () => {
        await dialog().getByRole('button', { name: 'Add Shift' }).click();
        await expectAbove(dialog().locator('[aria-invalid="true"]').first(), footer());
      });
    });

    test.describe('when the screen is very short', () => {
      test.beforeEach(async () => {
        await page.goto(`/venues/${venue.id}`);
        await page.getByRole('tab', { name: 'Settings' }).click();
        await page.getByRole('button', { name: 'Manage Roles' }).click();
        await expect(dialog()).toBeVisible();
        await setScreen({ width, height: 240 });
      });

      test.afterEach(async () => {
        await setScreen({ width, height: phoneHeight });
      });

      test('a dialog with no buttons leaves space under its last line', async () => {
        await expect
          .poll(async () => {
            await dialog().evaluate((element) => {
              for (const child of element.querySelectorAll('div')) {
                if (getComputedStyle(child).overflowY === 'auto') child.scrollTop = child.scrollHeight;
              }
            });
            const last = await dialog().getByText('1 of 50 Roles').boundingBox();
            const box = await dialog().boundingBox();
            return (box?.y ?? 0) + (box?.height ?? 0) - ((last?.y ?? 0) + (last?.height ?? 0));
          })
          .toBeGreaterThanOrEqual(12);
      });
    });

    test.describe('when the API cannot be reached while a form dialog is open', () => {
      function apiMessage() {
        return dialog()
          .getByRole('alert')
          .filter({ has: page.getByRole('button', { name: 'Try again now' }) });
      }

      test.beforeEach(async () => {
        await openAddShift();
        await dialog().getByLabel('Start').selectOption('09:00');
        await dialog().getByLabel('End').selectOption('12:00');
        await page.route(
          (url) => url.pathname.startsWith('/api/'),
          (route) => route.abort('connectionrefused'),
        );
        await dialog().getByRole('button', { name: 'Add Shift' }).click();
      });

      test.afterEach(async () => {
        await page.unrouteAll({ behavior: 'ignoreErrors' });
      });

      test('shows the message inside the dialog', async () => {
        await expect(apiMessage()).toContainText("Can't reach Rota Ready. Trying again…");
      });

      test('keeps the buttons clear of the message', async () => {
        await expect(apiMessage()).toBeVisible();
        await expectAbove(footer().getByRole('button', { name: 'Cancel' }), apiMessage());
      });

      test('keeps the dialog open, so nothing typed is lost', async () => {
        await expect(apiMessage()).toBeVisible();
        await expect(dialog().getByLabel('Start')).toHaveValue('09:00');
      });

      test.describe('when it comes back', () => {
        test.beforeEach(async () => {
          await page.unrouteAll({ behavior: 'ignoreErrors' });
          await apiMessage().getByRole('button', { name: 'Try again now' }).click();
        });

        test('shows the Back online toast above the dialog', async () => {
          const toast = page.locator('[data-sonner-toast]').filter({ hasText: 'Back online' });
          await expect(toast).toBeVisible();
          const zIndexOf = (locator: Locator) =>
            locator.evaluate((element) => Number(getComputedStyle(element).zIndex));
          const layers = {
            toast: await zIndexOf(page.locator('[data-sonner-toaster]')),
            dialog: await zIndexOf(dialog()),
          };
          expect(layers.toast).toBeGreaterThan(layers.dialog);
        });
      });
    });

    test('the new Staff Member dialog on the Rota keeps its button pinned at the bottom', async () => {
      await page.goto(rotaUrl);
      await page.getByRole('button', { name: 'Add a new Staff Member' }).click();
      await expect(dialog()).toBeVisible();
      await expectFillsTheScreen();
      await expectAbove(dialog().getByLabel('Name'), footer().getByRole('button', { name: 'Add staff member' }));
      await expect
        .poll(async () => {
          const box = await footer().getByRole('button', { name: 'Add staff member' }).boundingBox();
          return (box?.y ?? 0) + (box?.height ?? 0);
        })
        .toBeGreaterThan(phoneHeight - 60);
    });

    test('a dialog whose buttons are not directly in a form still pins them at the bottom', async () => {
      await page.goto(`/venues/${venue.id}`);
      await page.getByRole('tab', { name: 'Settings' }).click();
      await page.getByRole('tab', { name: 'Kitchen' }).click();
      await page.getByRole('button', { name: 'Add a Shift Need on Friday' }).click();
      await expect(dialog()).toContainText('This Department has no Roles yet');
      await expect
        .poll(async () => {
          const box = await dialog().getByRole('button', { name: 'Cancel' }).boundingBox();
          return (box?.y ?? 0) + (box?.height ?? 0);
        })
        .toBeGreaterThan(phoneHeight - 60);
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
          pageBefore = await reachTheRotaByLinks();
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

test.describe('Dialogs on a Staff Link page opened straight from a text', () => {
  let owner: Owner;
  let staffLink: string;
  let weekStart: string;
  let context: BrowserContext;
  let page: Page;

  function declineButton() {
    return page.getByRole('button', { name: `Decline your Shift on ${formatLocalDate(addDays(weekStart, 1))}` });
  }

  function dialog() {
    return page.getByRole('dialog');
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone: 'Europe/London' });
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
    const ownerPage = await openJourneyPage(browser);
    await logIn(ownerPage, owner, venueName);
    weekStart = addDays(await thisWeekShownTo(ownerPage, venue.id), 14);
    await ownerPage.close();
    await addShift(owner, venue, {
      staffMemberId: sam.id,
      date: addDays(weekStart, 1),
      startTime: '12:00',
      endTime: '18:00',
    });
    await publishWeek(owner, { venueId: venue.id, weekStart });
    staffLink = await staffLinkOf(owner, { venueId: venue.id, staffMemberId: sam.id });
  });

  test.afterAll(async () => {
    await owner.api.dispose();
  });

  const waysToClose = [
    { way: 'the Back button', close: () => page.goBack() },
    { way: 'Escape', close: () => page.keyboard.press('Escape') },
    { way: 'Close', close: () => dialog().getByRole('button', { name: 'Close' }).click() },
    { way: 'Cancel', close: () => dialog().getByRole('button', { name: 'Cancel' }).click() },
    { way: 'a sent answer', close: () => dialog().getByRole('button', { name: 'Decline Shift' }).click() },
  ];
  for (const { way, close } of waysToClose) {
    test.describe(`when the dialog is closed with ${way}`, () => {
      test.beforeEach(async ({ browser }) => {
        context = await browser.newContext(phoneOptions(browser));
        page = await context.newPage();
        await page.goto(staffLink);
        await declineButton().click();
        await expect(dialog()).toBeVisible();
        await close();
      });

      test.afterEach(async () => {
        await context.close();
      });

      test('closes it and stays on the page', async () => {
        await expect(dialog()).toBeHidden();
        expect(page.url()).toBe(staffLink);
      });

      test('sends the next Back out of the page, as before', async () => {
        await expect(dialog()).toBeHidden();
        await page.goBack();
        await expect(page).toHaveURL('about:blank');
      });
    });
  }
});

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
