import { formatLocalDate, type Shift } from '@rota-ready/shared';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { addShift, changeShift, deleteShift, type Owner } from '../seed';
import { setUpPhoneRota, type PhoneRota, day, longNames, timeZone } from './setup';

let context: BrowserContext;
let page: Page;
let owner: Owner;
let venueId: string;
let draftWeek: string;
let staffIds: string[];
let grid: PhoneRota['grid'];
let openWeek: PhoneRota['openWeek'];

const fifth = longNames[4] ?? '';

test.beforeAll(async ({ browser, baseURL }) => {
  ({ context, page, owner, venueId, draftWeek, staffIds, grid, openWeek } = await setUpPhoneRota(browser, baseURL));
});

test.afterAll(async () => {
  await context.close();
  await owner.api.dispose();
});

test.describe.serial('when someone else changes a Shift open on a phone', () => {
  let shift: Shift;
  let emptyDay: string;

  test.beforeAll(async () => {
    emptyDay = formatLocalDate(day(draftWeek, 0));
    shift = await addShiftForFifth({ date: day(draftWeek, 0), startTime: '10:00', endTime: '14:00' });
    await openShiftOfFifth(`${emptyDay}, 10:00–14:00`);
    shift = await changeShift(owner, { venueId, shift, changes: { notes: 'Theirs' } });
  });

  test('Save says what they changed on a phone', async () => {
    await page.getByRole('dialog', { name: 'Edit Shift' }).getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByRole('alertdialog', { name: 'Someone else changed this Shift' })).toContainText(
      'Notes: Theirs (was no notes)',
    );
  });

  test("the dialog says the change wasn't saved", async () => {
    await expect(page.getByRole('alertdialog')).toContainText("Your change wasn't saved.");
  });

  test('OK closes both dialogs', async () => {
    await page.getByRole('alertdialog').getByRole('button', { name: 'OK' }).click();
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
    await expect(page.getByRole('dialog', { name: 'Edit Shift' })).toHaveCount(0);
  });

  test('the Rota shows their note', async () => {
    await expect(
      grid().getByRole('button', {
        name: new RegExp(`^Edit ${fifth}'s Shift on ${emptyDay}, 10:00–14:00.*has a note`),
      }),
    ).toBeVisible();
  });

  test('Delete says the Shift was already deleted', async () => {
    await grid()
      .getByRole('button', { name: new RegExp(`^Edit ${fifth}'s Shift on ${emptyDay}`) })
      .click();
    await deleteShift(owner, { venueId, shift });
    await page.getByRole('dialog', { name: 'Edit Shift' }).getByRole('button', { name: 'Delete Shift' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Delete', exact: true }).click();
    await expect(page.getByText('This Shift has already been deleted. It is gone from the Rota.')).toBeVisible();
  });

  test('the deleted Shift leaves the phone Rota', async () => {
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
    await expect(grid().getByRole('button', { name: `Add Shift for ${fifth}, ${emptyDay}` })).toBeVisible();
  });
});

test.describe.serial('when the save from Add another Shift is refused on a phone', () => {
  let shift: Shift;

  test.beforeAll(async () => {
    shift = await addShiftForFifth({ date: day(draftWeek, 3), startTime: '09:00', endTime: '12:00' });
    await openShiftOfFifth(`${formatLocalDate(day(draftWeek, 3))}, 09:00–12:00`);
    await page.getByRole('dialog', { name: 'Edit Shift' }).getByLabel('Notes (optional)').fill('Mine');
    shift = await changeShift(owner, { venueId, shift, changes: { notes: 'Theirs' } });
  });

  test.afterAll(async () => {
    await deleteShift(owner, { venueId, shift });
  });

  test('Add another Shift says someone else changed the Shift', async () => {
    await page.getByRole('dialog', { name: 'Edit Shift' }).getByRole('button', { name: 'Add another Shift' }).click();
    await expect(page.getByRole('alertdialog', { name: 'Someone else changed this Shift' })).toBeVisible();
  });

  test('OK does not open Add a Shift', async () => {
    await page.getByRole('alertdialog').getByRole('button', { name: 'OK' }).click();
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
    await expect(page.getByRole('dialog', { name: 'Add a Shift' })).toHaveCount(0);
  });

  test('the note is still in Edit Shift', async () => {
    await expect(page.getByRole('dialog', { name: 'Edit Shift' }).getByLabel('Notes (optional)')).toHaveValue('Mine');
  });
});

test.describe.serial('when the Shift changed on a phone has two 500-character notes', () => {
  test('keeps OK on the screen at 390 px when the Shift has two 500-character notes', async () => {
    const saturday = formatLocalDate(day(draftWeek, 5));
    const shift = await addShift(
      owner,
      { id: venueId, timeZone },
      {
        staffMemberId: staffIds[4] ?? '',
        date: day(draftWeek, 5),
        startTime: '09:00',
        endTime: '12:00',
        notes: 'word '.repeat(100).trim().padEnd(500, 'x'),
      },
    );
    await openWeek(draftWeek);
    await grid()
      .getByRole('button', { name: new RegExp(`^Edit ${fifth}'s Shift on ${saturday}, 09:00–12:00`) })
      .click();
    const edit = page.getByRole('dialog', { name: 'Edit Shift' });
    await edit.getByLabel('Notes (optional)').fill('Mine');
    await changeShift(owner, { venueId, shift, changes: { notes: 'x'.repeat(500) } });
    await edit.getByRole('button', { name: 'Save changes' }).click();
    const changed = page.getByRole('alertdialog', { name: 'Someone else changed this Shift' });
    await expect(changed).toBeVisible();
    await expect(changed.getByRole('button', { name: 'OK' })).toBeInViewport({ ratio: 1 });
    expect(await changed.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
    await changed.getByRole('button', { name: 'OK' }).click();
    await deleteShift(owner, { venueId, shift });
  });
});

type FifthShiftArguments = { date: string; startTime: string; endTime: string };

function addShiftForFifth(times: FifthShiftArguments) {
  return addShift(owner, { id: venueId, timeZone }, { staffMemberId: staffIds[4] ?? '', ...times });
}

async function openShiftOfFifth(dayAndTimes: string) {
  await openWeek(draftWeek);
  await grid()
    .getByRole('button', { name: new RegExp(`^Edit ${fifth}'s Shift on ${dayAndTimes}`) })
    .click();
}
