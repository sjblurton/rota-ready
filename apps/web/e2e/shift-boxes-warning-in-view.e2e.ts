import { addDays, formatLocalDate } from '@rota-ready/shared';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { openJourneyPage, phoneOptions, waitForAnimations } from './journey-page';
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
} from './seed';

const timeZone = 'Europe/London';

const sizes = [
  { name: 'a 320 by 640 phone', isPhone: true, width: 320, height: 640 },
  { name: 'a 360 by 640 phone', isPhone: true, width: 360, height: 640 },
  { name: 'a 390 by 664 phone', isPhone: true, width: 390, height: 664 },
  { name: 'a computer window 800 px tall', isPhone: false, width: 1280, height: 800 },
  { name: 'a computer window tall enough not to scroll', isPhone: false, width: 1280, height: 1400 },
];

for (const size of sizes) {
  test.describe(`a Shift's warnings line in ${size.name}`, () => {
    let page: Page;
    let venueId: string;
    let thisWeek: string;

    test.beforeAll(async ({ browser, baseURL }) => {
      const owner = await signUpOwner(baseURL);
      const venue = await createVenue(owner, { name: 'The Wren', timeZone });
      venueId = venue.id;
      const chef = await addRole(owner, { venueId, name: 'Chef' });
      const jo = await addStaffMember(owner, venueId, { name: 'Jo Bloggs', roleId: chef.id });
      await setOpeningHours(owner, venueId, {
        weekdays: [1, 2, 3, 4, 5, 6, 7],
        periods: [{ opensAt: '12:00', closesAt: '23:00' }],
      });
      page = await openJourneyPage(
        browser,
        size.isPhone ? phoneOptions(browser) : { viewport: { width: size.width, height: size.height } },
      );
      await logIn(page, owner, 'The Wren');
      thisWeek = await thisWeekShownTo(page, venueId);
      const add = (date: string, times: { endTime: string; untilClose?: boolean }) =>
        addShift(owner, { id: venueId, timeZone }, { staffMemberId: jo.id, date, startTime: '12:00', ...times });
      await add(addDays(thisWeek, -14), { endTime: '', untilClose: true });
      await add(addDays(thisWeek, -7), { endTime: '16:00' });
      await add(addDays(thisWeek, 7), { endTime: '16:00' });
      await addUnavailableEveryWeek(owner, {
        venueId,
        staffMemberId: jo.id,
        entry: { days: 'every_day', time: 'after', startsAt: '17:00' },
      });
    });

    test.afterAll(async () => {
      await page.close();
    });

    async function openRota(weeksFromNow: number) {
      const week = addDays(thisWeek, weeksFromNow * 7);
      await page.goto(`/venues/${venueId}/rota/${week}`);
      if (size.isPhone) {
        await resizeWindow(page, { width: size.width, height: size.height });
      }
      return week;
    }

    async function openAdd(weeksFromNow: number) {
      const week = await openRota(weeksFromNow);
      const day = formatLocalDate(addDays(week, 2));
      await page.getByRole('button', { name: new RegExp(`^Add Shift for Jo Bloggs, ${day}`) }).click();
      const form = page.getByRole('dialog', { name: 'Add a Shift' });
      await expect(form.getByRole('button', { name: /^12:00 to 16:00/ })).toBeVisible();
      await waitForAnimations(form);
      return form;
    }

    async function openEdit(weeksFromNow: number) {
      await openRota(weeksFromNow);
      await page.getByRole('button', { name: /^Edit Jo Bloggs's Shift/ }).click();
      const form = page.getByRole('dialog', { name: 'Edit Shift' });
      await expect(form.getByLabel('Notes (optional)')).toBeVisible();
      await waitForAnimations(form);
      return form;
    }

    const boxes = [
      {
        box: 'Add a Shift',
        save: 'Add Shift',
        open: openAdd,
        fillInTheTimes: (form: Locator) => form.getByLabel('Start hour').selectOption('12'),
        beforeNotes: (form: Locator) => form.getByRole('group', { name: 'Days' }).getByRole('button').last(),
      },
      {
        box: 'Edit Shift',
        save: 'Save changes',
        open: openEdit,
        fillInTheTimes: () => Promise.resolve(),
        beforeNotes: (form: Locator) => form.getByRole('checkbox', { name: 'Until close' }),
      },
    ];

    for (const { box, save, open, fillInTheTimes, beforeNotes } of boxes) {
      test.describe(`when ${box} has two warnings`, () => {
        let form: Locator;
        let line: Locator;

        test.beforeEach(async () => {
          form = await open(-1);
          await fillInTheTimes(form);
          await form.getByRole('checkbox', { name: 'Until close' }).check();
          line = form.locator('[data-shift-warnings]').getByRole('button', { name: '2 warnings' });
          await expect(line).toBeVisible();
        });

        test('shows the whole line above the buttons without scrolling', async () => {
          await expect(line).toBeInViewport({ ratio: 1 });
          const saveButton = await boxOf(form.getByRole('button', { name: save }));
          const lineBox = await boxOf(line);
          expect(lineBox.y + lineBox.height).toBeLessThanOrEqual(saveButton.y);
        });

        test('keeps Notes above the line when Tab reaches it', async () => {
          await beforeNotes(form).focus();
          const notes = form.getByLabel('Notes (optional)');
          await page.keyboard.press('Tab');
          await expect(notes).toBeFocused();
          const notesBox = await boxOf(notes);
          expect(notesBox.y + notesBox.height).toBeLessThanOrEqual((await boxOf(line)).y);
        });

        test('opens over the form, with every warning and the buttons in view', async () => {
          const saveButton = form.getByRole('button', { name: save });
          const placeBefore = await boxOf(saveButton);
          const lineBefore = await boxOf(line);

          await line.click();

          const list = form.locator('[data-shift-warnings]').getByRole('list');
          await expect(list.getByRole('listitem')).toHaveCount(2);
          await expect(list).toBeInViewport({ ratio: 1 });
          expect((await boxOf(saveButton)).y).toBe(placeBefore.y);
          expect((await boxOf(line)).y).toBe(lineBefore.y);
          expect((await boxOf(list)).y).toBeGreaterThan(size.height / 4);
        });

        test('closes the list when focus goes back to a field', async () => {
          await line.click();
          await form.getByLabel('Notes (optional)').focus();
          await expect(line).toHaveAttribute('aria-expanded', 'false');
        });
      });

      test.describe(`when a warning comes and goes in ${box}`, () => {
        let form: Locator;
        let placesBefore: unknown;

        const places = async () => [
          await boxOf(form.getByLabel('Notes (optional)')),
          await boxOf(form.getByRole('button', { name: save })),
        ];

        test.beforeEach(async () => {
          form = await open(1);
          await form.getByLabel('Start hour').selectOption('12');
          await form.getByLabel('End hour').selectOption('16');
          await form.getByLabel('Notes (optional)').focus();
          placesBefore = await places();
          await form.getByLabel('End hour').selectOption('19');
          await expect(form.locator('[data-shift-warnings]')).toBeVisible();
        });

        test('moves no field or button when it appears', async () => {
          expect(await places()).toEqual(placesBefore);
        });

        test('moves no field or button when it goes', async () => {
          await form.getByLabel('End hour').selectOption('16');
          await expect(form.locator('[data-shift-warnings]')).toHaveCount(0);
          expect(await places()).toEqual(placesBefore);
        });
      });
    }
  });
}

async function boxOf(part: Locator) {
  const box = await part.boundingBox();
  expect(box).not.toBeNull();
  return box as NonNullable<typeof box>;
}
