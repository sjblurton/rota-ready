import AxeBuilder from '@axe-core/playwright';
import { addDays, formatLocalDate } from '@rota-ready/shared';
import { expect, test, type BrowserContext, type Page, type Response } from '@playwright/test';
import { fastForwardOnceApiIsIdle, openPageIn, screenshotStep, waitForAnimations, pickTime } from './journey-page';
import {
  addClosedSpecialDay,
  addDepartment,
  addRole,
  addShift,
  addStaffMember,
  changeShift,
  deleteShift,
  addUnavailableDate,
  setStaffMemberRoles,
  addUnavailableEveryWeek,
  createVenue,
  logIn,
  publishWeek,
  respondAsStaffMember,
  setStaffMemberHours,
  signUpOwner,
  staffLinkOf,
  thisWeekShownTo,
  setOpeningHours,
  type Owner,
} from './seed';

function isRotaRefetch(response: Response) {
  return response.url().includes('/rotas/') && response.request().method() === 'GET';
}

const venueName = 'The Plough';
const timeZone = 'Europe/London';
const minimumTapHeight = 44;
const phone360 = { width: 360, height: 740 };
const phone390 = { width: 390, height: 844 };
const phones = [phone360, phone390];
const longNames = [
  'Alexandrina Montgomery-Fitzgerald',
  'Bartholomew Featherstonehaugh',
  'Cordelia Wolstenholme-Smythe',
  'Demetrius Papadopoulos-Whittington',
  'Evangeline Cholmondeley-Warner',
  'Fitzwilliam Beauchamp-Hargreaves',
];
const departmentNames = [
  'Kitchen',
  'Front of house and the long bar',
  'Pastry and bakery production',
  'Events and outside catering',
  'Cleaning and maintenance crew',
];

function day(week: string, offset: number) {
  return addDays(week, offset);
}

