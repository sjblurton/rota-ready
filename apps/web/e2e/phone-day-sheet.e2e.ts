import { addDays, formatLocalDate } from '@rota-ready/shared';
import { expect, test, type BrowserContext, type Locator, type Page, type Route } from '@playwright/test';
import {
  openJourneyPage,
  openPageIn,
  phoneOptions,
  pickTime,
  screenshotCloseUp,
  screenshotStep,
  waitForAnimations,
} from './journey-page';
import {
  addRole,
  addRotaRow,
  addShift,
  addSpecialDay,
  addStaffMember,
  addUnavailableDate,
  addUnavailableEveryWeek,
  changeShift,
  deleteShift,
  publishWeek,
  createVenue,
  logIn,
  setStaffMemberHours,
  staffMemberNamed,
  signUpOwner,
  thisWeekShownTo,
  type Owner,
} from './seed';
import { resizeWindow } from './resize-window';

const venueName = 'The Red Lion';
const timeZone = 'Europe/London';
const phone = { width: 390, height: 844 };
const computer = { width: 1280, height: 900 };
function holdWhenArmed(isHeld: (method: string, pathname: string) => boolean) {
  let release: (() => void) | undefined;
  let isArmed = false;
  const held = new Promise<void>((resolve) => (release = resolve));
  return {
    arm: () => {
      isArmed = true;
    },
    release: () => release?.(),
    route: async (route: Route) => {
      if (isArmed && isHeld(route.request().method(), new URL(route.request().url()).pathname)) {
        await held;
      }
      await route.continue();
    },
  };
}

const MONDAY = 0;
const TUESDAY = 1;
const WEDNESDAY = 2;

