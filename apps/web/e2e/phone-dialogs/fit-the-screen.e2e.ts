import { expect, test, type Page } from '@playwright/test';
import { addDays } from '@rota-ready/shared';
import { openJourneyPage } from '../journey-page';
import { addRole, addStaffMember, createVenue, logIn, signUpOwner, thisWeekShownTo, type Owner } from '../seed';
import { onAPhone, phoneWidths, venueName, expectAbove, phoneHeight, settledBox } from './setup';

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
      await phone.page.keyboard.press('Escape');
      await editShiftButton().click();
      await expect(dialog()).toBeVisible();
      await expectFillsTheScreen();
    });

    test('Manage Roles, a list, fills the screen', async () => {
      await phone.page.goto(`/venues/${phone.venue.id}`);
      await phone.page.getByRole('tab', { name: 'Settings' }).click();
      await phone.page.getByRole('button', { name: 'Manage Roles' }).click();
      await expect(dialog()).toBeVisible();
      await expectFillsTheScreen();
    });

    test('the Publish confirmation stays a small centred box with Cancel and Publish side by side', async () => {
      await phone.page.goto(phone.rotaUrl);
      await phone.page.getByRole('button', { name: 'Publish' }).click();
      const confirmation = phone.page.getByRole('alertdialog');
      await expect(confirmation).toBeVisible();
      const box = await settledBox(confirmation);
      expect(box.width).toBeLessThanOrEqual(340);
      expect(box.y).toBeGreaterThan(0);
      expect(box.y + box.height).toBeLessThan(phoneHeight);
      const cancel = await confirmation.getByRole('button', { name: 'Cancel' }).boundingBox();
      const publish = await confirmation.getByRole('button', { name: 'Publish' }).boundingBox();
      expect(cancel?.y).toBe(publish?.y);
      expect(cancel?.x).toBeLessThan(publish?.x ?? 0);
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
      await phone.page.getByRole('menuitem', { name: 'Add a row' }).click();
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
      await phone.page.getByRole('tab', { name: 'Kitchen' }).click();
      await phone.page.getByRole('button', { name: 'Add a Shift Need on Friday' }).click();
      await expect(dialog()).toContainText('This Department has no Roles yet');
      await expect
        .poll(async () => {
          const box = await dialog().getByRole('button', { name: 'Cancel' }).boundingBox();
          return (box?.y ?? 0) + (box?.height ?? 0);
        })
        .toBeGreaterThan(phoneHeight - 60);
      await dialog().getByRole('button', { name: 'Cancel' }).click();
      await expect(dialog()).toBeHidden();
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