test.describe.serial('The phone Rota', () => {
  let context: BrowserContext;
  let page: Page;
  let owner: Owner;
  let venueId: string;
  let draftWeek: string;
  let publishedWeek: string;
  let roleWeek: string;
  let pastWeek: string;
  const staffIds: string[] = [];

  function grid() {
    return page.getByRole('table', { name: 'Rota' });
  }

  async function sidewaysScroll() {
    return page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  }

  async function resizeAcrossTheBreakpoint(size: { width: number; height: number }) {
    await page.evaluate(() => {
      delete document.documentElement.dataset.breakpointCrossed;
      matchMedia('(min-width: 1024px)').addEventListener(
        'change',
        () => (document.documentElement.dataset.breakpointCrossed = ''),
        { once: true },
      );
    });
    await page.setViewportSize(size);
    await expect(page.locator('html')).toHaveAttribute('data-breakpoint-crossed', '');
    await page.clock.runFor(1000);
  }

  async function tableScrollsSideways() {
    return grid().evaluate((table) => {
      const container = table.parentElement;
      return container !== null && container.scrollWidth > container.clientWidth;
    });
  }

  async function openWeek(week: string) {
    await page.goto(`/venues/${venueId}/rota/${week}`);
    await expect(grid()).toBeVisible();
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone });
    venueId = venue.id;
    const chef = await addRole(owner, { venueId, name: 'Chef' });
    await addDepartment(owner, venueId, { name: departmentNames[1] ?? '', currentDepartmentName: 'Kitchen' });
    for (const name of departmentNames.slice(2)) {
      await addDepartment(owner, venueId, { name });
    }
    for (const name of longNames) {
      staffIds.push(
        (await addStaffMember(owner, venueId, { name, roleId: chef.id, email: `${staffIds.length}@example.com` })).id,
      );
    }
    context = await browser.newContext({
      viewport: phone390,
      hasTouch: true,
      isMobile: true,
      reducedMotion: 'reduce',
    });
    page = await openPageIn(context);
    await page.clock.install();
    await logIn(page, owner, venueName);
    draftWeek = addDays(await thisWeekShownTo(page, venueId), 7);
    publishedWeek = addDays(draftWeek, 7);
    roleWeek = addDays(draftWeek, 14);
    pastWeek = addDays(draftWeek, -14);
    const [first = '', second = '', third = '', fourth = '', fifth = '', sixth = ''] = staffIds;
    const venue2 = { id: venueId, timeZone };
    for (const offset of [0, 1, 2, 3, 4, 5, 6]) {
      await addShift(owner, venue2, {
        staffMemberId: first,
        date: day(draftWeek, offset),
        startTime: '11:00',
        endTime: '19:00',
      });
    }
    await addShift(owner, venue2, {
      staffMemberId: second,
      date: day(draftWeek, 2),
      startTime: '08:00',
      endTime: '14:00',
    });
    await addShift(owner, venue2, {
      staffMemberId: second,
      date: day(draftWeek, 2),
      startTime: '16:00',
      endTime: '23:00',
    });
    await setStaffMemberHours(owner, {
      venueId,
      staffMemberId: first,
      hours: { targetHours: 40, maximumHours: 60 },
    });
    await setStaffMemberHours(owner, {
      venueId,
      staffMemberId: sixth,
      hours: { targetHours: 37.5, maximumHours: 47.5 },
    });
    const waiter = await addRole(owner, { venueId, name: 'Waiter' });
    await setStaffMemberRoles(owner, {
      venueId,
      staffMemberId: sixth,
      roles: { roleIds: [chef.id, waiter.id], usualRoleId: chef.id },
    });
    await addShift(owner, venue2, {
      staffMemberId: sixth,
      date: day(roleWeek, 0),
      startTime: '10:00',
      endTime: '15:00',
      roleId: waiter.id,
    });
    await setStaffMemberHours(owner, {
      venueId,
      staffMemberId: third,
      hours: { targetHours: 8, maximumHours: 10 },
    });
    await addShift(owner, venue2, {
      staffMemberId: third,
      date: day(draftWeek, 1),
      startTime: '09:00',
      endTime: '22:00',
      notes: 'Deliveries',
    });
    await addUnavailableDate(owner, { venueId, staffMemberId: fourth, dates: { firstDate: day(draftWeek, 3) } });
    await addUnavailableEveryWeek(owner, {
      venueId,
      staffMemberId: fifth,
      entry: { days: 'friday', time: 'before', endsAt: '12:00' },
    });
    await addClosedSpecialDay(owner, { venueId, date: day(draftWeek, 6) });
    const confirmedShift = await addShift(owner, venue2, {
      staffMemberId: first,
      date: day(publishedWeek, 0),
      startTime: '11:00',
      endTime: '19:00',
    });
    const declinedShift = await addShift(owner, venue2, {
      staffMemberId: sixth,
      date: day(publishedWeek, 1),
      startTime: '10:00',
      endTime: '16:00',
    });
    await addShift(owner, venue2, {
      staffMemberId: second,
      date: day(publishedWeek, 2),
      startTime: '12:00',
      endTime: '18:00',
    });
    await addUnavailableDate(owner, {
      venueId,
      staffMemberId: sixth,
      dates: { firstDate: day(draftWeek, 5), note: 'Wedding' },
    });
    await addShift(owner, venue2, {
      staffMemberId: sixth,
      date: day(draftWeek, 5),
      startTime: '12:00',
      endTime: '18:00',
    });
    await addShift(owner, venue2, {
      staffMemberId: second,
      date: day(pastWeek, 0),
      startTime: '10:00',
      endTime: '12:00',
    });
    const declinedWithoutReason = await addShift(owner, venue2, {
      staffMemberId: fifth,
      date: day(publishedWeek, 3),
      startTime: '11:00',
      endTime: '15:00',
    });
    await publishWeek(owner, { venueId, weekStart: pastWeek });
    await publishWeek(owner, { venueId, weekStart: publishedWeek });
    await respondAsStaffMember(owner, {
      staffLink: await staffLinkOf(owner, { venueId, staffMemberId: first }),
      shiftId: confirmedShift.id,
      response: { response: 'confirmed' },
    });
    await respondAsStaffMember(owner, {
      staffLink: await staffLinkOf(owner, { venueId, staffMemberId: fifth }),
      shiftId: declinedWithoutReason.id,
      response: { response: 'declined' },
    });
    await respondAsStaffMember(owner, {
      staffLink: await staffLinkOf(owner, { venueId, staffMemberId: sixth }),
      shiftId: declinedShift.id,
      response: { response: 'declined', declineReason: 'Away' },
    });
  });

  test.afterAll(async () => {
    await context.close();
    await owner.api.dispose();
  });

  for (const phone of phones) {
    test(`fits ${phone.width} px with a full Week, long names and five Departments, and shows each Shift once`, async ({
      browserName,
    }, testInfo) => {
      await page.setViewportSize(phone);
      await openWeek(draftWeek);
      expect(await sidewaysScroll()).toBeLessThanOrEqual(0);
      const table = await grid().boundingBox();
      expect(table?.x).toBeGreaterThanOrEqual(0);
      expect((table?.x ?? 0) + (table?.width ?? 0)).toBeLessThanOrEqual(phone.width);
      await expect(grid()).toHaveCount(1);
      await expect(page.getByRole('button', { name: /^Edit .* Shift on/ })).toHaveCount(11);
      await expect(page.getByRole('combobox', { name: 'Departments' })).toHaveValue(/.+/);
      await screenshotStep(page, { browserName, testInfo, name: String(phone.width) });
    });
  }

  test('shows the Department in a dropdown with its status, and changes Department from it', async () => {
    await page.setViewportSize(phone390);
    await openWeek(draftWeek);
    await expect(page.getByRole('tablist', { name: 'Departments' })).toHaveCount(0);
    const departments = page.getByRole('combobox', { name: 'Departments' });
    await expect(departments.locator('option:checked')).toHaveText('Kitchen (Draft)');
    await departments.selectOption({ label: 'Pastry and bakery production (Draft)' });
    await expect(page).toHaveURL(/department=/);
    await expect(departments.locator('option:checked')).toHaveText('Pastry and bakery production (Draft)');
    await expect(page.getByRole('main')).toContainText('Nobody is on this Rota yet');
  });

  test('shows the Department chosen with the arrow keys straight away, while the Rota loads', async () => {
    await page.setViewportSize(phone390);
    await openWeek(draftWeek);
    const departments = page.getByRole('combobox', { name: 'Departments' });
    const third = await departments.locator('option').nth(2).getAttribute('value');
    const { promise: released, resolve: release }: PromiseWithResolvers<void> = Promise.withResolvers();
    await page.route(/\/departments\/[^/]+\/rotas\/[^/]+$/, async (route) => {
      await released;
      await route.continue();
    });
    await departments.focus();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    await expect(departments).toHaveValue(third ?? '');
    release();
    await expect(page).toHaveURL(new RegExp(`department=${third ?? ''}`));
    await expect(departments).toHaveValue(third ?? '');
    await page.unroute(/\/departments\/[^/]+\/rotas\/[^/]+$/);
  });

  test('makes every tap target at least 44 px high', async () => {
    await page.setViewportSize(phone360);
    await openWeek(draftWeek);
    const heights = await grid()
      .getByRole('button')
      .evaluateAll((buttons) => buttons.map((button) => button.getBoundingClientRect().height));
    expect(heights.length).toBeGreaterThan(30);
    expect(Math.min(...heights)).toBeGreaterThanOrEqual(minimumTapHeight);
    const widths = await grid()
      .getByRole('button')
      .evaluateAll((buttons) => buttons.map((button) => Math.floor(button.getBoundingClientRect().width)));
    test
      .info()
      .annotations.push({ type: 'narrowest tap target at 360 px', description: `${Math.min(...widths)} px wide` });
  });

  test('names each Shift with its warning, note, and answer', async ({ browserName }, testInfo) => {
    await openWeek(draftWeek);
    const third = longNames[2] ?? '';
    const tuesdayShown = formatLocalDate(day(draftWeek, 1));
    await expect(
      grid().getByRole('button', {
        name: new RegExp(
          String.raw`^Edit ${third}'s Shift on ${tuesdayShown}, 09:00–22:00\. has a warning, has a note`,
        ),
      }),
    ).toBeVisible();
    await openWeek(publishedWeek);
    await expect(
      grid().getByRole('button', {
        name: new RegExp(String.raw`^Edit ${longNames[0] ?? ''}'s Shift on .*\. Seen`),
      }),
    ).toBeVisible();
    await expect(
      grid().getByRole('button', {
        name: new RegExp(String.raw`^Edit ${longNames[5] ?? ''}'s Shift on .*\. Declined`),
      }),
    ).toBeVisible();
    await screenshotStep(page, { browserName, testInfo, name: 'published' });
  });

  test('marks Off, part-day Unavailable and a closed day, each with a name', async () => {
    await openWeek(draftWeek);
    const fourth = longNames[3] ?? '';
    await expect(grid().getByRole('button', { name: new RegExp(`^Add Shift for ${fourth}.*Unavailable$`) })).toHaveText(
      'Off',
    );
    const fridayShown = formatLocalDate(day(draftWeek, 4));
    await expect(
      grid().getByRole('button', {
        name: new RegExp(String.raw`^Add Shift for ${longNames[4] ?? ''}, ${fridayShown}\. Unavailable until 12:00`),
      }),
    ).toBeVisible();
    await expect(grid().getByRole('columnheader').nth(6).getByRole('img', { name: 'Closed' })).toBeVisible();
  });

  test('explains part-day Unavailable in the key with the phone words', async () => {
    await openWeek(draftWeek);
    await page.getByRole('button', { name: 'Key', exact: true }).click();
    await expect(page.getByRole('list', { name: 'Key' })).toContainText(
      'Unavailable part of the day: tap the day to see the times',
    );
  });

  test('shows every line of an open key and warnings list when the screen gets narrower', async () => {
    await page.setViewportSize({ width: 800, height: phone360.height });
    await openWeek(draftWeek);
    await page
      .getByRole('status')
      .getByRole('button', { name: /^\d+ warnings?$/ })
      .click();
    await expect(page.getByRole('list', { name: 'Other warnings' })).toBeVisible();
    await page.getByRole('button', { name: 'Key', exact: true }).click();
    await expect(page.getByRole('list', { name: 'Key' })).toBeVisible();

    await page.setViewportSize(phone360);

    for (const name of [/^Key$/, /^\d+ warnings?$/]) {
      const region = page.getByRole('region', { name });
      await expect
        .poll(async () => {
          const opened = await region.boundingBox();
          const lastLine = await region.getByRole('listitem').last().boundingBox();
          if (!opened || !lastLine) {
            return false;
          }
          return lastLine.y + lastLine.height <= opened.y + opened.height;
        })
        .toBe(true);
    }
    await page.setViewportSize(phone390);
  });

  test('keeps the key and the warnings to one line each until they are tapped', async ({ browserName }, testInfo) => {
    await openWeek(draftWeek);
    const key = page.getByRole('button', { name: 'Key', exact: true });
    const warnings = page.getByRole('status').getByRole('button', { name: /^\d+ warnings?$/ });
    const warningList = page.getByRole('list', { name: /warnings/i });
    for (const line of [key, warnings]) {
      await expect(line).toHaveAttribute('aria-expanded', 'false');
      const height = (await line.boundingBox())?.height;
      expect(height).toBeGreaterThanOrEqual(minimumTapHeight);
      expect(height).toBeLessThan(minimumTapHeight * 1.5);
    }
    await expect(page.getByRole('list', { name: 'Key' })).toHaveCount(0);
    await expect(warningList).toHaveCount(0);
    await screenshotStep(page, { browserName, testInfo, name: 'key-and-warnings-closed' });

    await warnings.click();

    await expect(page.getByText('You can still save and Publish.')).toBeVisible();
    await expect(warningList.first()).toBeVisible();
    expect(await sidewaysScroll()).toBeLessThanOrEqual(0);
    await screenshotStep(page, { browserName, testInfo, name: 'warnings-open' });

    await warnings.click();

    await expect(warningList).toHaveCount(0);
  });

  test('keeps the days in view while scrolling down', async () => {
    await openWeek(draftWeek);
    await page.evaluate(() => window.scrollTo(0, 1500));
    const head = await grid().getByRole('columnheader').first().boundingBox();
    expect(head?.y).toBeGreaterThanOrEqual(0);
    expect(head?.y).toBeLessThan(2);
    await page.evaluate(() => window.scrollTo(0, 0));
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
    await edit.getByLabel('Notes (optional)').fill('Mine');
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
    await expect(page.getByRole('dialog')).toHaveCount(0);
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

  test('names Not seen without drawing a mark, and does not show it as Seen', async () => {
    await openWeek(publishedWeek);
    const pending = grid().getByRole('button', {
      name: new RegExp(String.raw`^Edit ${longNames[1] ?? ''}'s Shift on .*\. Not seen`),
    });
    await expect(pending).toBeVisible();
    await expect(pending.locator('svg')).toHaveCount(0);
    await expect(
      grid().getByRole('button', { name: new RegExp(`^Edit ${longNames[1] ?? ''}'s Shift on .*Seen`) }),
    ).toHaveCount(0);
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

  test('shows the Decline Reason in Edit Shift', async () => {
    await openWeek(publishedWeek);
    await grid()
      .getByRole('button', { name: new RegExp(String.raw`^Edit ${longNames[5] ?? ''}'s Shift on .*\. Declined`) })
      .click();
    await expect(page.getByRole('dialog', { name: 'Edit Shift' })).toContainText('Declined: Away');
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

  test('names a Role that is not the usual one in the Shift name', async () => {
    await openWeek(roleWeek);
    await expect(
      grid().getByRole('button', { name: new RegExp(`^Edit ${longNames[5] ?? ''}'s Shift on .*Waiter`) }),
    ).toBeVisible();
  });

  test('shows the hours against the target, on the line of the name, with no separate maximum', async () => {
    await openWeek(draftWeek);
    const first = grid().getByRole('button', { name: new RegExp(`^${longNames[0] ?? ''}`) });
    await expect(first).toHaveAccessibleName(/56h of 40h$/);
    await expect(first).not.toContainText('max');
  });

  test('keeps every box in a row the same height, and opens Add a Shift from a closed day', async () => {
    await openWeek(draftWeek);
    const third = longNames[2] ?? '';
    const row = grid()
      .getByRole('row')
      .filter({ has: page.getByRole('button', { name: new RegExp(third) }) });
    const boxes = row.last().getByRole('button');
    await expect(boxes).toHaveCount(7);
    const heights = await boxes.evaluateAll((all) => all.map((box) => Math.round(box.getBoundingClientRect().height)));
    expect(new Set(heights).size).toBe(1);
    await boxes.nth(6).click();
    await expect(page.getByRole('dialog', { name: 'Add a Shift' })).toBeVisible();
    await page.keyboard.press('Escape');
  });

  test('draws every plus at 3:1 or more on an empty, a past and a closed box', async () => {
    async function faintestPlus() {
      return grid()
        .getByRole('button', { name: /^Add Shift/ })
        .evaluateAll((buttons) => {
          const context = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
          function luminanceOf(...colours: string[]) {
            if (!context) {
              throw new Error('no canvas');
            }
            for (const colour of colours) {
              context.fillStyle = colour;
              context.fillRect(0, 0, 1, 1);
            }
            const [red = 0, green = 0, blue = 0] = [...context.getImageData(0, 0, 1, 1).data].map((channel) => {
              const share = channel / 255;
              return share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
            });
            return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
          }
          return Math.min(
            ...buttons.flatMap((button) => {
              const plus = button.querySelector('svg');
              const style = getComputedStyle(button);
              if (!plus || style.backgroundImage !== 'none') {
                return [];
              }
              const box = luminanceOf(style.backgroundColor);
              const mark = luminanceOf(style.backgroundColor, getComputedStyle(plus).color);
              return [(box + 0.05) / (mark + 0.05)];
            }),
          );
        });
    }
    await openWeek(draftWeek);
    expect(await faintestPlus()).toBeGreaterThanOrEqual(3);
    await openWeek(pastWeek);
    expect(await faintestPlus()).toBeGreaterThanOrEqual(3);
  });

  test('clears Add another when the Rota changes, so going Back and Forward does not bring it back', async () => {
    await openWeek(draftWeek);
    await grid()
      .getByRole('button', { name: new RegExp(`^Edit ${longNames[0] ?? ''}'s Shift on`) })
      .first()
      .click();
    await page.getByRole('dialog', { name: 'Edit Shift' }).getByRole('button', { name: 'Add another Shift' }).click();
    await expect(page.getByRole('dialog', { name: 'Add a Shift' })).toBeVisible();
    await page.getByRole('link', { name: 'Next Week', includeHidden: true }).dispatchEvent('click');
    await expect(page).toHaveURL(new RegExp(publishedWeek));
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.goBack();
    await expect(page).toHaveURL(new RegExp(draftWeek));
    await page.goForward();
    await expect(page).toHaveURL(new RegExp(publishedWeek));
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('does not open Add a Shift when Edit Shift is cancelled while Add another Shift is still saving', async () => {
    await openWeek(roleWeek);
    await page.route('**/shifts/*', async (route) => {
      if (route.request().method() === 'PATCH') {
        await new Promise((resolve) => setTimeout(resolve, 1500));
      }
      await route.continue();
    });
    await grid()
      .getByRole('button', { name: new RegExp(`^Edit ${longNames[5] ?? ''}'s Shift on`) })
      .click();
    const edit = page.getByRole('dialog', { name: 'Edit Shift' });
    await edit.getByLabel('Notes (optional)').fill('Slow save');
    const saved = page.waitForResponse((response) => response.request().method() === 'PATCH');
    const refetched = page.waitForResponse(isRotaRefetch);
    await edit.getByRole('button', { name: 'Add another Shift' }).click();
    await edit.getByRole('button', { name: 'Cancel' }).click();
    await saved;
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await refetched;
    await fastForwardOnceApiIsIdle(page, 500);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.unroute('**/shifts/*');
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
    await expect(edit).toContainText(`${longNames[3] ?? ''} is Unavailable`);
    await edit.getByLabel('Staff Member').selectOption({ label: longNames[0] ?? '' });
    await expect(edit).not.toContainText('is Unavailable');
    await page.keyboard.press('Escape');
  });

  for (const size of [phone360, { width: 834, height: 1112 }]) {
    test(`keeps Edit Shift with an Unavailable notice on the screen at ${size.width} px`, async ({
      browserName,
    }, testInfo) => {
      await page.setViewportSize(size.width === 360 ? { width: 360, height: 740 } : size);
      await openWeek(draftWeek);
      const saturdayDate = day(draftWeek, 5);
      await grid()
        .getByRole('button', {
          name: new RegExp(`^Edit ${longNames[5] ?? ''}'s Shift on ${formatLocalDate(saturdayDate)}`),
        })
        .click();
      const edit = page.getByRole('dialog', { name: 'Edit Shift' });
      await expect(edit).toContainText('is Unavailable');
      await screenshotStep(page, { browserName, testInfo, name: `edit-shift-${size.width}` });
      const viewport = page.viewportSize();
      const box = await edit.boundingBox();
      expect(box?.y).toBeGreaterThanOrEqual(0);
      expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual((viewport?.height ?? 0) + 1);
      const save = await edit.getByRole('button', { name: 'Save changes' }).boundingBox();
      expect((save?.y ?? 0) + (save?.height ?? 0)).toBeLessThanOrEqual((viewport?.height ?? 0) + 1);
      await page.keyboard.press('Escape');
      await page.setViewportSize(phone390);
    });
  }

  test('keeps an open Shift dialog and what was typed when the window crosses 1024 px', async () => {
    await page.setViewportSize({ width: 800, height: 900 });
    await openWeek(draftWeek);
    await grid()
      .getByRole('button', { name: new RegExp(`^Edit ${longNames[0] ?? ''}'s Shift on`) })
      .first()
      .click();
    const edit = page.getByRole('dialog', { name: 'Edit Shift' });
    await edit.getByLabel('Notes (optional)').fill('Typed before the swap');
    await resizeAcrossTheBreakpoint({ width: 1280, height: 900 });
    await expect(edit).toBeVisible();
    await expect(edit.getByLabel('Notes (optional)')).toHaveValue('Typed before the swap');
    await page.keyboard.press('Escape');
    await expect(page.getByRole('combobox', { name: 'Departments' })).toHaveCount(0);
    await page.setViewportSize(phone390);
    await expect(page.getByRole('combobox', { name: 'Departments' })).toBeVisible();
  });

  test('keeps every Edit Shift button inside the dialog on a tablet held upright', async () => {
    await page.setViewportSize({ width: 834, height: 1112 });
    await openWeek(draftWeek);
    await grid()
      .getByRole('button', { name: new RegExp(`^Edit ${longNames[2] ?? ''}'s Shift on`) })
      .click();
    const dialog = page.getByRole('dialog', { name: 'Edit Shift' });
    await expect(dialog).toBeVisible();
    await waitForAnimations(dialog);
    const box = await dialog.boundingBox();
    const buttons = dialog.getByRole('button');
    for (let index = 0; index < (await buttons.count()); index++) {
      const button = await buttons.nth(index).boundingBox();
      expect((button?.x ?? 0) + (button?.width ?? 0)).toBeLessThanOrEqual((box?.x ?? 0) + (box?.width ?? 0) + 1);
    }
    await page.keyboard.press('Escape');
    await page.setViewportSize(phone390);
  });

  test('keeps the page, not just the grid, when the window crosses 1024 px with several Departments', async () => {
    await page.setViewportSize(phone390);
    await openWeek(draftWeek);
    await page.getByRole('heading', { name: /^Week of/ }).evaluate((heading) => {
      heading.dataset.kept = 'yes';
    });
    await page.setViewportSize({ width: 1280, height: 720 });
    await expect(page.getByRole('tablist', { name: 'Departments' })).toBeVisible();
    await expect(page.getByRole('heading', { name: /^Week of/ })).toHaveAttribute('data-kept', 'yes');
    await page.setViewportSize(phone390);
    await expect(page.getByRole('combobox', { name: 'Departments' })).toBeVisible();
    await expect(page.getByRole('heading', { name: /^Week of/ })).toHaveAttribute('data-kept', 'yes');
  });

  test('opens Add a Shift for the new person when Add another Shift follows moving the Shift to them', async () => {
    await page.setViewportSize(phone390);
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
    await expect(another).toContainText(`${sixth}, ${tuesday}`);
    await page.keyboard.press('Escape');
    const moved = grid().getByRole('button', { name: new RegExp(`${sixth}'s Shift on ${tuesday}, 09:00–13:00`) });
    await expect(moved).toBeVisible();
    await expect(moved).toBeFocused();
  });

  test('keeps an open dialog when a full-page screenshot is taken on a computer', async () => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await openWeek(draftWeek);
    await grid()
      .getByRole('button', { name: new RegExp(`^Add Shift for ${longNames[3] ?? ''}`) })
      .first()
      .click();
    await expect(page.getByRole('dialog', { name: 'Add a Shift' })).toBeVisible();
    await page.screenshot({ fullPage: true });
    await expect(page.getByRole('dialog', { name: 'Add a Shift' })).toBeVisible();
    await page.keyboard.press('Escape');
    await page.setViewportSize(phone390);
  });

  test('keeps Remove from this Rota reachable from the name, on a row with no Shifts', async () => {
    await openWeek(draftWeek);
    const fourth = longNames[3] ?? '';
    await expect(grid().getByRole('button', { name: `Remove ${fourth} from this week` })).toHaveCount(0);
    await grid()
      .getByRole('button', { name: new RegExp(`^${fourth}`) })
      .click();
    const panel = page.getByRole('dialog', { name: fourth });
    await expect(panel.getByRole('button', { name: `Remove ${fourth} from the Rota` })).toBeVisible();
    await page.keyboard.press('Escape');
  });

  test('has no serious colour or other accessibility violations at 360 px', async () => {
    await page.setViewportSize(phone360);
    await openWeek(draftWeek);
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
    expect(
      violations
        .filter(({ impact }) => impact === 'serious' || impact === 'critical')
        .map(({ id, nodes }) => `${id}: ${nodes.map(({ html }) => html).join(' | ')}`),
    ).toEqual([]);
    await openWeek(publishedWeek);
    const published = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
    expect(
      published.violations
        .filter(({ impact }) => impact === 'serious' || impact === 'critical')
        .map(({ id, nodes }) => `${id}: ${nodes.map(({ html }) => html).join(' | ')}`),
    ).toEqual([]);
  });

  test('keeps an open Remove from this Rota confirmation when the window crosses 1024 px', async () => {
    await page.setViewportSize({ width: 800, height: 900 });
    await openWeek(draftWeek);
    await grid()
      .getByRole('button', { name: new RegExp(`^${longNames[2] ?? ''}`) })
      .click();
    await page.getByRole('button', { name: `Remove ${longNames[2] ?? ''} from the Rota` }).click();
    const confirmation = page.getByRole('alertdialog');
    await expect(confirmation).toBeVisible();
    await resizeAcrossTheBreakpoint({ width: 1280, height: 900 });
    await expect(confirmation).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(confirmation).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(page.getByRole('tablist', { name: 'Departments' })).toBeVisible();
    await page.setViewportSize(phone390);
    await expect(page.getByRole('combobox', { name: 'Departments' })).toBeVisible();
  });

  test('keeps a long name and its hours on one line at 360 px, and opens the panel from the hours', async () => {
    await page.setViewportSize(phone360);
    await openWeek(draftWeek);
    const name = grid().getByText(longNames[5] ?? '', { exact: true });
    const hours = grid().getByText(/of 37h 30m$/);
    await expect(hours).toBeVisible();
    const nameBox = await name.boundingBox();
    const hoursBox = await hours.boundingBox();
    expect((nameBox?.x ?? 0) + (nameBox?.width ?? 0)).toBeLessThanOrEqual(hoursBox?.x ?? 0);
    expect(hoursBox?.y).toBeLessThan((nameBox?.y ?? 0) + (nameBox?.height ?? 0));
    expect((hoursBox?.x ?? 0) + (hoursBox?.width ?? 0)).toBeLessThanOrEqual(phone360.width);
    expect(await hours.evaluate((line) => line.scrollWidth > line.clientWidth)).toBe(false);
    expect(await sidewaysScroll()).toBeLessThanOrEqual(0);
    await hours.tap();
    await expect(page.getByRole('dialog', { name: longNames[5] ?? '' })).toBeVisible();
    await expect(page.locator('[data-slot="popover-content"]')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await page.setViewportSize(phone390);
  });

  test('puts focus on the new Shift after a Shift is added to an empty day', async () => {
    await page.setViewportSize(phone390);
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

  test('says in Edit Shift what Changed means, in words, on a phone', async () => {
    await openWeek(publishedWeek);
    const second = longNames[1] ?? '';
    await grid()
      .getByRole('button', { name: new RegExp(`^Edit ${second}'s Shift on`) })
      .click();
    const edit = page.getByRole('dialog', { name: 'Edit Shift' });
    await expect(edit.getByText('Changed', { exact: true })).toHaveCount(0);
    await pickTime(edit, 'End', '17:00');
    await edit.getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await grid()
      .getByRole('button', { name: new RegExp(`^Edit ${second}'s Shift on`) })
      .click();
    await expect(page.getByRole('dialog', { name: 'Edit Shift' }).getByText('Changed', { exact: true })).toBeVisible();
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
    await expect(page.getByRole('dialog', { name: 'Edit Shift' }).getByText('Not seen', { exact: true })).toBeVisible();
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
    await expect(add).toContainText(`${fourth} is Unavailable`);
    await expect(add).not.toContainText(`Unavailable: ${fourth}`);
    await pickTime(add, 'Start', '09:00');
    await pickTime(add, 'End', '12:00');
    await expect(add).toContainText(`${fourth} is Unavailable`);
    await expect(add).not.toContainText(`Unavailable: ${fourth}`);
    await page.keyboard.press('Escape');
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
    await expect(edit).toContainText('is Unavailable');
    await expect(edit).not.toContainText('Unavailable: ');
    await expect(edit).toContainText('Wedding');
    await page.keyboard.press('Escape');
  });

  test('does not open Add a Shift when Cancel is clicked and the save returns while the dialog closes', async () => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await openWeek(roleWeek);
    const { promise: released, resolve: release }: PromiseWithResolvers<void> = Promise.withResolvers();
    await page.route('**/shifts/*', async (route) => {
      if (route.request().method() === 'PATCH') {
        await released;
      }
      await route.continue();
    });
    await grid()
      .getByRole('button', { name: new RegExp(`^Edit ${longNames[5] ?? ''}'s Shift on`) })
      .click();
    const edit = page.getByRole('dialog', { name: 'Edit Shift' });
    await edit.getByLabel('Notes (optional)').fill('Returns while closing');
    const saved = page.waitForResponse((response) => response.request().method() === 'PATCH');
    const refetched = page.waitForResponse(isRotaRefetch);
    await edit.getByRole('button', { name: 'Add another Shift' }).click();
    await edit.getByRole('button', { name: 'Cancel' }).click();
    release();
    await saved;
    await refetched;
    await fastForwardOnceApiIsIdle(page, 700);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.unroute('**/shifts/*');
    await page.emulateMedia({ reducedMotion: 'reduce' });
  });

  test('does not open Add a Shift when Edit Shift is reopened while closing and the earlier save returns', async () => {
    const size = page.viewportSize() ?? phone390;
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.setViewportSize(phone390);
    await openWeek(roleWeek);
    const slowClose = await page.addStyleTag({
      content:
        '@keyframes slow-close { to { opacity: 0.9 } } [data-slot="dialog-content"][data-state="closed"] { animation: slow-close 3s !important; }',
    });
    const { promise: released, resolve: release }: PromiseWithResolvers<void> = Promise.withResolvers();
    await page.route('**/shifts/*', async (route) => {
      if (route.request().method() === 'PATCH') {
        await released;
      }
      await route.continue();
    });
    const shiftButton = page.getByRole('button', {
      name: new RegExp(`^Edit ${longNames[5] ?? ''}'s Shift on`),
      includeHidden: true,
    });
    await shiftButton.click();
    const edit = page.getByRole('dialog', { name: 'Edit Shift' });
    await edit.getByLabel('Notes (optional)').fill('Returns after reopening');
    const saved = page.waitForResponse((response) => response.request().method() === 'PATCH');
    const refetched = page.waitForResponse(isRotaRefetch);
    await edit.getByRole('button', { name: 'Add another Shift' }).click();
    await page.keyboard.press('Escape');
    await expect(edit).toHaveAttribute('data-state', 'closed');
    await shiftButton.dispatchEvent('click');
    await expect(edit).toHaveAttribute('data-state', 'open');
    release();
    await saved;
    await refetched;
    await fastForwardOnceApiIsIdle(page, 700);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.unroute('**/shifts/*');
    await slowClose.evaluate((style: Element) => style.remove());
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize(size);
  });

  test('says Declined in Edit Shift when there is no reason', async () => {
    await openWeek(publishedWeek);
    await grid()
      .getByRole('button', { name: new RegExp(String.raw`^Edit ${longNames[4] ?? ''}'s Shift on .*\. Declined`) })
      .click();
    const edit = page.getByRole('dialog', { name: 'Edit Shift' });
    await expect(edit.getByText('Declined', { exact: true })).toBeVisible();
    await expect(edit).not.toContainText('Declined:');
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
    await expect(
      barPage.getByRole('dialog', { name: 'Edit Shift' }).getByText('No close time', { exact: true }),
    ).toBeVisible();
    await barContext.close();
    await barOwner.api.dispose();
  });

  test('keeps Add a Shift and what was typed when a refresh brings in a Shift for that day', async () => {
    const other = await openPageIn(context);
    await other.clock.install();
    await other.goto(`/venues/${venueId}/rota/${publishedWeek}`);
    await other.setViewportSize(phone390);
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
    await expect(
      other.getByRole('button', { name: new RegExp(`${fifth}'s Shift on ${saturday}, 13:00–17:00`) }),
    ).toBeVisible();
    await expect(other.getByRole('button', { name: `Add Shift for ${fifth}, ${saturday}` })).toHaveCount(0);
    await other.close();
  });

  test('keeps the computer grid, with its tabs, on a computer and a tablet held sideways, and the phone grid on a tablet held upright', async () => {
    for (const [size, computer] of [
      [{ width: 1280, height: 720 }, true],
      [{ width: 1194, height: 834 }, true],
      [{ width: 1024, height: 768 }, true],
      [{ width: 834, height: 1194 }, false],
    ] as const) {
      await page.setViewportSize(size);
      await openWeek(draftWeek);
      await expect(page.getByRole('tablist', { name: 'Departments' })).toHaveCount(computer ? 1 : 0);
      await expect(grid().getByRole('columnheader')).toHaveCount(computer ? 8 : 7);
      expect(await sidewaysScroll()).toBeLessThanOrEqual(0);
      expect(computer && (await tableScrollsSideways())).toBe(false);
    }
  });
});
