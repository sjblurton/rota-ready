import { expect, test, type BrowserContext, type Locator, type Page } from '@playwright/test';
import { addDays, formatLocalDate } from '@rota-ready/shared';
import { openPageIn, pickTime, screenshotStep } from './journey-page';
import { resizeWindow } from './resize-window';
import {
  addRole,
  addShift,
  addStaffMember,
  addUnavailableEveryWeek,
  createVenue,
  logIn,
  signUpOwner,
  thisWeekShownTo,
  type Owner,
} from './seed';

const timeZone = 'Europe/London';
const phone390 = { width: 390, height: 844 };
const phone360 = { width: 360, height: 800 };
const shortName = 'Kit Morgan';
const longName = 'Alexandrina Montgomery-Fitzgerald';

async function boxOf(locator: Locator) {
  const box = await locator.boundingBox();
  if (!box) {
    throw new Error('Not on the screen');
  }
  return box;
}

async function expectSideBySide(left: Locator, right: Locator) {
  const [first, second] = [await boxOf(left), await boxOf(right)];
  expect(second.y).toBe(first.y);
  expect(second.x).toBeGreaterThan(first.x + first.width);
}

test.describe.serial('The Shift forms on a phone', () => {
  let context: BrowserContext;
  let page: Page;
  let owner: Owner;
  let week: string;
  let venueId: string;

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: 'The Fitting Room', timeZone });
    venueId = venue.id;
    const role = await addRole(owner, { venueId, name: 'Chef' });
    const kit = await addStaffMember(owner, venueId, { name: shortName, roleId: role.id });
    await addStaffMember(owner, venueId, { name: longName, roleId: role.id });
    context = await browser.newContext({ viewport: phone390, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
    page = await openPageIn(context);
    await logIn(page, owner, 'The Fitting Room');
    week = addDays(await thisWeekShownTo(page, venueId), 7);
    await addUnavailableEveryWeek(owner, {
      venueId,
      staffMemberId: kit.id,
      entry: { days: 'every_day', time: 'after', startsAt: '22:00' },
    });
    await addShift(
      owner,
      { id: venueId, timeZone },
      { staffMemberId: kit.id, date: week, startTime: '11:00', endTime: '15:00' },
    );
  });

  test.afterAll(async () => {
    await context.close();
    await owner.api.dispose();
  });

  const editShift = () => page.getByRole('dialog', { name: 'Edit Shift' });
  const addShiftDialog = () => page.getByRole('dialog', { name: 'Add a Shift' });

  async function openEditShift() {
    await page.goto(`/venues/${venueId}/rota/${week}`);
    await page
      .getByRole('button', { name: new RegExp(`^Edit ${shortName}'s Shift on ${formatLocalDate(week)}`) })
      .click();
    await expect(editShift()).toBeVisible();
  }

  for (const phone of [phone390, phone360]) {
    test(`puts the pairs side by side and the buttons on two rows at ${phone.width} px`, async ({
      browserName,
    }, testInfo) => {
      await resizeWindow(page, phone);
      await openEditShift();
      const edit = editShift();
      await expectSideBySide(edit.getByLabel('Staff Member'), edit.getByLabel('Day', { exact: true }));
      const end = edit.getByRole('group', { name: 'End', exact: true });
      await expectSideBySide(edit.getByRole('group', { name: 'Start', exact: true }), end);
      await expect(end).toBeInViewport({ ratio: 1 });
      const another = await boxOf(edit.getByRole('button', { name: 'Add another Shift' }));
      const remove = edit.getByRole('button', { name: 'Delete Shift' });
      const save = edit.getByRole('button', { name: 'Save changes' });
      await expectSideBySide(remove, save);
      expect(another.width).toBeGreaterThan(phone.width - 40);
      expect(another.y + another.height).toBeLessThan((await boxOf(save)).y);
      expect(await boxOf(edit.getByRole('checkbox', { name: 'Until close' }))).toMatchObject({ width: 24, height: 24 });
      expect((await boxOf(edit.getByLabel('Notes (optional)'))).height).toBe(92);
      await screenshotStep(page, { browserName, testInfo, name: `edit-${phone.width}`, viewportOnly: true });
      await page.keyboard.press('Escape');
    });
  }

  test('puts Day under Staff Member when the chosen name is too long for half the width', async ({
    browserName,
  }, testInfo) => {
    await openEditShift();
    const edit = editShift();
    const person = edit.getByLabel('Staff Member');
    await person.selectOption({ label: longName });
    const [name, day] = [await boxOf(person), await boxOf(edit.getByLabel('Day', { exact: true }))];
    expect(day.y).toBeGreaterThan(name.y + name.height);
    expect(name.x + name.width).toBeLessThanOrEqual(phone360.width);
    await screenshotStep(page, { browserName, testInfo, name: 'edit-long-name', viewportOnly: true });
    await page.keyboard.press('Escape');
    await page.getByRole('alertdialog').getByRole('button', { name: 'Discard changes' }).click();
  });

  test('stacks Start and End when the text is made larger', async ({ browserName }, testInfo) => {
    await openEditShift();
    await page.addStyleTag({ content: 'html { font-size: 24px }' });
    const edit = editShift();
    const start = await boxOf(edit.getByRole('group', { name: 'Start', exact: true }));
    const end = await boxOf(edit.getByRole('group', { name: 'End', exact: true }));
    expect(end.y).toBeGreaterThan(start.y + start.height);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(phone360.width);
    await screenshotStep(page, { browserName, testInfo, name: 'edit-larger-text', viewportOnly: true });
    await page.keyboard.press('Escape');
  });

  test('says Unavailable and Already working once, under the days, in Add another Shift', async ({
    browserName,
  }, testInfo) => {
    await resizeWindow(page, phone390);
    await openEditShift();
    await editShift().getByRole('button', { name: 'Add another Shift' }).click();
    const add = addShiftDialog();
    const unavailable = add
      .getByText(/Unavailable (from|after)|is Unavailable/)
      .and(add.locator(':not([role="status"])'));
    await expect(unavailable).toHaveText(['Unavailable from 22:00']);
    const working = add.getByText('Already working 11:00 to 15:00');
    const days = await boxOf(add.getByRole('group', { name: 'Days' }));
    expect((await boxOf(unavailable)).y).toBeGreaterThan(days.y);
    expect((await boxOf(unavailable)).y).toBeLessThan((await boxOf(working)).y);
    expect((await boxOf(working)).y).toBeLessThan((await boxOf(add.getByLabel('Notes (optional)'))).y);
    await screenshotStep(page, { browserName, testInfo, name: 'add-another', viewportOnly: true });
    await pickTime(add, 'Start', '20:00');
    await pickTime(add, 'End', '23:00');
    await add.locator('[data-shift-warnings]').getByRole('button', { expanded: false }).click();
    await expect(unavailable).toHaveText([/Kit Morgan is Unavailable after 22:00/]);
    expect((await boxOf(unavailable)).y).toBeLessThan((await boxOf(add.getByLabel('Notes (optional)'))).y);
    await screenshotStep(page, { browserName, testInfo, name: 'add-another-clash', viewportOnly: true });
    await page.keyboard.press('Escape');
    await page.getByRole('alertdialog').getByRole('button', { name: 'Discard changes' }).click();
  });

  test('puts From and Until side by side in Add every week', async ({ browserName }, testInfo) => {
    await page.goto(`/venues/${venueId}/staff`);
    await page.getByRole('button', { name: shortName }).click();
    const form = (title: string) => page.getByRole('dialog', { name: title, exact: true });
    await form(shortName)
      .getByRole('button', { name: /^Unavailable/ })
      .click();
    await form('Unavailable')
      .getByRole('button', { name: /^Every week/ })
      .click();
    await form('Every week').getByRole('button', { name: 'Add every week' }).click();
    const add = form('Add every week');
    await add.getByLabel('Time').selectOption({ label: 'Between two times' });
    await expectSideBySide(
      add.getByRole('group', { name: 'From', exact: true }),
      add.getByRole('group', { name: 'Until', exact: true }),
    );
    await screenshotStep(page, { browserName, testInfo, name: 'from-until', viewportOnly: true });
  });

  test('keeps the footer of the layout it opened with when the window is resized', async ({
    browser,
    browserName,
  }, testInfo) => {
    const computer = await browser.newContext({ viewport: { width: 1100, height: 800 }, reducedMotion: 'reduce' });
    const desk = await openPageIn(computer);
    await logIn(desk, owner, 'The Fitting Room');
    await desk.goto(`/venues/${venueId}/rota/${week}`);
    const shift = desk.getByRole('button', {
      name: new RegExp(`^Edit ${shortName}'s Shift on ${formatLocalDate(week)}`),
    });
    const edit = desk.getByRole('dialog', { name: 'Edit Shift' });
    const another = edit.getByRole('button', { name: 'Add another Shift' });
    const save = edit.getByRole('button', { name: 'Save changes' });

    await shift.click();
    await resizeWindow(desk, { width: 800, height: 800 });
    const dialog = await boxOf(edit);
    for (const name of ['Add another Shift', 'Delete Shift', 'Cancel', 'Save changes']) {
      const button = await boxOf(edit.getByRole('button', { name }));
      expect(button.x, name).toBeGreaterThanOrEqual(dialog.x);
      expect(button.x + button.width, name).toBeLessThanOrEqual(dialog.x + dialog.width);
    }
    await screenshotStep(desk, { browserName, testInfo, name: 'narrowed', viewportOnly: true });

    await desk.keyboard.press('Escape');
    await expect(edit).toBeHidden();
    await expect(desk.locator(':root[data-layout="phone"]')).toBeAttached();
    await shift.click();
    await resizeWindow(desk, { width: 1100, height: 800 });
    expect((await boxOf(another)).y + (await boxOf(another)).height).toBeLessThan((await boxOf(save)).y);
    await computer.close();
  });
});
