import { addDays, formatLocalDate } from '@rota-ready/shared';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { openJourneyPage, phoneOptions, screenshotStep, waitForAnimations } from './journey-page';
import { resizeWindow } from './resize-window';
import {
  addRole,
  addShift,
  addStaffMember,
  addUnavailableEveryWeek,
  createVenue,
  logIn,
  setOpeningHours,
  signUpOwner,
  thisWeekShownTo,
  type Owner,
} from './seed';

const timeZone = 'Europe/London';
const venueName = 'The Wren';
const staffName = 'Jo Bloggs';
const everyDay = [1, 2, 3, 4, 5, 6, 7];

const sizes = [
  { size: 'a 320 by 640 phone', isPhone: true, width: 320, height: 640 },
  { size: 'a 360 by 640 phone', isPhone: true, width: 360, height: 640 },
  { size: 'a 390 by 664 phone', isPhone: true, width: 390, height: 664 },
  { size: 'a computer window 800 px tall', isPhone: false, width: 1280, height: 800 },
  { size: 'a computer window tall enough not to scroll', isPhone: false, width: 1280, height: 1400 },
];

const boxes = [
  {
    box: 'Add a Shift',
    save: 'Add Shift',
    opener: (page: Page, week: string) => {
      const day = formatLocalDate(addDays(week, 2));
      return page.getByRole('button', { name: new RegExp(`^Add Shift for ${staffName}, ${day}`) });
    },
    shownWhenReady: (form: Locator) => form.getByRole('button', { name: /^12:00 to 16:00/ }),
    beforeNotes: (form: Locator) => form.getByRole('group', { name: 'Days' }).getByRole('button').last(),
  },
  {
    box: 'Edit Shift',
    save: 'Save changes',
    opener: (page: Page) => page.getByRole('button', { name: new RegExp(`^Edit ${staffName}'s Shift`) }),
    shownWhenReady: (form: Locator) => form.getByLabel('Notes (optional)'),
    beforeNotes: (form: Locator) => form.getByRole('checkbox', { name: 'Until close' }),
  },
];

let owner: Owner;
let venueId: string;
let thisWeek: string;
let phone: Page;
let computer: Page;

test.beforeAll(async ({ browser, baseURL }) => {
  owner = await signUpOwner(baseURL);
  const venue = await createVenue(owner, { name: venueName, timeZone });
  venueId = venue.id;
  const chef = await addRole(owner, { venueId, name: 'Chef' });
  const jo = await addStaffMember(owner, venueId, { name: staffName, roleId: chef.id });
  await setOpeningHours(owner, venueId, { weekdays: everyDay, periods: [{ opensAt: '12:00', closesAt: '23:00' }] });
  phone = await openJourneyPage(browser, phoneOptions(browser));
  await logIn(phone, owner, venueName);
  computer = await openJourneyPage(browser);
  await logIn(computer, owner, venueName);
  thisWeek = await thisWeekShownTo(computer, venueId);
  const add = (date: string, times: { endTime: string; untilClose?: boolean }) =>
    addShift(owner, { id: venueId, timeZone }, { staffMemberId: jo.id, date, startTime: '12:00', ...times });
  await add(addDays(thisWeek, -14), { endTime: '', untilClose: true });
  await add(addDays(thisWeek, -7), { endTime: '16:00' });
  await add(addDays(thisWeek, 7), { endTime: '16:00' });
  const after = { days: 'every_day', time: 'after', startsAt: '17:00' } as const;
  await addUnavailableEveryWeek(owner, { venueId, staffMemberId: jo.id, entry: after });
});

test.afterAll(async () => {
  await phone.close();
  await computer.close();
  await owner.api.dispose();
});

