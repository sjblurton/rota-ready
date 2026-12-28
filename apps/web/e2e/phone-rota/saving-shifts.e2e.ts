import { formatLocalDate } from '@rota-ready/shared';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { fastForwardOnceApiIsIdle, openPageIn, pickTime } from '../journey-page';
import { addShift, type Owner } from '../seed';
import { setUpPhoneRota, type PhoneRota, day, phone390, longNames, timeZone } from './setup';
import { resizeWindow } from '../resize-window';

test.describe.serial('The phone Rota', () => {
  let context: BrowserContext;
  let page: Page;
  let owner: Owner;
  let venueId: string;
  let draftWeek: string;
  let publishedWeek: string;
  let staffIds: string[];
  let grid: PhoneRota['grid'];
  let openWeek: PhoneRota['openWeek'];

  test.beforeAll(async ({ browser, baseURL }) => {
    ({ context, page, owner, venueId, draftWeek, publishedWeek, staffIds, grid, openWeek } = await setUpPhoneRota(
      browser,
      baseURL,
    ));
  });

  test.afterAll(async () => {
    await context.close();
    await owner.api.dispose();
  });

  test('adds a Shift by tapping an empty day, edits it, and deletes it', async () => {
    await openWeek(draftWeek);
    const fifth = longNames[4] ?? '';
    const emptyDay = formatLocalDate(day(draftWeek, 0));
    await grid()
      .getByRole('button', { name: `Add Shift for ${fifth}, ${emptyDay}` })
      .click();
    const dialog = page.getByRole('dialog', { name: 'Add a Shift' });
    await pickTime(dialog, 'Start', '09:00');
    await pickTime(dialog, 'End', '17:00');
    await dialog.getByRole('button', { name: 'Add Shift' }).click();
    await expect(dialog).toHaveCount(0);
    const shift = grid().getByRole('button', {
      name: new RegExp(`^Edit ${fifth}'s Shift on ${emptyDay}, 09:00–17:00`),
    });
    await expect(grid().getByRole('button', { name: `Add Shift for ${fifth}, ${emptyDay}` })).toHaveCount(0);
    await shift.click();
    const edit = page.getByRole('dialog', { name: 'Edit Shift' });
    await pickTime(edit, 'End', '18:00');
    await edit.getByRole('button', { name: 'Save changes' }).click();
    await expect(
      grid().getByRole('button', { name: new RegExp(`${fifth}'s Shift on ${emptyDay}, 09:00–18:00`) }),
    ).toBeVisible();
    await grid()
      .getByRole('button', { name: new RegExp(`${fifth}'s Shift on ${emptyDay}`) })
      .click();
    await page.getByRole('dialog', { name: 'Edit Shift' }).getByRole('button', { name: 'Delete Shift' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Delete', exact: true }).click();
    await expect(grid().getByRole('button', { name: `Add Shift for ${fifth}, ${emptyDay}` })).toBeVisible();
  });

  test('adds a second Shift on a day from Edit Shift, saving the changes to the first', async () => {
    await openWeek(draftWeek);
    const fifth = longNames[4] ?? '';
    const tuesday = formatLocalDate(day(draftWeek, 1));
    await grid()
      .getByRole('button', { name: `Add Shift for ${fifth}, ${tuesday}` })
      .click();
    const add = page.getByRole('dialog', { name: 'Add a Shift' });
    await pickTime(add, 'Start', '09:00');
    await pickTime(add, 'End', '12:00');
    await add.getByRole('button', { name: 'Add Shift' }).click();
    await grid()
      .getByRole('button', { name: new RegExp(`${fifth}'s Shift on ${tuesday}, 09:00–12:00`) })
      .click();
    const edit = page.getByRole('dialog', { name: 'Edit Shift' });
    await pickTime(edit, 'End', '13:00');
    await edit.getByRole('button', { name: 'Add another Shift' }).click();
    const second = page.getByRole('dialog', { name: 'Add a Shift' });
    await pickTime(second, 'Start', '17:00');
    await pickTime(second, 'End', '22:00');
    await second.getByRole('button', { name: 'Add Shift' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(
      grid().getByRole('button', { name: new RegExp(`${fifth}'s Shift on ${tuesday}, 09:00–13:00`) }),
    ).toBeVisible();
    await expect(
      grid().getByRole('button', { name: new RegExp(`${fifth}'s Shift on ${tuesday}, 17:00–22:00`) }),
    ).toBeVisible();
    await expect(grid().getByRole('button', { name: `Add Shift for ${fifth}, ${tuesday}` })).toHaveCount(0);
  });

  test('opens Add a Shift for the new person when Add another Shift follows moving the Shift to them', async () => {
    await resizeWindow(page, phone390);
    await openWeek(draftWeek);
    const fifth = longNames[4] ?? '';
    const sixth = longNames[5] ?? '';
    const tuesday = formatLocalDate(day(draftWeek, 1));
    await grid()
      .getByRole('button', { name: new RegExp(`${fifth}'s Shift on ${tuesday}, 09:00–13:00`) })
      .click();
    const edit = page.getByRole('dialog', { name: 'Edit Shift' });
    await edit.getByLabel('Staff Member').selectOption({ label: sixth });
    await edit.getByRole('button', { name: 'Add another Shift' }).click();
    const another = page.getByRole('dialog', { name: 'Add a Shift' });
    await expect(another).toContainText(sixth);
    await expect(another.getByRole('button', { name: tuesday })).toHaveAttribute('aria-pressed', 'true');
    await page.keyboard.press('Escape');
    const moved = grid().getByRole('button', { name: new RegExp(`${sixth}'s Shift on ${tuesday}, 09:00–13:00`) });
    await expect(moved).toBeVisible();
    await expect(moved).toBeFocused();
  });

  test('puts focus on the new Shift after a Shift is added to an empty day', async () => {
    await resizeWindow(page, phone390);
    await openWeek(draftWeek);
    const wednesday = formatLocalDate(day(draftWeek, 2));
    const fifth = longNames[4] ?? '';
    await grid()
      .getByRole('button', { name: `Add Shift for ${fifth}, ${wednesday}` })
      .click();
    const add = page.getByRole('dialog', { name: 'Add a Shift' });
    await pickTime(add, 'Start', '10:00');
    await pickTime(add, 'End', '14:00');
    await add.getByRole('button', { name: 'Add Shift' }).click();
    const added = grid().getByRole('button', { name: new RegExp(`${fifth}'s Shift on ${wednesday}, 10:00–14:00`) });
    await expect(added).toBeFocused();
  });

  test('puts focus on the Shift of the day after Add another is saved', async () => {
    await openWeek(draftWeek);
    const fifth = longNames[4] ?? '';
    const wednesday = formatLocalDate(day(draftWeek, 2));
    await grid()
      .getByRole('button', { name: new RegExp(`${fifth}'s Shift on ${wednesday}, 10:00–14:00`) })
      .click();
    await page.getByRole('dialog', { name: 'Edit Shift' }).getByRole('button', { name: 'Add another Shift' }).click();
    const another = page.getByRole('dialog', { name: 'Add a Shift' });
    await pickTime(another, 'Start', '16:00');
    await pickTime(another, 'End', '20:00');
    await another.getByRole('button', { name: 'Add Shift' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(
      grid().getByRole('button', { name: new RegExp(`${fifth}'s Shift on ${wednesday}, 10:00–14:00`) }),
    ).toBeFocused();
  });

  test('keeps Add a Shift and what was typed when a refresh brings in a Shift for that day', async () => {
    const other = await openPageIn(context);
    await other.clock.install();
    await other.goto(`/venues/${venueId}/rota/${publishedWeek}`);
    await resizeWindow(other, phone390);
    const fifth = longNames[4] ?? '';
    const saturday = formatLocalDate(day(publishedWeek, 5));
    await other.getByRole('button', { name: `Add Shift for ${fifth}, ${saturday}` }).click();
    const add = other.getByRole('dialog', { name: 'Add a Shift' });
    await add.getByLabel('Notes (optional)').fill('Typed before the refresh');
    await addShift(
      owner,
      { id: venueId, timeZone },
      { staffMemberId: staffIds[4] ?? '', date: day(publishedWeek, 5), startTime: '13:00', endTime: '17:00' },
    );
    const refetched = other.waitForResponse(
      (response) => response.url().includes('/rotas/') && response.request().method() === 'GET',
    );
    await other.clock.fastForward(31_000);
    await refetched;
    await fastForwardOnceApiIsIdle(other, 500);
    await expect(add).toBeVisible();
    await expect(add.getByLabel('Notes (optional)')).toHaveValue('Typed before the refresh');
    await other.keyboard.press('Escape');
    await other.getByRole('alertdialog').getByRole('button', { name: 'Discard changes' }).click();
    await expect(
      other.getByRole('button', { name: new RegExp(`${fifth}'s Shift on ${saturday}, 13:00–17:00`) }),
    ).toBeVisible();
    await expect(other.getByRole('button', { name: `Add Shift for ${fifth}, ${saturday}` })).toHaveCount(0);
    await other.close();
  });
});
