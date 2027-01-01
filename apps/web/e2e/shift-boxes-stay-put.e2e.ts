import { addDays, formatLocalDate } from '@rota-ready/shared';
import { expect, test, type Page } from '@playwright/test';
import { openJourneyPage, phoneOptions, screenshotCloseUp, screenshotStep, waitForAnimations } from './journey-page';
import { resizeWindow } from './resize-window';
import {
  addClosedSpecialDay,
  addRole,
  addShift,
  addStaffMember,
  addUnavailableDate,
  addUnavailableEveryWeek,
  createVenue,
  logIn,
  setOpeningHours,
  signUpOwner,
  thisWeekShownTo,
  type Owner,
} from './seed';

const venueName = 'The Wren';
const staffName = 'Jo Bloggs';
const timeZone = 'Europe/London';

type Rota = { page: Page; owner: Owner; venue: { id: string; timeZone: string }; jo: string; thisWeek: string };

for (const device of ['computer', 'phone'] as const) {
  test.describe.serial(`when Until close is ticked on a ${device}`, () => {
    let page: Page;
    let owner: Owner;
    let placeBefore: unknown;

    const addForm = () => page.getByRole('dialog', { name: 'Add a Shift' });
    const untilClose = () => addForm().getByRole('checkbox', { name: 'Until close' });

    test.beforeAll(async ({ browser, baseURL }) => {
      page = await openJourneyPage(browser, device === 'phone' ? phoneOptions(browser) : undefined);
      const rota = await openRota(page, baseURL);
      ({ owner } = rota);
      const week = addDays(rota.thisWeek, 7);
      await addShift(owner, rota.venue, { staffMemberId: rota.jo, date: week, startTime: '12:00', endTime: '16:00' });
      await page.goto(`/venues/${rota.venue.id}/rota/${week}`);
      await page
        .getByRole('button', { name: new RegExp(`^Add Shift for ${staffName}`) })
        .first()
        .click();
      await addForm().getByLabel('Start hour').selectOption('17');
      await expect(untilClose()).toBeVisible();
      placeBefore = await untilClose().boundingBox();
    });

    test.afterEach(async ({ browserName }, testInfo) => {
      await screenshotStep(page, { browserName, testInfo, viewportOnly: true });
    });

    test.afterAll(async () => {
      await page.close();
      await owner.api.dispose();
    });

    test('leaves the tick box where it was', async ({ browserName }, testInfo) => {
      await untilClose().click();
      await expect(addForm()).toContainText("Ends at 00:00: close plus 60 minutes' Close-down Time.");
      await screenshotCloseUp(addForm(), { name: 'until-close', browserName, testInfo });
      expect(await untilClose().boundingBox()).toEqual(placeBefore);
    });

    test('leaves it there when it is unticked again', async () => {
      await untilClose().click();
      await expect(addForm()).not.toContainText('Ends at 00:00');
      expect(await untilClose().boundingBox()).toEqual(placeBefore);
    });
  });

  test.describe.serial(`when Add Shift finds no End time on a ${device}`, () => {
    let page: Page;
    let owner: Owner;
    let placeBefore: unknown;

    const addForm = () => page.getByRole('dialog', { name: 'Add a Shift' });
    const untilClose = () => addForm().getByRole('checkbox', { name: 'Until close' });

    test.beforeAll(async ({ browser, baseURL }) => {
      page = await openJourneyPage(browser, device === 'phone' ? phoneOptions(browser) : undefined);
      const rota = await openRota(page, baseURL);
      ({ owner } = rota);
      const week = addDays(rota.thisWeek, 7);
      await addShift(owner, rota.venue, { staffMemberId: rota.jo, date: week, startTime: '12:00', endTime: '16:00' });
      await page.goto(`/venues/${rota.venue.id}/rota/${week}`);
      await page
        .getByRole('button', { name: new RegExp(`^Add Shift for ${staffName}`) })
        .first()
        .click();
      await addForm().getByLabel('Start hour').selectOption('17');
      await expect(untilClose()).toBeVisible();
      placeBefore = await untilClose().boundingBox();
    });

    test.afterEach(async ({ browserName }, testInfo) => {
      await screenshotStep(page, { browserName, testInfo, viewportOnly: true });
    });

    test.afterAll(async () => {
      await page.close();
      await owner.api.dispose();
    });

    test('says why without moving the tick box', async ({ browserName }, testInfo) => {
      await addForm().getByRole('button', { name: 'Add Shift' }).click();
      await expect(addForm().getByRole('alert')).toBeVisible();
      await screenshotCloseUp(addForm(), { name: 'no-end', browserName, testInfo });
      expect(await untilClose().boundingBox()).toEqual(placeBefore);
    });

    test('leaves the tick box there when ticking it clears the message', async () => {
      await untilClose().click();
      await expect(addForm().getByRole('alert')).toHaveCount(0);
      expect(await untilClose().boundingBox()).toEqual(placeBefore);
    });
  });
}