test.describe.serial('The day sheet', () => {
  let context: BrowserContext;
  let page: Page;
  let owner: Owner;
  let venueId: string;
  let week: string;
  let tuesday: string;

  function grid() {
    return page.getByRole('table', { name: 'Rota' });
  }

  function sheet() {
    return page.getByRole('dialog', { name: formatLocalDate(tuesday) });
  }

  function working() {
    return sheet().getByRole('list', { name: 'Working', exact: true }).getByRole('listitem');
  }

  function notWorking() {
    return sheet().getByRole('list', { name: 'Not working', exact: true }).getByRole('listitem');
  }

  type Times = { start: string; end: string };

  async function chooseTimes(dialog: Locator, { start, end }: Times) {
    await pickTime(dialog, 'Start', start);
    await pickTime(dialog, 'End', end);
  }

  async function openTuesday() {
    await page.goto(`/venues/${venueId}/rota/${week}`);
    await expect(grid()).toBeVisible();
    await grid().getByRole('columnheader').nth(TUESDAY).getByRole('button').click();
    await expect(sheet()).toBeVisible();
    await waitForAnimations(sheet());
  }

  async function resizeToComputer() {
    await page.evaluate(() => {
      matchMedia('(min-width: 1024px)').addEventListener(
        'change',
        () => (document.documentElement.dataset.breakpointCrossed = ''),
        { once: true },
      );
    });
    await resizeWindow(page, computer);
    await expect(page.locator('html')).toHaveAttribute('data-breakpoint-crossed', '');
    await page.clock.runFor(1000);
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone });
    venueId = venue.id;
    const headChef = await addRole(owner, { venueId, name: 'Head Chef' });
    const chef = await addRole(owner, { venueId, name: 'Chef' });
    const people = new Map<string, string>();
    const staff: [name: string, roleId: string][] = [
      ['Priya Shah', headChef.id],
      ['Dan Price', chef.id],
      ['Ellie Ward', chef.id],
      ['Leo Grant', chef.id],
      ['Marek Nowak', chef.id],
      ['Tom Okafor', chef.id],
      ['Kit Morgan', chef.id],
    ];
    for (const [name, roleId] of staff) {
      const staffMember = await addStaffMember(owner, venueId, { name, roleId });
      people.set(name, staffMember.id);
    }
    const idOf = (name: string) => people.get(name) ?? '';
    context = await browser.newContext({ viewport: phone, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
    page = await openPageIn(context);
    await logIn(page, owner, venueName);
    week = addDays(await thisWeekShownTo(page, venueId), 7);
    tuesday = addDays(week, TUESDAY);
    const venueRef = { id: venueId, timeZone };
    const shift = (name: string, offset: number, [startTime, endTime]: [string, string]) =>
      addShift(owner, venueRef, {
        staffMemberId: idOf(name),
        date: addDays(week, offset),
        startTime,
        endTime,
      });
    await shift('Priya Shah', TUESDAY, ['11:00', '19:00']);
    await shift('Dan Price', TUESDAY, ['11:00', '16:00']);
    await shift('Ellie Ward', MONDAY, ['08:00', '16:00']);
    await shift('Marek Nowak', MONDAY, ['08:00', '16:00']);
    await shift('Tom Okafor', WEDNESDAY, ['14:00', '20:00']);
    await shift('Kit Morgan', WEDNESDAY, ['14:00', '20:00']);
    await addRotaRow(owner, venueId, {
      departmentName: 'Main',
      weekStart: week,
      staffMemberId: idOf('Leo Grant'),
    });
    const hours: [name: string, target: number, maximum: number][] = [
      ['Priya Shah', 40, 48],
      ['Dan Price', 15, 20],
      ['Ellie Ward', 20, 30],
      ['Leo Grant', 24, 30],
      ['Marek Nowak', 8, 8],
      ['Tom Okafor', 35, 45],
      ['Kit Morgan', 12, 15],
    ];
    for (const [name, targetHours, maximumHours] of hours) {
      await setStaffMemberHours(owner, {
        venueId,
        staffMemberId: idOf(name),
        hours: { targetHours, maximumHours },
      });
    }
    await addUnavailableEveryWeek(owner, {
      venueId,
      staffMemberId: idOf('Tom Okafor'),
      entry: { days: 'tuesday', time: 'before', endsAt: '12:00' },
    });
    await addUnavailableEveryWeek(owner, {
      venueId,
      staffMemberId: idOf('Priya Shah'),
      entry: { days: 'tuesday', time: 'after', startsAt: '22:00' },
    });
    await addUnavailableDate(owner, {
      venueId,
      staffMemberId: idOf('Kit Morgan'),
      dates: { firstDate: tuesday, note: 'Holiday' },
    });
  });

  test.afterAll(async () => {
    await context.close();
    await owner.api.dispose();
  });

  test('opens from a day heading with who works, in order of start time, and who could', async ({
    browserName,
  }, testInfo) => {
    await openTuesday();
    await expect(sheet()).toContainText('2 working');
    await expect(working()).toHaveText([/^Dan Price\s*Chef, 11:00.16:00/, /^Priya Shah\s*Head Chef, 11:00.19:00/]);
    await screenshotStep(page, { browserName, testInfo });
    await screenshotCloseUp(sheet(), { name: 'sheet', browserName, testInfo });
  });

  test('orders who could by free and furthest below target, then partly and all day Unavailable', async () => {
    await openTuesday();
    await expect(notWorking()).toHaveText([/^Leo Grant/, /^Ellie Ward/, /^Marek Nowak/, /^Tom Okafor/, /^Kit Morgan/]);
    await expect(notWorking().nth(0)).toContainText('Chef');
    await expect(notWorking().nth(0)).toContainText('0h of 24h');
    await expect(notWorking().nth(1)).toContainText('8h of 20h');
  });

  test('shows the times someone is Unavailable', async () => {
    await openTuesday();
    await expect(notWorking().filter({ hasText: 'Tom Okafor' })).toContainText('Unavailable until 12:00');
    await expect(working().filter({ hasText: 'Priya Shah' })).toContainText('Unavailable from 22:00');
    await expect(notWorking().filter({ hasText: 'Kit Morgan' })).toContainText('Unavailable all day');
    await expect(notWorking().filter({ hasText: 'Leo Grant' })).not.toContainText('Unavailable');
  });

  test('says in words when someone is over their maximum, and still lets them be added', async ({
    browserName,
  }, testInfo) => {
    const marek = await staffMemberNamed(owner, { venueId, name: 'Marek Nowak' });
    const setMarek = ({ targetHours, maximumHours }: { targetHours: number; maximumHours: number }) =>
      setStaffMemberHours(owner, { venueId, staffMemberId: marek.id, hours: { targetHours, maximumHours } });
    await setMarek({ targetHours: 4, maximumHours: 6 });
    await openTuesday();
    const row = notWorking().filter({ hasText: 'Marek Nowak' });
    await expect(row).toContainText('Chef, 8h of 6h');
    await expect(row).toContainText('2h over their maximum');
    await expect(row.getByRole('button', { name: /^Add Shift for Marek Nowak/ })).toBeEnabled();
    await screenshotCloseUp(row, { name: 'over-maximum', browserName, testInfo });
    await setMarek({ targetHours: 8, maximumHours: 8 });
  });

  test('adds a Shift from the sheet, which moves them to Working and shows on the grid', async () => {
    await openTuesday();
    await notWorking()
      .filter({ hasText: 'Leo Grant' })
      .getByRole('button', { name: /^Add Shift for/ })
      .click();
    const add = page.getByRole('dialog', { name: 'Add a Shift' });
    await chooseTimes(add, { start: '12:00', end: '18:00' });
    await add.getByRole('button', { name: 'Add Shift' }).click();
    await expect(add).toBeHidden();
    await expect(sheet()).toContainText('3 working');
    await expect(working().filter({ hasText: 'Leo Grant' })).toContainText('12:00');
    await expect(notWorking().filter({ hasText: 'Leo Grant' })).toHaveCount(0);
    await expect(working().filter({ hasText: 'Leo Grant' }).getByRole('button', { name: /^Edit/ })).toBeFocused();
    expect(await sheet().evaluate((element) => getComputedStyle(element).pointerEvents)).not.toBe('none');
    await page.getByRole('button', { name: /^Next day/ }).click();
    await page.getByRole('button', { name: /^Previous day/ }).click();
    await expect(sheet()).toBeVisible();
    await sheet().getByRole('button', { name: 'Back' }).click();
    const leosShift = new RegExp(`^Edit Leo Grant's Shift on ${formatLocalDate(tuesday)}`);
    await expect(grid().getByRole('button', { name: leosShift })).toBeVisible();
    await expect(page.getByText('6h of 24h')).toBeVisible();
  });

  test('edits a Shift from the sheet', async () => {
    await openTuesday();
    await working()
      .filter({ hasText: 'Dan Price' })
      .getByRole('button', { name: /^Edit Dan Price/ })
      .click();
    const edit = page.getByRole('dialog', { name: 'Edit Shift' });
    await chooseTimes(edit, { start: '11:00', end: '17:00' });
    await edit.getByRole('button', { name: 'Save changes' }).click();
    await expect(edit).toBeHidden();
    await expect(working().filter({ hasText: 'Dan Price' })).toContainText('11:00–17:00');
  });

  test('moves to the previous and next day inside the week', async () => {
    await openTuesday();
    await expect(sheet().getByRole('button', { name: 'Previous day: Monday' })).toContainText('‹ Mon');
    await expect(sheet().getByRole('button', { name: 'Next day: Wednesday' })).toContainText('Wed ›');
    await sheet()
      .getByRole('button', { name: /^Next day/ })
      .click();
    const wednesday = page.getByRole('dialog', { name: formatLocalDate(addDays(week, WEDNESDAY)) });
    await expect(wednesday).toBeVisible();
    await expect(wednesday.getByRole('list', { name: 'Working', exact: true })).toContainText('Tom Okafor');
    await wednesday.getByRole('button', { name: /^Previous day/ }).click();
    await expect(sheet()).toBeVisible();
    await sheet()
      .getByRole('button', { name: /^Previous day/ })
      .click();
    const monday = page.getByRole('dialog', { name: formatLocalDate(week) });
    await expect(monday.getByRole('button', { name: /^Previous day/ })).toHaveCount(0);
  });

  test('fills the screen of a window narrower than a computer', async () => {
    const tablet = { width: 800, height: 900 };
    await resizeWindow(page, tablet);
    await openTuesday();
    expect(await sheet().boundingBox()).toEqual({ x: 0, y: 0, ...tablet });
    await resizeWindow(page, phone);
  });

  test('the phone Back button closes the sheet and stays on the Rota', async () => {
    await openTuesday();
    await page.goBack();
    await expect(sheet()).toBeHidden();
    await expect(grid()).toBeVisible();
  });

  test('the phone Back button closes Edit Shift first and leaves the sheet open', async () => {
    await page.goto(`/venues/${venueId}/rota/${week}`);
    await page.getByRole('tab', { name: 'Staff' }).click();
    await page.getByRole('tab', { name: 'Rota' }).click();
    await grid().getByRole('columnheader').nth(TUESDAY).getByRole('button').click();
    await expect(sheet()).toBeVisible();
    await waitForAnimations(sheet());
    await working()
      .filter({ hasText: 'Dan Price' })
      .getByRole('button', { name: /^Edit Dan Price/ })
      .click();
    const edit = page.getByRole('dialog', { name: 'Edit Shift' });
    await expect(edit).toBeVisible();
    await page.goBack();
    await expect(edit).toBeHidden();
    await expect(sheet()).toBeVisible();
    await page.goBack();
    await expect(sheet()).toBeHidden();
    await expect(grid()).toBeVisible();
  });

  test('opens and closes with a keyboard on a computer', async ({ browserName }, testInfo) => {
    await resizeWindow(page, computer);
    await page.goto(`/venues/${venueId}/rota/${week}`);
    const heading = grid()
      .getByRole('columnheader')
      .nth(TUESDAY + 1)
      .getByRole('button');
    await heading.focus();
    await page.keyboard.press('Enter');
    await expect(sheet()).toBeVisible();
    await expect(working()).toHaveCount(3);
    await expect(
      notWorking().filter({ hasText: 'Kit Morgan' }).getByText('Unavailable', { exact: true }),
    ).toBeVisible();
    const edit = sheet().getByRole('button', { name: /^Edit Dan Price/ });
    await edit.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('dialog', { name: 'Edit Shift' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name: 'Edit Shift' })).toBeHidden();
    await expect(edit).toBeFocused();
    await screenshotStep(page, { browserName, testInfo });
    await page.keyboard.press('Escape');
    await expect(sheet()).toBeHidden();
    await expect(heading).toBeFocused();
  });

  test('puts focus on the Working heading after an edit moves a Shift to another day', async () => {
    await resizeWindow(page, phone);
    await openTuesday();
    await working()
      .filter({ hasText: 'Dan Price' })
      .getByRole('button', { name: /^Edit Dan Price/ })
      .click();
    const edit = page.getByRole('dialog', { name: 'Edit Shift' });
    await edit.getByLabel('Day').selectOption({ label: formatLocalDate(addDays(week, WEDNESDAY)) });
    await edit.getByRole('button', { name: 'Save changes' }).click();
    await expect(edit).toBeHidden();
    await expect(working().filter({ hasText: 'Dan Price' })).toHaveCount(0);
    await expect(sheet().getByRole('heading', { name: 'Working', exact: true })).toBeFocused();
    expect(await sheet().evaluate((element) => getComputedStyle(element).pointerEvents)).not.toBe('none');
    await sheet()
      .getByRole('button', { name: /^Next day/ })
      .click();
    const wednesdaySheet = page.getByRole('dialog', { name: formatLocalDate(addDays(week, WEDNESDAY)) });
    await expect(wednesdaySheet).toBeVisible();
  });

  test('keeps Edit Shift open until the refusal comes back, then says someone else changed the Shift', async () => {
    const thursday = addDays(week, 3);
    const shift = await addShift(
      owner,
      { id: venueId, timeZone },
      {
        staffMemberId: (await staffMemberNamed(owner, { venueId, name: 'Leo Grant' })).id,
        date: thursday,
        startTime: '12:00',
        endTime: '16:00',
      },
    );
    await page.goto(`/venues/${venueId}/rota/${week}`);
    await grid().getByRole('columnheader').nth(3).getByRole('button').click();
    const thursdaySheet = page.getByRole('dialog', { name: formatLocalDate(thursday) });
    await waitForAnimations(thursdaySheet);
    await thursdaySheet.getByRole('button', { name: /^Edit Leo Grant/ }).click();
    const edit = page.getByRole('dialog', { name: 'Edit Shift' });
    await edit.getByLabel('Notes (optional)').fill('Mine');
    await changeShift(owner, { venueId, shift, changes: { notes: 'Theirs' } });
    const slowSave = holdWhenArmed((method, pathname) => method === 'PATCH' && pathname.includes('/shifts/'));
    await page.route(() => true, slowSave.route);
    slowSave.arm();
    await edit.getByRole('button', { name: 'Save changes' }).click();
    await page.keyboard.press('Escape');
    await expect(edit).toHaveAttribute('data-state', 'open');
    slowSave.release();
    const changed = page.getByRole('alertdialog');
    await expect(changed).toContainText(
      "They saved it while you had it open. This is what is different now. Your change wasn't saved.",
    );
    await changed.getByRole('button', { name: 'OK' }).click();
    await expect(edit).toBeHidden();
    await page.unrouteAll({ behavior: 'ignoreErrors' });
    await deleteShift(owner, { venueId, shift });
  });

  test('counts a person with a split Shift once and shows both Shifts in their row', async () => {
    await resizeWindow(page, phone);
    const friday = addDays(week, 4);
    const ellie = await staffMemberNamed(owner, { venueId, name: 'Ellie Ward' });
    const venueRef = { id: venueId, timeZone };
    await addShift(owner, venueRef, { staffMemberId: ellie.id, date: friday, startTime: '08:00', endTime: '12:00' });
    await addShift(owner, venueRef, { staffMemberId: ellie.id, date: friday, startTime: '17:00', endTime: '21:00' });
    await page.goto(`/venues/${venueId}/rota/${week}`);
    await grid().getByRole('columnheader').nth(4).getByRole('button').click();
    const fridaySheet = page.getByRole('dialog', { name: formatLocalDate(friday) });
    await waitForAnimations(fridaySheet);
    await expect(fridaySheet).toContainText('1 working');
    const row = fridaySheet.getByRole('list', { name: 'Working', exact: true }).getByRole('listitem');
    await expect(row).toHaveCount(1);
    await expect(row).toContainText('08:00–12:00');
    await expect(row).toContainText('17:00–21:00');
    await expect(row.getByRole('button', { name: /^Edit Ellie Ward/ })).toHaveCount(2);
  });

  test('puts focus on the Working heading after a delete takes the row away, with animations on', async () => {
    await resizeWindow(page, phone);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    const saturday = addDays(week, 5);
    const leo = await staffMemberNamed(owner, { venueId, name: 'Leo Grant' });
    await addShift(
      owner,
      { id: venueId, timeZone },
      { staffMemberId: leo.id, date: saturday, startTime: '12:00', endTime: '16:00' },
    );
    await page.goto(`/venues/${venueId}/rota/${week}`);
    await grid().getByRole('columnheader').nth(5).getByRole('button').click();
    const saturdaySheet = page.getByRole('dialog', { name: formatLocalDate(saturday) });
    await waitForAnimations(saturdaySheet);
    await saturdaySheet.getByRole('button', { name: /^Edit Leo Grant/ }).click();
    const edit = page.getByRole('dialog', { name: 'Edit Shift' });
    await edit.getByRole('button', { name: 'Delete Shift' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Delete', exact: true }).click();
    await expect(edit).toBeHidden();
    await expect(saturdaySheet.getByRole('heading', { name: 'Working', exact: true })).toBeFocused();
    await page.emulateMedia({ reducedMotion: 'reduce' });
  });

  test('keeps Add a Shift open until it saves, then puts focus on the new Shift', async () => {
    await resizeWindow(page, phone);
    const sunday = addDays(week, 6);
    await page.goto(`/venues/${venueId}/rota/${week}`);
    await grid().getByRole('columnheader').nth(6).getByRole('button').click();
    const sundaySheet = page.getByRole('dialog', { name: formatLocalDate(sunday) });
    await waitForAnimations(sundaySheet);
    const leosAdd = sundaySheet.getByRole('button', { name: /^Add Shift for Leo Grant/ });
    await leosAdd.click();
    const add = page.getByRole('dialog', { name: 'Add a Shift' });
    await chooseTimes(add, { start: '12:00', end: '18:00' });
    const slowSave = holdWhenArmed((method, pathname) => method === 'POST' && pathname.endsWith('/shifts'));
    await page.route(() => true, slowSave.route);
    slowSave.arm();
    await add.getByRole('button', { name: 'Add Shift' }).click();
    await page.keyboard.press('Escape');
    await expect(add).toHaveAttribute('data-state', 'open');
    slowSave.release();
    await expect(add).toBeHidden();
    await expect(leosAdd).toHaveCount(0);
    await expect(sundaySheet.getByRole('button', { name: /^Edit Leo Grant/ })).toBeFocused();
    await page.unrouteAll({ behavior: 'ignoreErrors' });
  });

  test('keeps Edit Shift open until the save moves the row away, then puts focus on the Working heading', async () => {
    await resizeWindow(page, phone);
    const monday = addDays(week, 7);
    const leo = await staffMemberNamed(owner, { venueId, name: 'Leo Grant' });
    const venueRef = { id: venueId, timeZone };
    await addShift(owner, venueRef, { staffMemberId: leo.id, date: monday, startTime: '12:00', endTime: '16:00' });
    await page.goto(`/venues/${venueId}/rota/${monday}`);
    await grid().getByRole('columnheader').nth(MONDAY).getByRole('button').click();
    const mondaySheet = page.getByRole('dialog', { name: formatLocalDate(monday) });
    await waitForAnimations(mondaySheet);
    const leosEdit = mondaySheet.getByRole('button', { name: /^Edit Leo Grant/ });
    await leosEdit.click();
    const edit = page.getByRole('dialog', { name: 'Edit Shift' });
    await edit.getByLabel('Day').selectOption({ label: formatLocalDate(addDays(monday, TUESDAY)) });
    const slowSave = holdWhenArmed((method, pathname) => method === 'PATCH' && pathname.includes('/shifts/'));
    await page.route(() => true, slowSave.route);
    slowSave.arm();
    await edit.getByRole('button', { name: 'Save changes' }).click();
    await page.keyboard.press('Escape');
    await expect(edit).toHaveAttribute('data-state', 'open');
    slowSave.release();
    await expect(edit).toBeHidden();
    await expect(leosEdit).toHaveCount(0);
    await expect(mondaySheet.getByRole('heading', { name: 'Working', exact: true })).toBeFocused();
    await page.unrouteAll({ behavior: 'ignoreErrors' });
  });

  test('says under the date that it is Today, a Special Day or closed, and follows the day buttons', async ({
    browserName,
  }, testInfo) => {
    const specialWeek = addDays(week, 21);
    const quizNight = addDays(specialWeek, TUESDAY);
    const closedDate = addDays(specialWeek, WEDNESDAY);
    await addSpecialDay(owner, {
      venueId,
      date: quizNight,
      note: 'Quiz night',
      periods: [{ opensAt: '12:00', closesAt: '23:00' }],
    });
    await addSpecialDay(owner, { venueId, date: closedDate, note: 'Deep clean', periods: [] });
    await resizeWindow(page, phone);
    const thisWeek = addDays(week, -7);
    await page.goto(`/venues/${venueId}/rota/${thisWeek}`);
    await grid().getByRole('button', { name: /Today/ }).click();
    const todaySheet = page.getByRole('dialog');
    await expect(todaySheet).toHaveAccessibleDescription(/^Today.*0 working$/);
    await page.goto(`/venues/${venueId}/rota/${specialWeek}`);
    await grid().getByRole('columnheader').nth(TUESDAY).getByRole('button').click();
    const quizSheet = page.getByRole('dialog', { name: formatLocalDate(quizNight) });
    await expect(quizSheet).toHaveAccessibleDescription(/^Quiz night, open 12:00–23:00.*0 working$/);
    await waitForAnimations(quizSheet);
    await screenshotStep(page, { browserName, testInfo });
    await screenshotCloseUp(quizSheet, { name: 'special-day', browserName, testInfo });
    await quizSheet.getByRole('button', { name: /^Next day/ }).click();
    const closedSheet = page.getByRole('dialog', { name: formatLocalDate(closedDate) });
    await expect(closedSheet).toHaveAccessibleDescription(/^Deep clean · Closed.*0 working$/);
    await screenshotCloseUp(closedSheet, { name: 'closed', browserName, testInfo });
  });

  for (const { device, size, offset, column } of [
    { device: 'phone', size: phone, offset: 14, column: 0 },
    { device: 'computer', size: computer, offset: 16, column: 3 },
  ]) {
    test(`adds another Shift from Edit Shift on the sheet on a ${device}`, async ({ browserName }, testInfo) => {
      const monday = addDays(week, 14);
      const date = addDays(week, offset);
      const dan = await staffMemberNamed(owner, { venueId, name: 'Dan Price' });
      const venueRef = { id: venueId, timeZone };
      await addShift(owner, venueRef, { staffMemberId: dan.id, date, startTime: '08:00', endTime: '12:00' });
      await resizeWindow(page, size);
      await page.goto(`/venues/${venueId}/rota/${monday}`);
      await grid().getByRole('columnheader').nth(column).getByRole('button').click();
      const daySheet = page.getByRole('dialog', { name: formatLocalDate(date) });
      await waitForAnimations(daySheet);
      const row = daySheet.getByRole('list', { name: 'Working', exact: true }).getByRole('listitem');
      const edits = row.getByRole('button', { name: /^Edit Dan Price/ });
      const edit = page.getByRole('dialog', { name: 'Edit Shift' });
      const add = page.getByRole('dialog', { name: 'Add a Shift' });

      await edits.click();
      await screenshotCloseUp(edit, { name: `edit-${device}`, browserName, testInfo });
      await edit.getByRole('button', { name: 'Add another Shift' }).click();
      await expect(add).toContainText('Dan Price');
      const day = formatLocalDate(date);
      await expect(add.getByRole('button', { name: day })).toHaveAttribute('aria-pressed', 'true');
      await page.keyboard.press('Escape');
      await expect(add).toBeHidden();
      await expect(edits).toBeFocused();

      await edits.click();
      await pickTime(edit, 'End', '13:00');
      await edit.getByRole('button', { name: 'Add another Shift' }).click();
      await chooseTimes(add, { start: '17:00', end: '21:00' });
      await add.getByRole('button', { name: 'Add Shift' }).click();
      await expect(add).toBeHidden();
      await expect(row).toContainText('08:00–13:00');
      await expect(row).toContainText('17:00–21:00');
      await expect(edits).toHaveCount(2);
      await expect(edits.first()).toBeFocused();
      await screenshotStep(page, { browserName, testInfo });
      await screenshotCloseUp(daySheet, { name: `split-${device}`, browserName, testInfo });
    });
  }

  test('opens Add a Shift on the new day after Edit Shift moves the Shift and adds another', async () => {
    await resizeWindow(page, phone);
    const monday = addDays(week, 14);
    const friday = addDays(monday, 4);
    const saturday = addDays(monday, 5);
    const dan = await staffMemberNamed(owner, { venueId, name: 'Dan Price' });
    const venueRef = { id: venueId, timeZone };
    await addShift(owner, venueRef, { staffMemberId: dan.id, date: friday, startTime: '08:00', endTime: '12:00' });
    await page.goto(`/venues/${venueId}/rota/${monday}`);
    await grid().getByRole('columnheader').nth(4).getByRole('button').click();
    const fridaySheet = page.getByRole('dialog', { name: formatLocalDate(friday) });
    await waitForAnimations(fridaySheet);
    await fridaySheet.getByRole('button', { name: /^Edit Dan Price/ }).click();
    const edit = page.getByRole('dialog', { name: 'Edit Shift' });
    await edit.getByLabel('Day').selectOption({ label: formatLocalDate(saturday) });
    await edit.getByRole('button', { name: 'Add another Shift' }).click();
    const add = page.getByRole('dialog', { name: 'Add a Shift' });
    const newDay = formatLocalDate(saturday);
    await expect(add.getByRole('button', { name: newDay })).toHaveAttribute('aria-pressed', 'true');
    await page.keyboard.press('Escape');
    await expect(add).toBeHidden();
    await expect(fridaySheet.getByRole('button', { name: /^Add Shift for Dan Price/ })).toBeFocused();
  });

  test('stays open while the window crosses 1024 px, and the computer Rota takes over once it closes', async () => {
    const bar = page.locator('[data-slot="phone-rota-bar"]');
    await resizeWindow(page, phone);
    await page.clock.install();
    await openTuesday();
    await resizeToComputer();
    await expect(sheet()).toBeVisible();
    await expect(bar).toHaveCount(1);
    await sheet().getByRole('button', { name: 'Back' }).click();
    await expect(sheet()).toBeHidden();
    await page.clock.runFor(1000);
    await expect(bar).toHaveCount(0);
    await grid()
      .getByRole('columnheader')
      .nth(TUESDAY + 1)
      .getByRole('button')
      .click();
    await expect(sheet()).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(sheet()).toBeHidden();
  });
});