for (const { size, isPhone, width, height } of sizes) {
  for (const { box, save, opener, shownWhenReady, beforeNotes } of boxes) {
    test.describe.serial(`when ${box} has two warnings in ${size}`, () => {
      let page: Page;
      let form: Locator;
      let line: Locator;
      let placesBefore: unknown;

      test.beforeAll(async () => {
        page = isPhone ? phone : computer;
        const week = addDays(thisWeek, -7);
        await page.goto(`/venues/${venueId}/rota/${week}`);
        await resizeWindow(page, { width, height });
        await opener(page, week).click();
        form = page.getByRole('dialog', { name: box });
        await expect(shownWhenReady(form)).toBeVisible();
        await waitForAnimations(form);
        await form.getByLabel('Start hour').selectOption('12');
        await form.getByRole('checkbox', { name: 'Until close' }).check();
        line = form.locator('[data-shift-warnings]').getByRole('button', { name: '2 warnings' });
        await expect(line).toBeVisible();
        placesBefore = [await boxOf(form.getByRole('button', { name: save })), await boxOf(line)];
      });

      test.afterEach(async ({ browserName }, testInfo) => {
        await screenshotStep(page, { browserName, testInfo, viewportOnly: true });
      });

      test('shows the whole line above the buttons without scrolling', async () => {
        await expect(line).toBeInViewport({ ratio: 1 });
        const saveButton = await boxOf(form.getByRole('button', { name: save }));
        const lineBox = await boxOf(line);
        expect(lineBox.y + lineBox.height).toBeLessThanOrEqual(saveButton.y);
      });

      test('keeps Notes above the line when Tab reaches it', async () => {
        await beforeNotes(form).focus();
        await page.keyboard.press('Tab');
        const notes = form.getByLabel('Notes (optional)');
        await expect(notes).toBeFocused();
        const notesBox = await boxOf(notes);
        expect(notesBox.y + notesBox.height).toBeLessThanOrEqual((await boxOf(line)).y);
      });

      test('lists every warning when the line is pressed', async () => {
        await line.click();
        const list = form.locator('[data-shift-warnings]').getByRole('list');
        await expect(list.getByRole('listitem')).toHaveCount(2);
        await expect(list).toBeInViewport({ ratio: 1 });
        expect((await boxOf(list)).y).toBeGreaterThan(height / 4);
      });

      test('opens without moving Save or the line', async () => {
        expect([await boxOf(form.getByRole('button', { name: save })), await boxOf(line)]).toEqual(placesBefore);
      });

      test('closes the list when focus goes back to a field', async () => {
        await form.getByLabel('Notes (optional)').focus();
        await expect(line).toHaveAttribute('aria-expanded', 'false');
      });
    });

    test.describe.serial(`when a warning comes and goes in ${box} in ${size}`, () => {
      let page: Page;
      let form: Locator;
      let placesBefore: unknown;

      test.beforeAll(async () => {
        page = isPhone ? phone : computer;
        const week = addDays(thisWeek, 7);
        await page.goto(`/venues/${venueId}/rota/${week}`);
        await resizeWindow(page, { width, height });
        await opener(page, week).click();
        form = page.getByRole('dialog', { name: box });
        await expect(shownWhenReady(form)).toBeVisible();
        await waitForAnimations(form);
        await form.getByLabel('Start hour').selectOption('12');
        await form.getByLabel('End hour').selectOption('16');
        await form.getByLabel('Notes (optional)').focus();
        placesBefore = [
          await boxOf(form.getByLabel('Notes (optional)')),
          await boxOf(form.getByRole('button', { name: save })),
        ];
      });

      test.afterEach(async ({ browserName }, testInfo) => {
        await screenshotStep(page, { browserName, testInfo, viewportOnly: true });
      });

      test('moves no field or button when it appears', async () => {
        await form.getByLabel('End hour').selectOption('19');
        await expect(form.locator('[data-shift-warnings]')).toBeVisible();
        const places = [
          await boxOf(form.getByLabel('Notes (optional)')),
          await boxOf(form.getByRole('button', { name: save })),
        ];
        expect(places).toEqual(placesBefore);
      });

      test('moves no field or button when it goes', async () => {
        await form.getByLabel('End hour').selectOption('16');
        await expect(form.locator('[data-shift-warnings]')).toHaveCount(0);
        const places = [
          await boxOf(form.getByLabel('Notes (optional)')),
          await boxOf(form.getByRole('button', { name: save })),
        ];
        expect(places).toEqual(placesBefore);
      });
    });
  }
}

async function boxOf(part: Locator) {
  const box = await part.boundingBox();
  expect(box).not.toBeNull();
  const { x, y, width, height } = box as NonNullable<typeof box>;
  return { x: Math.round(x), y: Math.round(y), width: Math.round(width), height: Math.round(height) };
}