test.describe.serial('when a Shift ending Until close is moved to a day with no close time', () => {
  let page: Page;
  let owner: Owner;
  let closedDay: string;

  const editForm = () => page.getByRole('dialog', { name: 'Edit Shift' });
  const untilClose = () => editForm().getByRole('checkbox', { name: 'Until close' });

  test.beforeAll(async ({ browser, baseURL }) => {
    page = await openJourneyPage(browser);
    const rota = await openRota(page, baseURL);
    ({ owner } = rota);
    const week = addDays(rota.thisWeek, 7);
    closedDay = addDays(week, 1);
    await addShift(owner, rota.venue, { staffMemberId: rota.jo, date: week, startTime: '12:00', endTime: '16:00' });
    await addClosedSpecialDay(owner, { venueId: rota.venue.id, date: closedDay });
    await page.goto(`/venues/${rota.venue.id}/rota/${week}`);
    await page.getByRole('button', { name: new RegExp(`^Edit ${staffName}'s Shift`) }).click();
    await untilClose().click();
    await editForm().getByLabel('Day').selectOption(closedDay);
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo, viewportOnly: true });
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test('describes the tick box with why it cannot be saved', async () => {
    await editForm().getByRole('button', { name: 'Save' }).click();
    const why = editForm().getByRole('alert');
    await expect(why).toBeVisible();
    await expect(untilClose()).toHaveAccessibleDescription(await why.innerText());
  });
});

test.describe.serial('when Until close is ticked over a chosen End time', () => {
  let page: Page;
  let owner: Owner;

  const addForm = () => page.getByRole('dialog', { name: 'Add a Shift' });
  const untilClose = () => addForm().getByRole('checkbox', { name: 'Until close' });

  test.beforeAll(async ({ browser, baseURL }) => {
    page = await openJourneyPage(browser);
    const rota = await openRota(page, baseURL);
    ({ owner } = rota);
    const week = addDays(rota.thisWeek, 7);
    await addShift(owner, rota.venue, { staffMemberId: rota.jo, date: week, startTime: '12:00', endTime: '16:00' });
    await page.goto(`/venues/${rota.venue.id}/rota/${week}`);
    const nextDay = formatLocalDate(addDays(week, 1));
    await page.getByRole('button', { name: new RegExp(`^Add Shift for ${staffName}, ${nextDay}`) }).click();
    await addForm().getByLabel('Start hour').selectOption('17');
    await addForm().getByLabel('End hour').selectOption('20');
    await untilClose().click();
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo, viewportOnly: true });
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test('hides the End boxes from sight and from a screen reader', async () => {
    await expect(addForm().getByLabel('End hour')).toBeHidden();
    await expect(addForm().getByRole('combobox', { name: 'End hour' })).toHaveCount(0);
  });

  test('goes from Start to the tick box with Tab', async () => {
    await addForm().getByLabel('Start minute').focus();
    await page.keyboard.press('Tab');
    await expect(untilClose()).toBeFocused();
  });

  test('saves the Shift to close, not to the old End time', async () => {
    await addForm().getByRole('button', { name: 'Add Shift' }).click();
    await expect(page.getByRole('button', { name: /^Edit .*17:00–close/ })).toBeVisible();
  });
});

