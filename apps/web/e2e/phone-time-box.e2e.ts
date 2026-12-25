import { addDays, formatLocalDate } from '@rota-ready/shared';
import { expect, test, type BrowserContext, type Locator, type Page } from '@playwright/test';
import { expectTime, openPageIn, pickTime, screenshotCloseUp, screenshotStep } from './journey-page';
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
import { resizeWindow } from './resize-window';

const venueName = 'The Mill';
const staffName = 'Sam Early';
const phone390 = { width: 390, height: 844 };
const phone360 = { width: 360, height: 740 };
const computer = { width: 1280, height: 800 };

async function gapsBesideColon(box: Locator) {
  const png = await box.screenshot({ scale: 'css', animations: 'disabled' });
  return box.evaluate(async (element, source) => {
    const image = new Image();
    image.src = `data:image/png;base64,${source}`;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext('2d') as CanvasRenderingContext2D;
    context.drawImage(image, 0, 0);
    const clearOfBorder = 6;
    const { data, width, height } = context.getImageData(
      clearOfBorder,
      clearOfBorder,
      image.width - 2 * clearOfBorder,
      image.height - 2 * clearOfBorder,
    );
    const inked = Array.from({ length: width }, (_, x) => x).filter((x) =>
      Array.from({ length: height }, (_, y) => (y * width + x) * 4).some((pixel) => (data[pixel] ?? 255) < 200),
    );
    const colon = (element.querySelector(':scope > [aria-hidden]') as Element).getBoundingClientRect();
    const left = colon.left - element.getBoundingClientRect().left - clearOfBorder;
    const right = left + colon.width;
    const colonInk = inked.filter((x) => x >= Math.floor(left) && x < Math.ceil(right));
    return {
      before: Math.min(...colonInk) - Math.max(...inked.filter((x) => x < Math.floor(left))),
      after: Math.min(...inked.filter((x) => x >= Math.ceil(right))) - Math.max(...colonInk),
    };
  }, png.toString('base64'));
}

async function expectColonCentred(box: Locator) {
  const { before, after } = await gapsBesideColon(box);
  expect(Math.abs(before - after)).toBeLessThanOrEqual(5);
}

