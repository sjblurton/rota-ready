import { addDays, formatLocalDate } from '@rota-ready/shared';
import { expect, test, type Page } from '@playwright/test';
import {
  openJourneyPage,
  phoneOptions,
  pickTime,
  expectTime,
  screenshotStep,
  screenshotCloseUp,
  waitForAnimations,
} from './journey-page';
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

const venueName = 'The Fox';
const timeZone = 'Europe/London';

const devices = [
  { device: 'phone', closeButton: 'Back', addFormCloser: 'Back', weeksAhead: 1 },
  { device: 'computer', closeButton: 'Close', addFormCloser: 'Cancel', weeksAhead: 2 },
] as const;

for (const { device, closeButton, addFormCloser, weeksAhead } of devices) {
  test.describe.serial(`Leaving a Shift form on a ${device}`, () => {
    let page: Page;
    let owner: Owner;
    let week: string;

    const addForm = () => page.getByRole('dialog', { name: 'Add a Shift' });
    const editForm = () => page.getByRole('dialog', { name: 'Edit Shift' });
    const question = () => page.getByRole('alertdialog', { name: 'Leave without saving?' });
    const day = () => formatLocalDate(week);
    const editButton = (times: string) =>
      page.getByRole('button', { name: new RegExp(`^Edit Ana Ash's Shift on ${day()}, ${times}`) });

    async function keepEditing() {
      await question().getByRole('button', { name: 'Cancel' }).click();
      await expect(question()).toBeHidden();
    }

    async function discard() {
      await question().getByRole('button', { name: 'Discard changes' }).click();
      await expect(question()).toBeHidden();
    }

    test.beforeAll(async ({ browser, baseURL }) => {
      owner = await signUpOwner(baseURL);
      const venue = await createVenue(owner, { name: venueName, timeZone });
      const bar = await addRole(owner, { venueId: venue.id, name: 'Bartender' });
      const chef = await addRole(owner, { venueId: venue.id, name: 'Chef' });
      const ana = await addStaffMember(owner, venue.id, { name: 'Ana Ash', roleId: bar.id });
      await addStaffMember(owner, venue.id, { name: 'Ben Birch', roleId: chef.id });
      page = await openJourneyPage(browser, device === 'phone' ? phoneOptions(browser) : undefined);
      await logIn(page, owner, venueName);
      week = addDays(await thisWeekShownTo(page, venue.id), 7 * weeksAhead);
      const venueRef = { id: venue.id, timeZone };
      await addShift(owner, venueRef, { staffMemberId: ana.id, date: week, startTime: '09:00', endTime: '12:00' });
      for (let step = 1; step <= weeksAhead; step++) {
        await page.getByRole('link', { name: 'Next Week' }).click();
        await expect(page).toHaveURL(new RegExp(addDays(week, -7 * (weeksAhead - step))));
      }
    });

    test.afterEach(async ({ browserName }, testInfo) => {
      await screenshotStep(page, { browserName, testInfo, viewportOnly: true });
    });

    test.afterAll(async () => {
      await page.close();
      await owner.api.dispose();
    });

    test('closes an untouched Edit Shift without asking', async () => {
      await editButton('09:00–12:00').click();
      await page.keyboard.press('Escape');
      await expect(editForm()).toBeHidden();
      await expect(question()).toBeHidden();
    });

    test('closes without asking when the Staff Member is changed and changed back', async () => {
      await editButton('09:00–12:00').click();
      await editForm().getByLabel('Staff Member').selectOption({ label: 'Ben Birch' });
      await expect(editForm().getByLabel('Role', { exact: true }).locator('option:checked')).toHaveText('Chef (usual)');
      await editForm().getByLabel('Staff Member').selectOption({ label: 'Ana Ash' });
      await editForm().getByRole('button', { name: closeButton, exact: true }).click();
      await expect(editForm()).toBeHidden();
      await expect(question()).toBeHidden();
    });

    test(`asks on the ${closeButton} button, Escape and Back in Edit Shift, and keeps what was typed`, async ({
      browserName,
    }, testInfo) => {
      await editButton('09:00–12:00').click();
      await editForm().getByLabel('Notes (optional)').fill('Cellar first');
      await editForm().getByRole('button', { name: closeButton, exact: true }).click();
      await expect(question()).toBeVisible();
      await waitForAnimations(question());
      await screenshotStep(page, { browserName, testInfo, name: 'question', viewportOnly: true });
      await screenshotCloseUp(question(), { name: 'question', browserName, testInfo });
      await keepEditing();
      await page.keyboard.press('Escape');
      await keepEditing();
      await page.goBack();
      await expect(question()).toBeVisible();
      await page.goBack();
      await expect(question()).toBeHidden();
      await expect(editForm().getByLabel('Notes (optional)')).toHaveValue('Cellar first');
    });

    test('discards the change when the Owner says so', async () => {
      await page.keyboard.press('Escape');
      await discard();
      await expect(editForm()).toBeHidden();
      await expect(editButton('09:00–12:00')).toBeFocused();
      await editButton('09:00–12:00').click();
      await expect(editForm().getByLabel('Notes (optional)')).toHaveValue('');
      await page.keyboard.press('Escape');
      await expect(editForm()).toBeHidden();
    });

    if (device === 'computer') {
      test('asks on Cancel in Edit Shift', async () => {
        await editButton('09:00–12:00').click();
        await editForm().getByLabel('Notes (optional)').fill('Cellar first');
        await editForm().getByRole('button', { name: 'Cancel' }).click();
        await keepEditing();
        await expect(editForm().getByLabel('Notes (optional)')).toHaveValue('Cellar first');
        await editForm().getByRole('button', { name: 'Cancel' }).click();
        await discard();
        await expect(editForm()).toBeHidden();
      });
    }

    test('saves a changed Shift without asking', async () => {
      await editButton('09:00–12:00').click();
      await pickTime(editForm(), 'End', '13:00');
      await editForm().getByRole('button', { name: 'Save changes' }).click();
      await expect(editForm()).toBeHidden();
      await expect(question()).toBeHidden();
      await expect(editButton('09:00–13:00')).toBeVisible();
    });

    test('asks in Add another Shift once a time is picked', async () => {
      await editButton('09:00–13:00').click();
      await editForm().getByRole('button', { name: 'Add another Shift' }).click();
      await expect(question()).toBeHidden();
      await pickTime(addForm(), 'Start', '17:00');
      await page.goBack();
      await keepEditing();
      await expectTime(addForm(), 'Start', '17:00');
      await addForm().getByRole('button', { name: addFormCloser, exact: true }).click();
      await discard();
      await expect(addForm()).toBeHidden();
      await expect(editButton('09:00–13:00')).toBeFocused();
    });

    test('asks in Add a Shift, then adds the Shift without asking', async () => {
      await page.getByRole('button', { name: `Add Shift for Ben Birch, ${day()}` }).click();
      await page.keyboard.press('Escape');
      await expect(addForm()).toBeHidden();
      await expect(question()).toBeHidden();
      await page.getByRole('button', { name: `Add Shift for Ben Birch, ${day()}` }).click();
      await pickTime(addForm(), 'Start', '10:00');
      await page.keyboard.press('Escape');
      await discard();
      await expect(page.getByRole('button', { name: `Add Shift for Ben Birch, ${day()}` })).toBeFocused();
      await page.getByRole('button', { name: `Add Shift for Ben Birch, ${day()}` }).click();
      await pickTime(addForm(), 'Start', '10:00');
      await pickTime(addForm(), 'End', '14:00');
      await page.keyboard.press('Escape');
      await keepEditing();
      await addForm().getByRole('button', { name: 'Add Shift' }).click();
      await expect(addForm()).toBeHidden();
      await expect(question()).toBeHidden();
      await expect(page.getByRole('button', { name: `Edit Ben Birch's Shift on ${day()}, 10:00–14:00` })).toBeVisible();
    });

    test('asks once, in the form on top, when Edit Shift is opened from the day sheet', async () => {
      await page
        .getByRole('table', { name: 'Rota' })
        .getByRole('columnheader', { name: /^Mon / })
        .getByRole('button')
        .click();
      const daySheet = page.getByRole('dialog', { name: day() });
      await daySheet.getByRole('button', { name: /^Edit Ana Ash/ }).click();
      await editForm().getByLabel('Notes (optional)').fill('From the day');
      await page.goBack();
      await discard();
      await expect(editForm()).toBeHidden();
      await expect(daySheet).toBeVisible();
      await expect(daySheet.getByRole('button', { name: /^Edit Ana Ash/ })).toBeFocused();
      await page.keyboard.press('Escape');
      await expect(daySheet).toBeHidden();
    });

    test("asks once, in the form on top, when Edit Shift is opened from a person's week", async () => {
      await page
        .getByRole('table', { name: 'Rota' })
        .getByRole('button', { name: /^Ana Ash/ })
        .click();
      const panel = page.getByRole('dialog', { name: 'Ana Ash' });
      await panel.getByRole('button', { name: /^Edit Ana Ash/ }).click();
      await editForm().getByLabel('Notes (optional)').fill('From the person');
      await page.goBack();
      await discard();
      await expect(editForm()).toBeHidden();
      await expect(panel).toBeVisible();
      await expect(question()).toBeHidden();
      await expect(panel.getByRole('button', { name: /^Edit Ana Ash/ })).toBeFocused();
    });
  });
}
