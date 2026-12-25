import { expect, test, type Page } from '@playwright/test';
import { addDays } from '@rota-ready/shared';
import { openJourneyPage, screenshotStep } from '../journey-page';
import {
  addRole,
  addShift,
  addStaffMember,
  createVenue,
  logIn,
  signUpOwner,
  thisWeekShownTo,
  type Owner,
} from '../seed';
import { onAPhone, phoneWidths, venueName, expectAbove, phoneHeight } from './setup';
import { resizeWindow } from '../resize-window';

for (const width of phoneWidths) {
  test.describe.serial(`Dialogs on a ${width} px wide phone fill the screen`, () => {
    const phone = onAPhone(width);
    const {
      addShiftButton,
      editShiftButton,
      dialog,
      footer,
      expectFillsTheScreen,
      expectInsideTheScreen,
      openAddShift,
    } = phone;

    test('Add Shift fills the screen, with its title and the back arrow at the top and its buttons at the bottom', async () => {
      await openAddShift();
      await expectFillsTheScreen();
      await expectInsideTheScreen(dialog().getByRole('heading', { name: 'Add a Shift' }), phoneHeight);
      await expectInsideTheScreen(dialog().getByRole('button', { name: 'Back' }), phoneHeight);
      const back = await dialog().getByRole('button', { name: 'Back' }).boundingBox();
      expect(back?.x).toBeLessThan(16);
      expect(back?.y).toBeLessThan(16);
      const save = await dialog().getByRole('button', { name: 'Add Shift' }).boundingBox();
      expect(save?.y).toBeGreaterThan(phoneHeight / 2);
      await expect(dialog().getByRole('button', { name: 'Back' })).toBeVisible();
    });

    test('Edit Shift fills the screen', async () => {
      await phone.page.keyboard.press('Escape');
      await editShiftButton().click();
      await expect(dialog()).toBeVisible();
      await expectFillsTheScreen();
    });

    test('Roles, a list, and a Role page fill the screen', async () => {
      await phone.page.goto(`/venues/${phone.venue.id}`);
      await phone.page.getByRole('tab', { name: 'Settings' }).click();
      await phone.page
        .getByRole('list', { name: 'Settings' })
        .getByRole('button', { name: /^Roles/ })
        .click();
      await expect(dialog()).toBeVisible();
      await expectFillsTheScreen();
      await dialog().getByRole('button', { name: 'Floor' }).click();
      await expect(dialog()).toContainText('New name for Floor');
      await expectFillsTheScreen();
    });

    test('the Publish confirmation stays small', async () => {
      await phone.page.goto(phone.rotaUrl);
      await phone.page.getByRole('button', { name: 'Publish' }).click();
      const confirmation = phone.page.getByRole('alertdialog');
      await expect(confirmation).toBeVisible();
      const box = await confirmation.boundingBox();
      expect(box?.height).toBeLessThan(phoneHeight * 0.75);
      expect(box?.y).toBeGreaterThan(0);
      await confirmation.getByRole('button', { name: 'Cancel' }).click();
    });

    test('puts focus inside the dialog, and back on the button that opened it', async () => {
      await openAddShift();
      await expect(dialog().locator(':focus')).toHaveCount(1);
      await phone.page.keyboard.press('Escape');
      await expect(dialog()).toBeHidden();
      await expect(addShiftButton()).toBeFocused();
    });

    test('the new Staff Member dialog on the Rota keeps its button pinned at the bottom', async () => {
      await phone.page.goto(phone.rotaUrl);
      await phone.page.getByRole('button', { name: 'More' }).click();
      await phone.page.getByRole('button', { name: 'Add someone to the Rota' }).click();
      await phone.page.getByRole('button', { name: 'Add a new Staff Member' }).click();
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
      await phone.page.goto(`/venues/${phone.venue.id}`);
      await phone.page.getByRole('tab', { name: 'Settings' }).click();
      await phone.page
        .getByRole('list', { name: 'Settings' })
        .getByRole('button', { name: /^Departments/ })
        .click();
      await expect(dialog()).toContainText('Kitchen');
      await expect
        .poll(async () => {
          const box = await footer().getByRole('button', { name: 'Add a Department' }).boundingBox();
          return (box?.y ?? 0) + (box?.height ?? 0);
        })
        .toBeGreaterThan(phoneHeight - 60);
    });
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
    await resizeWindow(page, { width: 1280, height: 800 });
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

test.describe('Edit Shift on a tablet', () => {
  const tablet = { width: 800, height: 1000 };
  const fullScreen = { x: 0, y: 0, ...tablet };
  let page: Page;
  let owner: Owner;

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone: 'Europe/London' });
    const floor = await addRole(owner, { venueId: venue.id, name: 'Floor' });
    const sam = await addStaffMember(owner, venue.id, { name: 'Sam Jones', roleId: floor.id });
    page = await openJourneyPage(browser);
    await logIn(page, owner, venueName);
    await resizeWindow(page, tablet);
    const week = addDays(await thisWeekShownTo(page, venue.id), 14);
    await addShift(owner, venue, { staffMemberId: sam.id, date: week, startTime: '12:00', endTime: '18:00' });
    await page.goto(`/venues/${venue.id}/rota/${week}`);
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test('fills the screen, as New Role over it does', async ({ browserName }, testInfo) => {
    await page.getByRole('button', { name: /^Edit Sam Jones's Shift/ }).click();
    const edit = page.getByRole('dialog', { name: 'Edit Shift' });
    await expect.poll(() => edit.boundingBox()).toEqual(fullScreen);
    await screenshotStep(page, { browserName, testInfo, name: 'edit-shift' });
    await edit.getByLabel('Role', { exact: true }).selectOption({ label: 'New Role…' });
    const newRole = page.getByRole('dialog', { name: 'New Role' });
    await expect.poll(() => newRole.boundingBox()).toEqual(fullScreen);
    await screenshotStep(page, { browserName, testInfo, name: 'new-role' });
    await newRole.getByRole('button', { name: 'Back' }).click();
    await expect(newRole).toBeHidden();
    await expect.poll(() => edit.boundingBox()).toEqual(fullScreen);
  });
});
