import { expect, test, type Locator, type Page } from '@playwright/test';
import { addDays, formatLocalDate, plan, type Venue } from '@rota-ready/shared';
import { openJourneyPage, screenshotStep } from './journey-page';
import {
  addDepartment,
  addRole,
  addShift,
  addStaffMember,
  createVenue,
  logIn,
  putVenueOnPlan,
  setOpeningHours,
  signUpOwner,
  thisWeekShownTo,
  type Owner,
} from './seed';

const venueName = 'The Rose & Crown';
const phoneHeight = 844;
const keyboardOpenHeight = 420;

type Screen = { width: number; height: number };

async function settledBox(locator: Locator) {
  let previous = '';
  let box = { x: 0, y: 0, width: 0, height: 0 };
  await expect
    .poll(async () => {
      const next = await locator.boundingBox();
      if (!next) {
        return false;
      }
      const isSettled = JSON.stringify(next) === previous;
      previous = JSON.stringify(next);
      box = next;
      return isSettled;
    })
    .toBe(true);
  return box;
}

async function expectAbove(upper: Locator, lower: Locator) {
  await expect
    .poll(async () => {
      const upperBox = await upper.boundingBox();
      const lowerBox = await lower.boundingBox();
      if (!upperBox || !lowerBox) {
        return false;
      }
      return upperBox.y + upperBox.height <= lowerBox.y;
    })
    .toBe(true);
}

const zIndexOf = (locator: Locator) => locator.evaluate((element) => Number(getComputedStyle(element).zIndex));