test.describe.serial('when the Owner stays in a form on a short computer window', () => {
  let page: Page;
  let owner: Owner;
  let titlePlace: unknown;

  const addForm = () => page.getByRole('dialog', { name: 'Add a Shift' });
  const title = () => addForm().getByRole('heading', { name: 'Add a Shift' });
  const question = () => page.getByRole('alertdialog', { name: 'Leave without saving?' });

  test.beforeAll(async ({ browser, baseURL }) => {
    page = await openJourneyPage(browser);
    await resizeWindow(page, { width: 1280, height: 600 });
    const rota = await openRota(page, baseURL);
    ({ owner } = rota);
    const week = addDays(rota.thisWeek, -7);
    await addShift(owner, rota.venue, { staffMemberId: rota.jo, date: week, startTime: '12:00', endTime: '16:00' });
    await page.goto(`/venues/${rota.venue.id}/rota/${week}`);
    const nextDay = formatLocalDate(addDays(week, 1));
    await page.getByRole('button', { name: new RegExp(`^Add Shift for ${staffName}, ${nextDay}`) }).click();
    await addForm().getByLabel('Start hour').selectOption('11');
    await addForm().getByLabel('End hour').selectOption('17');
    await expect(title()).toBeVisible();
    titlePlace = await title().boundingBox();
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo, viewportOnly: true });
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test('asks before it leaves', async () => {
    await addForm().getByRole('button', { name: 'Cancel' }).click();
    await expect(question()).toBeVisible();
  });

  test('brings the form back with its title where it was', async () => {
    await question().getByRole('button', { name: 'Cancel' }).click();
    await expect(question()).toBeHidden();
    expect(await title().boundingBox()).toEqual(titlePlace);
  });

  test('keeps the times that were chosen', async () => {
    await expect(addForm().getByLabel('Start hour')).toHaveValue('11');
    await expect(addForm().getByLabel('End hour')).toHaveValue('17');
  });

  test("puts focus back on the form's Cancel", async () => {
    await expect(addForm().getByRole('button', { name: 'Cancel' })).toBeFocused();
  });
});

test.describe.serial('when Edit Shift opens a Shift that has started', () => {
  let page: Page;
  let owner: Owner;

  const editForm = () => page.getByRole('dialog', { name: 'Edit Shift' });
  const line = () => editForm().locator('[data-shift-warnings]');

  test.beforeAll(async ({ browser, baseURL }) => {
    page = await openJourneyPage(browser);
    await resizeWindow(page, { width: 1280, height: 800 });
    const rota = await openRota(page, baseURL);
    ({ owner } = rota);
    const week = addDays(rota.thisWeek, -7);
    await addShift(owner, rota.venue, { staffMemberId: rota.jo, date: week, startTime: '12:00', endTime: '16:00' });
    await page.goto(`/venues/${rota.venue.id}/rota/${week}`);
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo, viewportOnly: true });
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test('shows a warning that fits on the line', async ({ browserName }, testInfo) => {
    await page.getByRole('button', { name: new RegExp(`^Edit ${staffName}'s Shift`) }).click();
    await expect(line()).toHaveText('This Shift has already started. You can still save it.');
    await screenshotCloseUp(editForm(), { name: 'one-that-fits', browserName, testInfo });
  });

  test('gives that warning nothing to open', async () => {
    await expect(line().getByRole('button')).toHaveCount(0);
  });
});

test.describe.serial('when a new Shift has a warning too long for the line', () => {
  let page: Page;
  let owner: Owner;

  const addForm = () => page.getByRole('dialog', { name: 'Add a Shift' });
  const line = () => addForm().locator('[data-shift-warnings]');

  test.beforeAll(async ({ browser, baseURL }) => {
    page = await openJourneyPage(browser);
    await resizeWindow(page, { width: 1280, height: 800 });
    const rota = await openRota(page, baseURL);
    ({ owner } = rota);
    const week = addDays(rota.thisWeek, -7);
    await addShift(owner, rota.venue, { staffMemberId: rota.jo, date: week, startTime: '12:00', endTime: '16:00' });
    await page.goto(`/venues/${rota.venue.id}/rota/${week}`);
    const nextDay = formatLocalDate(addDays(week, 1));
    await page.getByRole('button', { name: new RegExp(`^Add Shift for ${staffName}, ${nextDay}`) }).click();
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo, viewportOnly: true });
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test('gives it a short title', async () => {
    await addForm().getByLabel('Start hour').selectOption('12');
    await expect(line()).toHaveText('Shift already started');
  });

  test('opens the title to show the rest', async ({ browserName }, testInfo) => {
    await line().getByRole('button', { expanded: false }).click();
    await expect(line()).toContainText('This Shift has already started. You can still save it.');
    await screenshotCloseUp(addForm(), { name: 'one-opened', browserName, testInfo });
  });
});

