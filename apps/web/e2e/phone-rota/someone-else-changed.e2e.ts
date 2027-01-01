import { formatLocalDate } from '@rota-ready/shared';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { addShift, changeShift, deleteShift, type Owner } from '../seed';
import { setUpPhoneRota, type PhoneRota, day, longNames, timeZone } from './setup';

test.describe.serial('The phone Rota', () => {
  let context: BrowserContext;
  let page: Page;
  let owner: Owner;
  let venueId: string;
  let draftWeek: string;
  let staffIds: string[];
  let grid: PhoneRota['grid'];
  let openWeek: PhoneRota['openWeek'];

  test.beforeAll(async ({ browser, baseURL }) => {
    ({ context, page, owner, venueId, draftWeek, staffIds, grid, openWeek } = await setUpPhoneRota(browser, baseURL));
  });

  test.afterAll(async () => {
    await context.close();
    await owner.api.dispose();
  });

  test('tells the Owner what changed on a phone, and closes both dialogs on OK showing theirs', async () => {
    await openWeek(draftWeek);
    const fifth = longNames[4] ?? '';
    const emptyDay = formatLocalDate(day(draftWeek, 0));
    let shift = await addShift(
      owner,
      { id: venueId, timeZone },
      { staffMemberId: staffIds[4] ?? '', date: day(draftWeek, 0), startTime: '10:00', endTime: '14:00' },
    );
    await openWeek(draftWeek);
    await grid()
      .getByRole('button', { name: new RegExp(`^Edit ${fifth}'s Shift on ${emptyDay}, 10:00–14:00`) })
      .click();
    const edit = page.getByRole('dialog', { name: 'Edit Shift' });
    shift = await changeShift(owner, { venueId, shift, changes: { notes: 'Theirs' } });
    await edit.getByRole('button', { name: 'Save changes' }).click();
    const changed = page.getByRole('alertdialog', { name: 'Someone else changed this Shift' });
    await expect(changed).toContainText('Notes: Theirs (was no notes)');
    await expect(changed).toContainText("Your change wasn't saved.");
    await changed.getByRole('button', { name: 'OK' }).click();
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
    await expect(edit).toHaveCount(0);
    await expect(
      grid().getByRole('button', {
        name: new RegExp(`^Edit ${fifth}'s Shift on ${emptyDay}, 10:00–14:00.*has a note`),
      }),
    ).toBeVisible();
    await grid()
      .getByRole('button', { name: new RegExp(`^Edit ${fifth}'s Shift on ${emptyDay}`) })
      .click();
    await deleteShift(owner, { venueId, shift });
    await page.getByRole('dialog', { name: 'Edit Shift' }).getByRole('button', { name: 'Delete Shift' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Delete', exact: true }).click();
    await expect(page.getByText('This Shift has already been deleted. It is gone from the Rota.')).toBeVisible();
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
    await expect(grid().getByRole('button', { name: `Add Shift for ${fifth}, ${emptyDay}` })).toBeVisible();
  });

  test('does not open Add a Shift after OK when the save came from Add another Shift', async () => {
    const fifth = longNames[4] ?? '';
    const thursday = formatLocalDate(day(draftWeek, 3));
    const shift = await addShift(
      owner,
      { id: venueId, timeZone },
      { staffMemberId: staffIds[4] ?? '', date: day(draftWeek, 3), startTime: '09:00', endTime: '12:00' },
    );
    await openWeek(draftWeek);
    await grid()
      .getByRole('button', { name: new RegExp(`^Edit ${fifth}'s Shift on ${thursday}, 09:00–12:00`) })
      .click();
    const edit = page.getByRole('dialog', { name: 'Edit Shift' });
    await edit.getByLabel('Notes (optional)').fill('Mine');
    await changeShift(owner, { venueId, shift, changes: { notes: 'Theirs' } });
    await edit.getByRole('button', { name: 'Add another Shift' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'OK' }).click();
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
    await expect(page.getByRole('dialog', { name: 'Add a Shift' })).toHaveCount(0);
    await expect(edit.getByLabel('Notes (optional)')).toHaveValue('Mine');
    await deleteShift(owner, { venueId, shift });
  });

  test('keeps OK on the screen at 390 px when the Shift has two 500-character notes', async () => {
    const fifth = longNames[4] ?? '';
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
