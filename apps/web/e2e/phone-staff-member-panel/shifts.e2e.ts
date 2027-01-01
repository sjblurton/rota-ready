import { addDays } from '@rota-ready/shared';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { pickTime, screenshotCloseUp } from '../journey-page';
import { addShift, addStaffMember, publishWeek, roleNamed, setOpeningHours, type Owner } from '../seed';
import { addMorningShift, addTeam, logInOn, openWeek, phone, SATURDAY, setUpVenue, timeZone } from './setup';

const minimumTapHeight = 44;
const everyDay = { weekdays: [1, 2, 3, 4, 5, 6, 7], periods: [{ opensAt: '12:00', closesAt: '23:00' }] };

let owner: Owner;
let venueId: string;
let context: BrowserContext;
let page: Page;
let publishedWeek: string;
let draftWeek: string;

test.beforeAll(async ({ browser, baseURL }) => {
  ({ owner, venueId } = await setUpVenue(baseURL));
  const { ana } = await addTeam(owner, venueId);
  ({ context, page, publishedWeek, draftWeek } = await logInOn(browser, owner, phone));
  for (const week of [publishedWeek, draftWeek]) {
    await addMorningShift(owner, { venueId, staffMemberId: ana.id, date: addDays(week, SATURDAY) });
  }
  await publishWeek(owner, { venueId, weekStart: publishedWeek });
  await addShift(
    owner,
    { id: venueId, timeZone },
    { staffMemberId: ana.id, date: addDays(draftWeek, 22), startTime: '18:00', endTime: '02:00' },
  );
});

test.afterAll(async () => {
  await context.close();
});