test.describe.serial('Picking a Shift’s times by hour and minutes on a phone', () => {
  let context: BrowserContext;
  let page: Page;
  let owner: Owner;
  let venueId: string;
  let week: string;

  async function openAddShift(offset = 0) {
    await page.goto(`/venues/${venueId}/rota/${week}`);
    const day = formatLocalDate(addDays(week, offset));
    await page.getByRole('button', { name: new RegExp(`^Add Shift for ${staffName}, ${day}`) }).click();
    const dialog = page.getByRole('dialog', { name: 'Add a Shift' });
    await expect(dialog).toBeVisible();
    return dialog;
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone: 'Europe/London' });
    venueId = venue.id;
    const role = await addRole(owner, { venueId, name: 'Cook' });
    const staffMember = await addStaffMember(owner, venueId, { name: staffName, roleId: role.id });
    context = await browser.newContext({ viewport: phone390, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
    page = await openPageIn(context);
    await logIn(page, owner, venueName);
    week = addDays(await thisWeekShownTo(page, venueId), 7);
    await addShift(
      owner,
      { id: venueId, timeZone: 'Europe/London' },
      { staffMemberId: staffMember.id, date: addDays(week, 1), startTime: '08:00', endTime: '12:00' },
    );
  });

  test.afterAll(async () => {
    await context.close();
    await owner.api.dispose();
  });

  test('opens with nothing chosen, the minutes waiting on an hour', async ({ browserName }, testInfo) => {
    const dialog = await openAddShift();
    await expect(dialog.getByLabel('Start hour')).toHaveValue('');
    await expect(dialog.getByLabel('Start minutes')).toBeDisabled();
    await expect(dialog.getByLabel('End hour')).toHaveValue('');
    await screenshotCloseUp(dialog.getByRole('group', { name: 'Start' }), {
      name: 'start-time',
      browserName,
      testInfo,
    });
    await screenshotStep(page, { browserName, testInfo });
  });

  test('lists the hours 00 to 23 for Start, and the minutes 00, 15, 30, 45', async () => {
    const dialog = await openAddShift();
    await expect(dialog.getByLabel('Start hour').getByRole('option')).toHaveText([
      '--',
      ...Array.from({ length: 24 }, (_, hour) => String(hour).padStart(2, '0')),
    ]);
    await expect(dialog.getByLabel('End hour').getByRole('option')).toHaveText([
      '--',
      ...Array.from({ length: 24 }, (_, hour) => String(hour).padStart(2, '0')),
    ]);
    await dialog.getByLabel('Start hour').selectOption('09');
    await expect(dialog.getByLabel('Start minutes').getByRole('option')).toHaveText(['00', '15', '30', '45']);
  });

  test('lists End from Start’s hour on past midnight, naming the hours of the next day', async ({
    browserName,
  }, testInfo) => {
    const dialog = await openAddShift();
    await dialog.getByLabel('Start hour').selectOption('06');
    const options = dialog.getByLabel('End hour').getByRole('option');
    await expect(options).toHaveText([
      '--',
      ...Array.from({ length: 18 }, (_, index) => String(index + 6).padStart(2, '0')),
      ...Array.from({ length: 6 }, (_, hour) => `${String(hour).padStart(2, '0')} · next day`),
    ]);
    await dialog.getByLabel('End hour').selectOption('02');
    await expect(dialog.getByLabel('End hour').locator('option:checked')).toHaveText('02');
    await expect(dialog.getByText('next day', { exact: true })).toBeVisible();
    await screenshotCloseUp(dialog.getByRole('group', { name: 'End' }), {
      name: 'end-after-midnight',
      browserName,
      testInfo,
    });
  });

  test('offers the Start hour twice when Start is not on the hour: later quarters, then next-day ones', async () => {
    const dialog = await openAddShift();
    await pickTime(dialog, 'Start', '06:30');
    const endHour = dialog.getByLabel('End hour');
    const options = endHour.getByRole('option');
    await expect(options.nth(1)).toHaveText('06');
    await expect(options.last()).toHaveText('06 · next day');
    await endHour.selectOption('06');
    await expect(dialog.getByLabel('End minutes').locator('option[value="00"]')).toBeDisabled();
    await expect(dialog.getByLabel('End minutes').locator('option[value="30"]')).toBeDisabled();
    await expect(dialog.getByLabel('End minutes').locator('option[value="45"]')).toBeEnabled();
    await expectTime(dialog, 'End', '06:45');
    await expect(dialog.getByText('next day', { exact: true })).toHaveCount(0);
    await endHour.selectOption('06+');
    await expect(dialog.getByLabel('End minutes').locator('option[value="00"]')).toBeEnabled();
    await expect(dialog.getByLabel('End minutes').locator('option[value="15"]')).toBeEnabled();
    await expect(dialog.getByLabel('End minutes').locator('option[value="30"]')).toBeDisabled();
    await expect(dialog.getByLabel('End minutes').locator('option[value="45"]')).toBeDisabled();
    await expect(endHour).toHaveValue('06+');
    await expect(dialog.getByLabel('End minutes')).toHaveValue('00');
    await expect(dialog.getByText('next day', { exact: true })).toBeVisible();
    await expect(dialog.getByText('Shift length: 23 h 30 min')).toBeVisible();
  });

  test('names each select, and announces next day with End', async () => {
    const dialog = await openAddShift();
    for (const name of ['Start hour', 'Start minutes', 'End hour', 'End minutes']) {
      await expect(dialog.getByRole('combobox', { name })).toHaveCount(1);
    }
    await pickTime(dialog, 'Start', '20:00');
    await pickTime(dialog, 'End', '02:00');
    await expect(dialog.getByRole('combobox', { name: 'End hour' })).toHaveAccessibleDescription(/next day/);
    await expect(dialog.getByRole('combobox', { name: 'End minutes' })).toHaveAccessibleDescription(/next day/);
  });

  test('looks like the mock-up: no chevron, a 48 px box a tap fills, 20 px semibold digits', async () => {
    const dialog = await openAddShift();
    const box = dialog.getByRole('group', { name: 'Start' });
    expect((await box.boundingBox())?.height).toBeCloseTo(48, 0);
    for (const name of ['Start hour', 'Start minutes']) {
      expect((await dialog.getByLabel(name).boundingBox())?.height).toBeCloseTo(46, 0);
    }
    await expect(box.locator('[data-slot=native-select-icon]').first()).toBeHidden();
    const hour = dialog.getByLabel('Start hour');
    await expect(hour).toHaveCSS('font-size', '20px');
    await expect(hour).toHaveCSS('font-weight', '600');
    await expect(hour).toHaveCSS('font-variant-numeric', 'tabular-nums');
    await hour.focus();
    expect(await hour.evaluate((element) => getComputedStyle(element).boxShadow)).not.toMatch(/[1-9]\d*px/);
    await expect(box).toHaveCSS('box-shadow', /rgb/);
  });

  test('sits the numbers evenly either side of the colon, chosen or not, on a phone and a computer', async () => {
    const dialog = await openAddShift();
    const start = dialog.getByRole('group', { name: 'Start' });
    for (const viewport of [phone390, phone360, computer]) {
      await resizeWindow(page, viewport);
      await dialog.getByLabel('Start hour').selectOption('');
      await expectColonCentred(start);
      await pickTime(dialog, 'Start', '09:00');
      await expectColonCentred(start);
    }
    await resizeWindow(page, phone390);
  });

  test('picks a Shift on the hour with one choice of hour, and adds it', async () => {
    const dialog = await openAddShift(4);
    await dialog.getByLabel('Start hour').selectOption('09');
    await expectTime(dialog, 'Start', '09:00');
    await pickTime(dialog, 'End', '17:30');
    await expect(dialog.getByText('Shift length: 8 h 30 min')).toBeVisible();
    await dialog.getByRole('button', { name: 'Add Shift' }).click();
    await expect(dialog).toHaveCount(0);
    const day = formatLocalDate(addDays(week, 4));
    await expect(
      page.getByRole('button', { name: new RegExp(`^Edit ${staffName}'s Shift on ${day}, 09:00–17:30`) }),
    ).toBeVisible();
  });

  test('marks End hours that run into another Shift as overlapping it, and keeps them listed', async () => {
    await page.goto(`/venues/${venueId}/rota/${week}`);
    const tuesday = formatLocalDate(addDays(week, 1));
    await page.getByRole('button', { name: new RegExp(`^Edit ${staffName}'s Shift on ${tuesday}`) }).click();
    await page.getByRole('dialog', { name: 'Edit Shift' }).getByRole('button', { name: 'Add another' }).click();
    const dialog = page.getByRole('dialog', { name: 'Add a Shift' });
    await dialog.getByLabel('Start hour').selectOption('06');
    const nine = dialog.getByLabel('End hour').locator('option[value="09"]');
    await expect(nine).toHaveText('09 · overlaps a Shift');
    await expect(nine).toBeDisabled();
    await expect(dialog.getByLabel('End hour').locator('option[value="07"]')).toBeEnabled();
    await dialog.getByLabel('Start hour').selectOption('13');
    await expect(dialog.getByLabel('Start hour').locator('option[value="09"]')).toHaveText('09 · working');
  });

  test('says next day beside End only while End is before Start', async ({ browserName }, testInfo) => {
    const dialog = await openAddShift();
    await pickTime(dialog, 'Start', '20:00');
    await pickTime(dialog, 'End', '23:30');
    await expect(dialog.getByText('next day', { exact: true })).toHaveCount(0);
    await pickTime(dialog, 'End', '02:00');
    await expect(dialog.getByText('next day', { exact: true })).toBeVisible();
    await expect(dialog.getByText('Shift length: 6 h')).toBeVisible();
    await screenshotCloseUp(dialog.getByRole('group', { name: 'End' }), {
      name: 'end-next-day',
      browserName,
      testInfo,
    });
    await pickTime(dialog, 'End', '22:00');
    await expect(dialog.getByText('next day', { exact: true })).toHaveCount(0);
  });

  test('does not let End equal Start', async () => {
    const dialog = await openAddShift();
    await pickTime(dialog, 'Start', '09:00');
    await dialog.getByLabel('End hour').selectOption('09');
    await expect(dialog.getByLabel('End minutes').locator('option[value="00"]')).toBeDisabled();
    await expect(dialog.getByLabel('End minutes').locator('option[value="00"]')).toHaveText('00');
    await expectTime(dialog, 'End', '09:15');
  });

  test('takes the Owner to the End box when only Start is picked and Add Shift is tapped', async () => {
    const dialog = await openAddShift();
    await pickTime(dialog, 'Start', '09:00');
    await dialog.getByRole('button', { name: 'Add Shift' }).click();
    await expect(dialog.getByLabel('End hour')).toBeFocused();
    await expect(dialog.getByLabel('End hour')).toBeInViewport();
  });

  test('keeps the minutes when only the hour changes', async () => {
    const dialog = await openAddShift();
    await pickTime(dialog, 'Start', '10:45');
    await dialog.getByLabel('Start hour').selectOption('11');
    await expectTime(dialog, 'Start', '11:45');
  });

  test('opens Edit Shift at the Shift’s own times', async () => {
    await page.goto(`/venues/${venueId}/rota/${week}`);
    const tuesday = formatLocalDate(addDays(week, 1));
    await page.getByRole('button', { name: new RegExp(`^Edit ${staffName}'s Shift on ${tuesday}`) }).click();
    const dialog = page.getByRole('dialog', { name: 'Edit Shift' });
    await expectTime(dialog, 'Start', '08:00');
    await expectTime(dialog, 'End', '12:00');
  });
});
