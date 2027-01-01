import { addDays, formatLocalDate } from '@rota-ready/shared';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { openJourneyPage, phoneOptions, screenshotCloseUp, screenshotStep } from './journey-page';
import { resizeWindow } from './resize-window';
import { openShiftWarnings, shiftWarnings } from './shift-warnings';
import {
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

const addForm = (page: Page) => page.getByRole('dialog', { name: 'Add a Shift' });
const editForm = (page: Page) => page.getByRole('dialog', { name: 'Edit Shift' });

async function openAddShift(page: Page, day: string) {
  await page.getByRole('button', { name: new RegExp(`^Add Shift for ${staffName}, ${formatLocalDate(day)}`) }).click();
  await expect(addForm(page)).toBeVisible();
}

async function discardAddShift(page: Page) {
  await page.keyboard.press('Escape');
  await page.getByRole('alertdialog').getByRole('button', { name: 'Discard changes' }).click();
  await expect(addForm(page)).toBeHidden();
}

async function chooseTime(form: Locator, name: 'Start' | 'End', hour: string) {
  await form.getByLabel(`${name} hour`).selectOption(hour);
}

const placeOf = async (target: Locator) => {
  await expect(target).toBeVisible();
  return target.boundingBox();
};

for (const device of ['computer', 'phone'] as const) {
  test.describe.serial(`when Until close is ticked on a ${device}`, () => {
    let page: Page;
    let owner: Owner;
    let placeBefore: unknown;

    const untilClose = () => addForm(page).getByRole('checkbox', { name: 'Until close' });

    test.beforeAll(async ({ browser, baseURL }) => {
      page = await openJourneyPage(browser, device === 'phone' ? phoneOptions(browser) : undefined);
      const rota = await openRota(page, baseURL);
      ({ owner } = rota);
      const week = addDays(rota.thisWeek, 7);
      await addShift(owner, rota.venue, { staffMemberId: rota.jo, date: week, startTime: '12:00', endTime: '16:00' });
      await page.goto(`/venues/${rota.venue.id}/rota/${week}`);
      if (device === 'phone') {
        await page
          .getByRole('button', { name: new RegExp(`^Add Shift for ${staffName}`) })
          .first()
          .click();
      } else {
        await openAddShift(page, addDays(week, 1));
      }
      await chooseTime(addForm(page), 'Start', '17');
      placeBefore = await placeOf(untilClose());
      await untilClose().click();
    });

    test.afterEach(async ({ browserName }, testInfo) => {
      await screenshotStep(page, { browserName, testInfo, viewportOnly: true });
    });

    test.afterAll(async () => {
      await page.close();
      await owner.api.dispose();
    });

    test('leaves the tick box where it was', async ({ browserName }, testInfo) => {
      await expect(addForm(page)).toContainText("Ends at 00:00: close plus 60 minutes' Close-down Time.");
      await screenshotCloseUp(addForm(page), { name: 'until-close', browserName, testInfo });
      expect(await untilClose().boundingBox()).toEqual(placeBefore);
    });

    test('leaves it there when it is unticked again', async () => {
      await untilClose().click();
      await expect(addForm(page)).not.toContainText('Ends at 00:00');
      expect(await untilClose().boundingBox()).toEqual(placeBefore);
    });
  });
}

test.describe.serial('when the Owner stays in a form on a short computer window', () => {
  let page: Page;
  let owner: Owner;
  let titlePlace: unknown;

  const title = () => addForm(page).getByRole('heading', { name: 'Add a Shift' });

  test.beforeAll(async ({ browser, baseURL }) => {
    page = await openJourneyPage(browser);
    await resizeWindow(page, { width: 1280, height: 600 });
    const rota = await openRota(page, baseURL);
    ({ owner } = rota);
    const week = addDays(rota.thisWeek, -7);
    await addShift(owner, rota.venue, { staffMemberId: rota.jo, date: week, startTime: '12:00', endTime: '16:00' });
    await page.goto(`/venues/${rota.venue.id}/rota/${week}`);
    await openAddShift(page, addDays(week, 1));
    await chooseTime(addForm(page), 'Start', '11');
    await chooseTime(addForm(page), 'End', '17');
    titlePlace = await placeOf(title());
    await addForm(page).getByRole('button', { name: 'Cancel' }).click();
    const question = page.getByRole('alertdialog', { name: 'Leave without saving?' });
    await question.getByRole('button', { name: 'Cancel' }).click();
    await expect(question).toBeHidden();
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo, viewportOnly: true });
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test('brings the form back as it was, its title where it was', async () => {
    await expect(addForm(page).getByRole('button', { name: 'Cancel' })).toBeFocused();
    expect(await title().boundingBox()).toEqual(titlePlace);
  });
});

test.describe.serial('when a Shift form on a computer has warnings', () => {
  let page: Page;
  let owner: Owner;
  let lastWeek: string;
  let nextWeek: string;
  let venueId: string;
  let startPlace: unknown;

  const start = () => editForm(page).getByRole('group', { name: 'Start' });
  const editShiftOn = (day: string) =>
    page.getByRole('button', { name: new RegExp(`^Edit ${staffName}'s Shift on ${formatLocalDate(day)}`) });

  test.beforeAll(async ({ browser, baseURL }) => {
    page = await openJourneyPage(browser);
    await resizeWindow(page, { width: 1280, height: 800 });
    const rota = await openRota(page, baseURL);
    ({ owner } = rota);
    venueId = rota.venue.id;
    lastWeek = addDays(rota.thisWeek, -7);
    nextWeek = addDays(rota.thisWeek, 7);
    for (const date of [lastWeek, nextWeek]) {
      await addShift(owner, rota.venue, { staffMemberId: rota.jo, date, startTime: '12:00', endTime: '16:00' });
    }
    await addUnavailableDate(owner, { venueId, staffMemberId: rota.jo, dates: { firstDate: addDays(nextWeek, 1) } });
    await addUnavailableEveryWeek(owner, {
      venueId,
      staffMemberId: rota.jo,
      entry: { days: 'every_day', time: 'after', startsAt: '17:00' },
    });
    await page.goto(`/venues/${venueId}/rota/${lastWeek}`);
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo, viewportOnly: true });
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test('shows a warning that fits on the line, with nothing to open', async ({ browserName }, testInfo) => {
    await editShiftOn(lastWeek).click();
    await expect(shiftWarnings(editForm(page))).toHaveText('This Shift has already started. You can still save it.');
    await expect(shiftWarnings(editForm(page)).getByRole('button')).toHaveCount(0);
    await screenshotCloseUp(editForm(page), { name: 'one-that-fits', browserName, testInfo });
    await page.keyboard.press('Escape');
    await expect(editForm(page)).toBeHidden();
  });

  test('gives a warning that is too long a short title', async () => {
    await openAddShift(page, addDays(lastWeek, 1));
    await chooseTime(addForm(page), 'Start', '12');
    await expect(shiftWarnings(addForm(page))).toHaveText('Shift already started');
  });

  test('opens the short title to show the rest', async ({ browserName }, testInfo) => {
    await openShiftWarnings(addForm(page));
    await expect(shiftWarnings(addForm(page))).toContainText('This Shift has already started. You can still save it.');
    await screenshotCloseUp(addForm(page), { name: 'one-opened', browserName, testInfo });
    await discardAddShift(page);
  });

  test('turns two warnings into one line with the number', async () => {
    await openAddShift(page, addDays(lastWeek, 2));
    await chooseTime(addForm(page), 'Start', '12');
    await chooseTime(addForm(page), 'End', '19');
    await expect(shiftWarnings(addForm(page))).toHaveText('2 warnings');
  });

  test('shows both when that line is pressed', async ({ browserName }, testInfo) => {
    await openShiftWarnings(addForm(page));
    await expect(shiftWarnings(addForm(page)).getByRole('listitem')).toHaveText([
      'This Shift has already started. You can still save it.',
      new RegExp(`^${staffName} is Unavailable`),
    ]);
    await screenshotCloseUp(addForm(page), { name: 'two-opened', browserName, testInfo });
    await discardAddShift(page);
  });

  test('leaves the fields where they were when a warning appears in Edit Shift', async () => {
    await page.goto(`/venues/${venueId}/rota/${nextWeek}`);
    await editShiftOn(nextWeek).click();
    startPlace = await placeOf(start());
    await editForm(page).getByLabel('Day').selectOption(addDays(nextWeek, 1));
    await expect(shiftWarnings(editForm(page))).toBeVisible();
    expect(await start().boundingBox()).toEqual(startPlace);
  });

  test("keeps Edit Shift's buttons in view in a 600 px tall window", async () => {
    await resizeWindow(page, { width: 1280, height: 600 });
    await expect(editForm(page).getByRole('button', { name: 'Save' })).toBeInViewport({ ratio: 1 });
  });
});
