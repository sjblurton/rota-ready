import { formatLocalDate } from '@rota-ready/shared';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { pickTime } from '../journey-page';
import {
  addClosedSpecialDay,
  addRole,
  addShift,
  addStaffMember,
  createVenue,
  logIn,
  setOpeningHours,
  signUpOwner,
  type Owner,
} from '../seed';
import { setUpPhoneRota, type PhoneRota, day, phone390, longNames, timeZone } from './setup';

test.describe.serial('The phone Rota', () => {
  let context: BrowserContext;
  let page: Page;
  let owner: Owner;
  let draftWeek: string;
  let publishedWeek: string;
  let roleWeek: string;
  let pastWeek: string;
  let grid: PhoneRota['grid'];
  let openWeek: PhoneRota['openWeek'];

  test.beforeAll(async ({ browser, baseURL }) => {
    ({ context, page, owner, draftWeek, publishedWeek, roleWeek, pastWeek, grid, openWeek } = await setUpPhoneRota(
      browser,
      baseURL,
    ));
  });

  test.afterAll(async () => {
    await context.close();
    await owner.api.dispose();
  });

  test('shows a day with a Shift as the Shift, with no Unavailable tint or mark, and says it in Edit Shift', async () => {
    await openWeek(draftWeek);
    const saturdayShown = formatLocalDate(day(draftWeek, 5));
    const sixthsFriday = grid()
      .getByRole('cell')
      .filter({
        has: page.getByRole('button', {
          name: new RegExp(`^Edit ${longNames[5] ?? ''}'s Shift on ${saturdayShown}`),
        }),
      });
    await expect(sixthsFriday.getByRole('img', { name: 'Unavailable' })).toHaveCount(0);
    await expect(sixthsFriday).not.toHaveClass(/unavailable/);
    await sixthsFriday.getByRole('button').first().click();
    await expect(page.getByRole('dialog', { name: 'Edit Shift' })).toContainText('Unavailable');
    await page.keyboard.press('Escape');
  });

  test('shows the cover reason in Edit Shift', async () => {
    await openWeek(publishedWeek);
    await grid()
      .getByRole('button', { name: new RegExp(String.raw`^Edit ${longNames[5] ?? ''}'s Shift on .*\. Needs cover`) })
      .click();
    await expect(page.getByRole('dialog', { name: 'Edit Shift' })).toContainText('Needs cover: “Away”');
    await page.keyboard.press('Escape');
  });

  test('shows the part-day Unavailable times in Add a Shift', async () => {
    await openWeek(draftWeek);
    const fridayDate = day(draftWeek, 4);
    await grid()
      .getByRole('button', {
        name: new RegExp(`^Add Shift for ${longNames[4] ?? ''}, ${formatLocalDate(fridayDate)}`),
      })
      .click();
    await expect(page.getByRole('dialog', { name: 'Add a Shift' })).toContainText('Unavailable until 12:00');
    await page.keyboard.press('Escape');
  });

  test('names the person and follows the Staff Member and day chosen in Edit Shift', async () => {
    await openWeek(draftWeek);
    const thursday = formatLocalDate(day(draftWeek, 3));
    await grid()
      .getByRole('button', { name: new RegExp(`^Edit ${longNames[0] ?? ''}'s Shift on ${thursday}`) })
      .click();
    const edit = page.getByRole('dialog', { name: 'Edit Shift' });
    await expect(edit).not.toContainText('Unavailable:');
    await edit.getByLabel('Staff Member').selectOption({ label: longNames[3] ?? '' });
    await edit.locator('[data-shift-warnings]').getByRole('button', { expanded: false }).click();
    await expect(edit).toContainText(`${longNames[3] ?? ''} is Unavailable`);
    await edit.getByLabel('Day').selectOption(day(draftWeek, 4));
    await expect(edit.locator('[data-shift-warnings]')).toHaveCount(0);
    await edit.getByLabel('Day').selectOption(day(draftWeek, 3));
    await expect(edit.locator('[data-shift-warnings]')).toBeVisible();
    await edit.getByLabel('Staff Member').selectOption({ label: longNames[0] ?? '' });
    await expect(edit.locator('[data-shift-warnings]')).toHaveCount(0);
    await page.keyboard.press('Escape');
  });

  test('says in Edit Shift that a change is not sent yet, in words, on a phone', async () => {
    await openWeek(publishedWeek);
    const second = longNames[1] ?? '';
    await grid()
      .getByRole('button', { name: new RegExp(`^Edit ${second}'s Shift on`) })
      .click();
    const edit = page.getByRole('dialog', { name: 'Edit Shift' });
    await expect(edit.getByText('Not sent to staff yet')).toHaveCount(0);
    await pickTime(edit, 'End', '17:00');
    await edit.getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await grid()
      .getByRole('button', { name: new RegExp(`^Edit ${second}'s Shift on`) })
      .click();
    await expect(page.getByRole('dialog', { name: 'Edit Shift' }).getByText('Not sent to staff yet')).toBeVisible();
    await page.keyboard.press('Escape');
  });

  test('shows the Response in words in Edit Shift on a phone', async () => {
    await openWeek(publishedWeek);
    await grid()
      .getByRole('button', { name: new RegExp(`^Edit ${longNames[0] ?? ''}'s Shift on`) })
      .click();
    await expect(page.getByRole('dialog', { name: 'Edit Shift' }).getByText('Seen', { exact: true })).toBeVisible();
    await page.keyboard.press('Escape');
    await grid()
      .getByRole('button', { name: new RegExp(`^Edit ${longNames[1] ?? ''}'s Shift on`) })
      .click();
    await expect(
      page.getByRole('dialog', { name: 'Edit Shift' }).getByText('Not seen yet', { exact: true }),
    ).toBeVisible();
    await page.keyboard.press('Escape');
  });

  test('shows No reply in words in Edit Shift for a Shift that has started', async () => {
    await openWeek(pastWeek);
    await grid()
      .getByRole('button', { name: new RegExp(`^Edit ${longNames[1] ?? ''}'s Shift on`) })
      .click();
    await expect(page.getByRole('dialog', { name: 'Edit Shift' }).getByText('No reply', { exact: true })).toBeVisible();
    await page.keyboard.press('Escape');
  });

  test('shows one Unavailable notice, not two, for a clash in Add a Shift', async () => {
    await openWeek(draftWeek);
    const fourth = longNames[3] ?? '';
    const thursday = formatLocalDate(day(draftWeek, 3));
    await grid()
      .getByRole('button', { name: new RegExp(`^Add Shift for ${fourth}, ${thursday}`) })
      .click();
    const add = page.getByRole('dialog', { name: 'Add a Shift' });
    await add.locator('[data-shift-warnings]').getByRole('button', { expanded: false }).click();
    const sentences = add
      .getByText(`${fourth} is Unavailable`)
      .and(add.locator(':not([role="status"])'))
      .filter({ visible: true });
    await expect(sentences).toHaveCount(1);
    await expect(add).not.toContainText(`Unavailable: ${fourth}`);
    await pickTime(add, 'Start', '09:00');
    await pickTime(add, 'End', '12:00');
    await expect(sentences).toHaveCount(1);
    await expect(add).not.toContainText(`Unavailable: ${fourth}`);
    await page.keyboard.press('Escape');
    await page.getByRole('alertdialog').getByRole('button', { name: 'Discard changes' }).click();
  });

  test('keeps the Unavailable note visible when a clash notice is showing', async () => {
    await openWeek(draftWeek);
    const saturdayDate = day(draftWeek, 5);
    await grid()
      .getByRole('button', {
        name: new RegExp(`^Edit ${longNames[5] ?? ''}'s Shift on ${formatLocalDate(saturdayDate)}`),
      })
      .click();
    const edit = page.getByRole('dialog', { name: 'Edit Shift' });
    await edit.locator('[data-shift-warnings]').getByRole('button', { expanded: false }).click();
    await expect(edit).toContainText('is Unavailable');
    await expect(edit).not.toContainText('Unavailable: ');
    await expect(edit).toContainText('Wedding');
    await page.keyboard.press('Escape');
  });

  test('says Needs cover in Edit Shift when there is no reason', async () => {
    await openWeek(publishedWeek);
    await grid()
      .getByRole('button', { name: new RegExp(String.raw`^Edit ${longNames[4] ?? ''}'s Shift on .*\. Needs cover`) })
      .click();
    const edit = page.getByRole('dialog', { name: 'Edit Shift' });
    await expect(edit.getByText('Needs cover', { exact: true })).toBeVisible();
    await expect(edit).not.toContainText('Needs cover:');
    await page.keyboard.press('Escape');
  });

  test('says No close time in Edit Shift for a Shift until close on a day that has no close', async ({
    browser,
    baseURL,
  }) => {
    const barOwner = await signUpOwner(baseURL);
    const lateBar = await createVenue(barOwner, { name: 'The Late Bar', timeZone });
    const lateRole = await addRole(barOwner, { venueId: lateBar.id, name: 'Bar' });
    const barStaff = await addStaffMember(barOwner, lateBar.id, { name: 'Late Larry', roleId: lateRole.id });
    await setOpeningHours(barOwner, lateBar.id, { weekdays: [2], periods: [{ opensAt: '12:00', closesAt: '23:00' }] });
    await addShift(
      barOwner,
      { id: lateBar.id, timeZone },
      { staffMemberId: barStaff.id, date: day(roleWeek, 1), startTime: '17:00', endTime: '', untilClose: true },
    );
    await addClosedSpecialDay(barOwner, { venueId: lateBar.id, date: day(roleWeek, 1) });
    const barContext = await browser.newContext({ viewport: phone390, hasTouch: true, isMobile: true });
    const barPage = await barContext.newPage();
    await logIn(barPage, barOwner, 'The Late Bar');
    await barPage.goto(`/venues/${lateBar.id}/rota/${roleWeek}`);
    await barPage.getByRole('button', { name: /^Edit Late Larry's Shift on .*No close time/ }).click();
    const lateShift = barPage.getByRole('dialog', { name: 'Edit Shift' });
    await lateShift.locator('[data-shift-warnings]').getByRole('button', { expanded: false }).click();
    await expect(lateShift.locator('[data-shift-warnings]').getByText('No close time', { exact: true })).toBeVisible();
    await barContext.close();
    await barOwner.api.dispose();
  });
});