test.describe.serial('when the open Shift leaves the day while its save waits', () => {
  let page: Page;
  let owner: Owner;
  let slowSave: ReturnType<typeof holdWhenArmed>;

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venueId = (await createVenue(owner, { name: venueName, timeZone })).id;
    const roleId = (await addRole(owner, { venueId, name: 'Floor' })).id;
    const kit = await addStaffMember(owner, venueId, { name: 'Kit Morgan', roleId });
    const leo = await addStaffMember(owner, venueId, { name: 'Leo Grant', roleId });
    page = await openJourneyPage(browser, phoneOptions(browser));
    await logIn(page, owner, venueName);
    const week = addDays(await thisWeekShownTo(page, venueId), 14);
    const thursday = addDays(week, 3);
    const friday = addDays(week, 4);
    const venueRef = { id: venueId, timeZone };
    const times = { date: thursday, startTime: '12:00', endTime: '16:00' };
    const shift = await addShift(owner, venueRef, { staffMemberId: kit.id, ...times });
    await publishWeek(owner, { venueId, weekStart: week });
    await page.goto(`/venues/${venueId}/rota/${week}`);
    await page.getByRole('table', { name: 'Rota' }).getByRole('columnheader').nth(3).getByRole('button').click();
    await page.getByRole('button', { name: /^Edit Kit Morgan/ }).click();
    await page.getByRole('dialog', { name: 'Edit Shift' }).getByLabel('Notes (optional)').fill('Mine');
    await changeShift(owner, {
      venueId,
      shift,
      changes: { startsAt: `${friday}T12:00:00.000Z`, endsAt: `${friday}T16:00:00.000Z` },
    });
    await addShift(owner, venueRef, { staffMemberId: leo.id, ...times });
    slowSave = holdWhenArmed((method, pathname) => method === 'PATCH' && pathname.includes('/shifts/'));
    await page.route(() => true, slowSave.route);
    slowSave.arm();
    await page.getByRole('button', { name: 'Save changes' }).click();
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo });
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test('a refresh keeps Edit Shift open while the save waits', async () => {
    await page.clock.fastForward(31_000);
    await page.evaluate(() => dispatchEvent(new Event('visibilitychange')));
    await expect(page.locator('[aria-label^="Edit Leo Grant"]').first()).toBeAttached();
    await expect(page.getByRole('dialog', { name: 'Edit Shift' }).getByLabel('Notes (optional)')).toHaveValue('Mine');
  });

  test('the refusal says the change was not saved', async () => {
    slowSave.release();
    await expect(page.getByRole('alertdialog')).toContainText("Your change wasn't saved.");
  });

  test('OK leaves the note in Edit Shift', async () => {
    await page.getByRole('alertdialog').getByRole('button', { name: 'OK' }).click();
    await expect(page.getByRole('dialog', { name: 'Edit Shift' }).getByLabel('Notes (optional)')).toHaveValue('Mine');
  });

  test('saving again takes the Shift off Thursday', async () => {
    await page.getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByRole('dialog').getByRole('button', { name: /^Edit Leo Grant/ })).toHaveCount(1);
    await expect(page.getByRole('dialog').getByRole('button', { name: /^Edit Kit Morgan/ })).toHaveCount(0);
  });
});