for (const width of [360, 390]) {
  test.describe.serial(`Dialogs on a ${width} px wide phone`, () => {
    let page: Page;
    let owner: Owner;
    let venue: Venue;
    let thisWeek: string;
    let plannedWeek: string;
    let rotaUrl: string;
    let savedShifts = 0;
    const day = () => addDays(plannedWeek, 3 + savedShifts);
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
          if (!box) {
            return false;
          }
          return box.y >= 0 && box.y + box.height <= height && box.x + box.width <= width;
        })
        .toBe(true);
    }

    async function reachTheRotaByLinks() {
      await page.goto(`/venues/${venue.id}/rota/${thisWeek}`);
      await page.getByRole('link', { name: 'Next Week' }).click();
      await expect(page).toHaveURL(new RegExp(`/rota/${addDays(thisWeek, 7)}$`));
      const weekAfterThisWeek = addDays(thisWeek, 7);
      await expect(
        page.getByRole('heading', { name: `Week of ${formatLocalDate(weekAfterThisWeek, { withYear: true })}` }),
      ).toBeVisible();
      const pageBefore = page.url();
      await page.getByRole('link', { name: 'Next Week' }).click();
      await expect(page).toHaveURL(rotaUrl);
      return pageBefore;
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

    test.afterEach(async ({ browserName }, testInfo) => {
      await screenshotStep(page, { browserName, testInfo });
    });

    test.afterAll(async () => {
      await page.close();
      await owner.api.dispose();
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
                if (getComputedStyle(child).overflowY === 'auto') {
                  child.scrollTop = child.scrollHeight;
                }
              }
            });
            const last = await dialog().getByText('1 of 50 Roles').boundingBox();
            const box = await dialog().boundingBox();
            return (box?.y ?? 0) + (box?.height ?? 0) - ((last?.y ?? 0) + (last?.height ?? 0));
          })
          .toBeGreaterThanOrEqual(12);
      });
    });

    function apiMessage() {
      return dialog()
        .getByRole('alert')
        .filter({ has: page.getByRole('button', { name: 'Try again now' }) });
    }

    test.describe('when the API cannot be reached while a form dialog is open', () => {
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
          expect((await settledBox(toast)).y).toBeGreaterThanOrEqual(0);
          const layers = {
            toast: await zIndexOf(page.locator('[data-sonner-toaster]')),
            dialog: await zIndexOf(dialog()),
          };
          expect(layers.toast).toBeGreaterThan(layers.dialog);
        });
      });
    });

    test.describe('when a save fails with a message', () => {
      test.beforeEach(async () => {
        await openAddShift();
        await dialog().getByLabel('Start').selectOption('09:00');
        await dialog().getByLabel('End').selectOption('12:00');
        await page.route(
          (url) => url.pathname.includes('/shifts'),
          (route) =>
            route.request().method() === 'POST'
              ? route.fulfill({ status: 500, json: { code: 'internal' } })
              : route.fallback(),
        );
        await dialog().getByRole('button', { name: 'Add Shift' }).click();
      });

      test.afterEach(async () => {
        await page.unrouteAll({ behavior: 'ignoreErrors' });
      });

      test('shows the message wholly on screen, clear of the Close button, the title and the buttons', async () => {
        const toast = page.locator('[data-sonner-toast][data-type="error"]');
        await expect(toast).toBeVisible();
        const toastBox = await settledBox(toast);
        expect(toastBox.y).toBeGreaterThanOrEqual(0);
        expect(toastBox.y + toastBox.height).toBeLessThanOrEqual(phoneHeight);
        const closeBox = await dialog().getByRole('button', { name: 'Close' }).boundingBox();
        const titleBox = await dialog().getByRole('heading', { name: 'Add a Shift' }).boundingBox();
        const submitBox = await dialog().getByRole('button', { name: 'Add Shift' }).boundingBox();
        const cancelBox = await footer().getByRole('button', { name: 'Cancel' }).boundingBox();
        expect(closeBox).not.toBeNull();
        expect(titleBox).not.toBeNull();
        expect(submitBox).not.toBeNull();
        expect(cancelBox).not.toBeNull();
        const toastTop = toastBox.y;
        const toastBottom = toastBox.y + toastBox.height;
        expect(toastTop).toBeGreaterThanOrEqual((closeBox?.y ?? 0) + (closeBox?.height ?? 0));
        expect(toastTop).toBeGreaterThanOrEqual((titleBox?.y ?? 0) + (titleBox?.height ?? 0));
        expect(toastBottom).toBeLessThanOrEqual(Math.min(submitBox?.y ?? 0, cancelBox?.y ?? 0));
      });

      test('lets the person tap the button again straight away', async () => {
        await expect(page.locator('[data-sonner-toast][data-type="error"]')).toBeVisible();
        await dialog().getByRole('button', { name: 'Add Shift' }).click({ timeout: 2000 });
        await expect(page.locator('[data-sonner-toast][data-type="error"]')).toHaveCount(2);
      });
    });

    test('the new Staff Member dialog on the Rota keeps its button pinned at the bottom', async () => {
      await page.goto(rotaUrl);
      await page.getByRole('button', { name: 'More' }).click();
      await page.getByRole('menuitem', { name: 'Add a row' }).click();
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

    test.describe('when the page is scrolled down and a dialog is closed with the Back button', () => {
      let scrolledTo: number;

      test.beforeEach(async () => {
        await reachTheRotaByLinks();
        await expect(addShiftButton()).toBeVisible();
        await page.evaluate(() => window.scrollTo(0, 300));
        await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
        await addShiftButton().click();
        await expect(dialog()).toBeVisible();
        scrolledTo = await page.evaluate(() => window.scrollY);
        await page.evaluate(() => {
          const seen: { popstates: number } = { popstates: 0 };
          Object.assign(globalThis, { seenAfterBack: seen });
          addEventListener('popstate', () => (seen.popstates += 1));
        });
        await page.goBack();
        await expect(dialog()).toBeHidden();
        await expect
          .poll(() =>
            page.evaluate(
              () => (globalThis as unknown as { seenAfterBack: { popstates: number } }).seenAfterBack.popstates,
            ),
          )
          .toBeGreaterThanOrEqual(2);
        await page.evaluate(
          () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
        );
      });

      test('keeps the page where it was', async () => {
        expect(scrolledTo).toBeGreaterThan(0);
        expect(await page.evaluate(() => window.scrollY)).toBe(scrolledTo);
      });
    });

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
          await page.evaluate(() => {
            Object.assign(globalThis, { popstates: 0 });
            addEventListener('popstate', () =>
              Object.assign(globalThis, { popstates: (globalThis as unknown as { popstates: number }).popstates + 1 }),
            );
          });
          await close();
        });

        test('closes it and stays on the Rota', async () => {
          await expect(dialog()).toBeHidden();
          expect(new URL(page.url()).pathname).toBe(rotaUrl);
        });

        test('sends the next Back to the page before the Rota', async () => {
          await expect
            .poll(() => page.evaluate(() => (globalThis as unknown as { popstates: number }).popstates))
            .toBeGreaterThanOrEqual(way === 'the Back button' ? 2 : 0);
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