test.describe.serial('when the Owner opens a Shift from the panel', () => {
  test.beforeAll(async () => {
    await openWeek(page, { venueId, week: publishedWeek });
    await page.getByRole('button', { name: /^Ana Ash/ }).click();
    await expect(page.getByRole('dialog', { name: 'Ana Ash' })).toBeVisible();
    await expect(page.getByRole('dialog', { name: 'Ana Ash' }).getByText('Loading…')).toHaveCount(0);
  });

  test('Edit is at least 44 px high', async () => {
    await expect
      .poll(
        async () =>
          (
            await page
              .getByRole('dialog', { name: 'Ana Ash' })
              .getByRole('button', { name: /Ana Ash's Shift on .*09:00–13:00/ })
              .boundingBox()
          )?.height ?? 0,
      )
      .toBeGreaterThanOrEqual(minimumTapHeight);
  });

  test('Edit opens Edit Shift', async () => {
    await page
      .getByRole('dialog', { name: 'Ana Ash' })
      .getByRole('button', { name: /Ana Ash's Shift on .*09:00–13:00/ })
      .click();
    await expect(page.getByRole('dialog', { name: 'Edit Shift' })).toBeVisible();
  });

  test('Edit Shift offers another Shift', async () => {
    await expect(
      page.getByRole('dialog', { name: 'Edit Shift' }).getByRole('button', { name: 'Add another Shift' }),
    ).toBeVisible();
  });

  test('Escape closes Edit Shift', async () => {
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name: 'Edit Shift' })).toBeHidden();
  });

  test('the panel is still open', async () => {
    await expect(page.getByRole('dialog', { name: 'Ana Ash' })).toBeVisible();
  });

  test('Edit opens Edit Shift a second time', async () => {
    await page
      .getByRole('dialog', { name: 'Ana Ash' })
      .getByRole('button', { name: /Ana Ash's Shift on .*09:00–13:00/ })
      .click();
    await expect(page.getByRole('dialog', { name: 'Edit Shift' })).toBeVisible();
  });

  test('Add another Shift opens Add a Shift', async () => {
    await page.getByRole('dialog', { name: 'Edit Shift' }).getByRole('button', { name: 'Add another Shift' }).click();
    await expect(page.getByRole('dialog', { name: 'Add a Shift' })).toBeVisible();
  });

  test('Escape closes Add a Shift', async () => {
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name: 'Add a Shift' })).toBeHidden();
  });

  test('focus returns to Edit', async () => {
    await expect(
      page.getByRole('dialog', { name: 'Ana Ash' }).getByRole('button', { name: /Ana Ash's Shift on .*09:00–13:00/ }),
    ).toBeFocused();
  });
});

test.describe.serial('when the Owner looks at an overnight Shift in the Rota', () => {
  test.beforeAll(async () => {
    await openWeek(page, { venueId, week: addDays(draftWeek, 21) });
  });

  test('an overnight Shift box shows both times', async ({ browserName }, testInfo) => {
    const overnight = page
      .getByRole('table', { name: 'Rota' })
      .getByRole('button', { name: /^Edit Ana Ash's Shift on .*18:00–02:00 \(\+1\)/ });
    await expect(overnight).toHaveText('18:0002:00');
    await screenshotCloseUp(page.getByRole('table', { name: 'Rota' }), {
      name: 'overnight-box',
      browserName,
      testInfo,
    });
  });
});

test.describe.serial('when the Owner changes a Shift from the This Week list', () => {
  let week: string;

  test.beforeAll(async () => {
    week = addDays(draftWeek, 7);
    const roleId = (await roleNamed(owner, { venueId, name: 'Chef' })).id;
    const di = await addStaffMember(owner, venueId, { name: 'Di Dunn', roleId });
    await setOpeningHours(owner, venueId, everyDay);
    for (const [day, startTime, endTime, untilClose] of [
      [0, '17:00', '21:00', false],
      [0, '09:00', '12:30', false],
      [1, '18:00', '02:00', false],
      [2, '14:00', '23:00', true],
      [3, '17:00', '23:30', false],
      [4, '07:00', '12:00', false],
    ] as const) {
      const date = addDays(week, day);
      await addShift(owner, { id: venueId, timeZone }, { staffMemberId: di.id, date, startTime, endTime, untilClose });
    }
    await openWeek(page, { venueId, week });
  });

  test('the panel lists each Shift in order', async ({ browserName }, testInfo) => {
    await page.getByRole('button', { name: /^Di Dunn/ }).click();
    await expect(
      page.getByRole('dialog', { name: 'Di Dunn' }).getByRole('list', { name: 'This Week' }).getByRole('listitem'),
    ).toHaveText([
      /^Mon 09:00–12:30, 3h 30m/,
      /^Mon 17:00–21:00, 4h/,
      /^Tue 18:00–02:00 \(\+1\), 8h/,
      /^Wed 14:00–close, 10h/,
      /^Thu 17:00–23:30, 6h 30m/,
      /^Fri 07:00–12:00, 5h/,
    ]);
    await screenshotCloseUp(page.getByRole('dialog', { name: 'Di Dunn' }), {
      name: 'this-week',
      browserName,
      testInfo,
    });
  });

  test('a Shift before opening is marked with a warning', async () => {
    await expect(
      page
        .getByRole('dialog', { name: 'Di Dunn' })
        .getByRole('list', { name: 'This Week' })
        .getByRole('listitem')
        .filter({ hasText: 'Fri 07:00' }),
    ).toContainText('has a warning');
  });

  test('an overnight Shift has no warning', async () => {
    await expect(
      page
        .getByRole('dialog', { name: 'Di Dunn' })
        .getByRole('list', { name: 'This Week' })
        .getByRole('listitem')
        .filter({ hasText: 'Tue 18:00' }),
    ).not.toContainText('has a warning');
  });

  test('Edit on a line opens Edit Shift', async () => {
    await page
      .getByRole('dialog', { name: 'Di Dunn' })
      .getByRole('list', { name: 'This Week' })
      .getByRole('listitem')
      .first()
      .getByRole('button', { name: /^Edit Di Dunn's Shift on .*09:00–12:30/ })
      .click();
    await expect(page.getByRole('dialog', { name: 'Edit Shift' })).toBeVisible();
  });

  test('saving a new end closes Edit Shift', async () => {
    const dialog = page.getByRole('dialog', { name: 'Edit Shift' });
    await pickTime(dialog, 'End', '13:00');
    await dialog.getByRole('button', { name: 'Save changes' }).click();
    await expect(dialog).toBeHidden();
  });

  test('the line shows the new end', async () => {
    await expect(
      page
        .getByRole('dialog', { name: 'Di Dunn' })
        .getByRole('list', { name: 'This Week' })
        .getByRole('listitem')
        .first(),
    ).toContainText('Mon 09:00–13:00');
  });

  test('the line shows the new length', async () => {
    await expect(
      page
        .getByRole('dialog', { name: 'Di Dunn' })
        .getByRole('list', { name: 'This Week' })
        .getByRole('listitem')
        .first(),
    ).toContainText(', 4h');
  });

  test('focus returns to the line’s Edit', async () => {
    await expect(
      page
        .getByRole('dialog', { name: 'Di Dunn' })
        .getByRole('list', { name: 'This Week' })
        .getByRole('listitem')
        .first()
        .getByRole('button', { name: /^Edit / }),
    ).toBeFocused();
  });
});

test.describe.serial('when a day with an until-close Shift has since been closed', () => {
  test.beforeAll(async () => {
    const week = addDays(draftWeek, 14);
    const roleId = (await roleNamed(owner, { venueId, name: 'Chef' })).id;
    const ed = await addStaffMember(owner, venueId, { name: 'Ed Eve', roleId });
    await setOpeningHours(owner, venueId, everyDay);
    await addShift(
      owner,
      { id: venueId, timeZone },
      { staffMemberId: ed.id, date: addDays(week, 2), startTime: '14:00', endTime: '23:00', untilClose: true },
    );
    await setOpeningHours(owner, venueId, { weekdays: [3], periods: [] });
    await openWeek(page, { venueId, week });
    await page.getByRole('button', { name: /^Ed Eve/ }).click();
    await expect(page.getByRole('dialog', { name: 'Ed Eve' })).toBeVisible();
    await expect(page.getByRole('dialog', { name: 'Ed Eve' }).getByText('Loading…')).toHaveCount(0);
  });

  test('the Shift’s line is marked with a warning', async () => {
    await expect(
      page.getByRole('dialog', { name: 'Ed Eve' }).getByRole('list', { name: 'This Week' }).getByRole('listitem'),
    ).toContainText('has a warning');
  });

  test('the Shift’s line says why', async () => {
    await expect(
      page.getByRole('dialog', { name: 'Ed Eve' }).getByRole('list', { name: 'This Week' }).getByRole('listitem'),
    ).toContainText('No close time, Venue closed');
  });

  test('the line’s Edit is described with the warning', async () => {
    await expect(
      page
        .getByRole('dialog', { name: 'Ed Eve' })
        .getByRole('list', { name: 'This Week' })
        .getByRole('button', { name: /^Edit / }),
    ).toHaveAccessibleDescription(/No close time/);
  });
});