test.describe.serial('when a new Shift gets a second warning', () => {
  let page: Page;
  let owner: Owner;

  const addForm = () => page.getByRole('dialog', { name: 'Add a Shift' });
  const line = () => addForm().locator('[data-shift-warnings]');

  test.beforeAll(async ({ browser, baseURL }) => {
    page = await openJourneyPage(browser);
    await resizeWindow(page, { width: 1280, height: 800 });
    const rota = await openRota(page, baseURL);
    ({ owner } = rota);
    const week = addDays(rota.thisWeek, -7);
    await addShift(owner, rota.venue, { staffMemberId: rota.jo, date: week, startTime: '12:00', endTime: '16:00' });
    await addUnavailableEveryWeek(owner, {
      venueId: rota.venue.id,
      staffMemberId: rota.jo,
      entry: { days: 'every_day', time: 'after', startsAt: '17:00' },
    });
    await page.goto(`/venues/${rota.venue.id}/rota/${week}`);
    const nextDay = formatLocalDate(addDays(week, 1));
    await page.getByRole('button', { name: new RegExp(`^Add Shift for ${staffName}, ${nextDay}`) }).click();
    await addForm().getByLabel('Start hour').selectOption('12');
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo, viewportOnly: true });
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test('shows the number of warnings', async () => {
    await addForm().getByLabel('End hour').selectOption('19');
    await expect(line()).toHaveText('2 warnings');
  });

  test('shows both when the line is pressed', async ({ browserName }, testInfo) => {
    await line().getByRole('button', { expanded: false }).click();
    await expect(line().getByRole('listitem')).toHaveText([
      'This Shift has already started. You can still save it.',
      new RegExp(`^${staffName} is Unavailable`),
    ]);
    await screenshotCloseUp(addForm(), { name: 'two-opened', browserName, testInfo });
  });
});

test.describe.serial('when the Day chosen in Edit Shift brings a warning', () => {
  let page: Page;
  let owner: Owner;
  let nextWeek: string;
  let startPlace: unknown;

  const editForm = () => page.getByRole('dialog', { name: 'Edit Shift' });
  const start = () => editForm().getByRole('group', { name: 'Start' });

  test.beforeAll(async ({ browser, baseURL }) => {
    page = await openJourneyPage(browser);
    await resizeWindow(page, { width: 1280, height: 800 });
    const rota = await openRota(page, baseURL);
    ({ owner } = rota);
    nextWeek = addDays(rota.thisWeek, 7);
    await addShift(owner, rota.venue, { staffMemberId: rota.jo, date: nextWeek, startTime: '12:00', endTime: '16:00' });
    await addUnavailableDate(owner, {
      venueId: rota.venue.id,
      staffMemberId: rota.jo,
      dates: { firstDate: addDays(nextWeek, 1) },
    });
    await page.goto(`/venues/${rota.venue.id}/rota/${nextWeek}`);
    await page.getByRole('button', { name: new RegExp(`^Edit ${staffName}'s Shift`) }).click();
    await expect(start()).toBeVisible();
    await waitForAnimations(editForm());
    startPlace = await start().boundingBox();
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo, viewportOnly: true });
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test('leaves the fields where they were', async () => {
    await editForm().getByLabel('Day').selectOption(addDays(nextWeek, 1));
    await expect(editForm().locator('[data-shift-warnings]')).toBeVisible();
    expect(await start().boundingBox()).toEqual(startPlace);
  });

  test("keeps Edit Shift's buttons in view when the window is 600 px tall", async () => {
    await resizeWindow(page, { width: 1280, height: 600 });
    await expect(editForm().getByRole('button', { name: 'Save' })).toBeInViewport({ ratio: 1 });
  });
});

async function openRota(page: Page, baseURL: string | undefined): Promise<Rota> {
  const owner = await signUpOwner(baseURL);
  const venue = await createVenue(owner, { name: venueName, timeZone });
  const chef = await addRole(owner, { venueId: venue.id, name: 'Chef' });
  const jo = await addStaffMember(owner, venue.id, { name: staffName, roleId: chef.id });
  await setOpeningHours(owner, venue.id, {
    weekdays: [1, 2, 3, 4, 5, 6, 7],
    periods: [{ opensAt: '12:00', closesAt: '23:00' }],
  });
  await logIn(page, owner, venueName);
  const thisWeek = await thisWeekShownTo(page, venue.id);
  return { page, owner, venue: { id: venue.id, timeZone }, jo: jo.id, thisWeek };
}
