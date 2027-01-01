import { expect, test, type Locator, type Page } from '@playwright/test';
import { addDays, formatLocalDate } from '@rota-ready/shared';
import {
  expectFullyShown,
  openJourneyPage,
  openSection,
  phoneOptions,
  pickDate,
  pickTime,
  screenshotCloseUp,
  screenshotStep,
} from './journey-page';
import {
  addDepartment,
  addSpecialDay,
  createVenue,
  departmentNamed,
  logIn,
  setDepartmentHours,
  signUpOwner,
  thisWeekShownTo,
  type Owner,
} from './seed';
import { resizeWindow } from './resize-window';

const venueName = 'The Red Lion';
const usualHours = { weekdays: [1, 2, 3, 4, 5, 6, 7], periods: [{ opensAt: '12:00', closesAt: '22:00' }] };
const phoneSize = { width: 390, height: 844 };

type Box = { x: number; y: number; width: number; height: number };

function overlaps(box: Box, other: Box) {
  return (
    box.x < other.x + other.width &&
    other.x < box.x + box.width &&
    box.y < other.y + other.height &&
    other.y < box.y + box.height
  );
}

test.describe.serial('Special Days on a phone', () => {
  let page: Page;
  let owner: Owner;
  let venueId: string;
  let date: string;

  function dialog(name: string) {
    return page.getByRole('dialog', { name, exact: true });
  }

  function listPage() {
    return dialog('Special Days');
  }

  function editPage() {
    return dialog('Special Day');
  }

  function addPage() {
    return dialog('Add a Special Day');
  }

  function row() {
    return listPage()
      .getByRole('list', { name: 'Special Days' })
      .getByRole('button', { name: new RegExp(`^${formatLocalDate(date, { withYear: true })}`) });
  }

  function question() {
    return page.getByRole('alertdialog');
  }

  function yearlyRow() {
    return listPage()
      .getByRole('list', { name: 'Special Days' })
      .getByRole('button', { name: /every year/ });
  }

  function menuLine() {
    return page.getByRole('list', { name: 'Settings' }).getByRole('button', { name: /^Special Days/ });
  }

  async function holdRequests(method: 'PUT' | 'DELETE') {
    const held = Promise.withResolvers<undefined>();
    await page.route('**/special-days/*', async (route) => {
      if (route.request().method() === method) {
        await held.promise;
      }
      await route.continue();
    });
    return async () => {
      held.resolve(undefined);
      await expect(editPage()).toHaveCount(0);
      await page.unrouteAll({ behavior: 'wait' });
    };
  }

  async function expectSaveAndRemoveOff() {
    await expect(editPage().getByRole('button', { name: 'Save' })).toBeDisabled();
    await expect(editPage().getByRole('button', { name: 'Remove Special Day' })).toBeDisabled();
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone: 'Europe/London' });
    await addDepartment(owner, venue.id, { name: 'Bar', currentDepartmentName: 'Kitchen' });
    await setDepartmentHours(owner, {
      venueId: venue.id,
      departmentName: 'Kitchen',
      hours: { ...usualHours, closeDownMinutes: 30 },
    });
    page = await openJourneyPage(browser, phoneOptions(browser));
    await logIn(page, owner, venueName);
    venueId = venue.id;
    const thisWeek = await thisWeekShownTo(page, venue.id);
    date = addDays(thisWeek, 24);
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo });
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test('opens the list with Add a Special Day at the bottom', async () => {
    await page.getByRole('tab', { name: 'Settings' }).click();
    await expect(menuLine()).toContainText('None coming up');
    await menuLine().click();
    await expect(listPage().getByText('No Special Days coming up.')).toBeVisible();
    const add = await listPage().getByRole('button', { name: 'Add a Special Day' }).boundingBox();
    expect(phoneSize.height - (add as Box).y - (add as Box).height).toBeLessThan(24);
  });

  test('asks before closing a new Special Day with something typed in it', async () => {
    await listPage().getByRole('button', { name: 'Add a Special Day' }).click();
    await addPage().getByLabel('Note (optional)').fill('Quiz night');
    await page.goBack();
    await expect(question()).toContainText('Leave without saving?');
    await question().getByRole('button', { name: 'Cancel' }).click();
    await expect(addPage().getByLabel('Note (optional)')).toHaveValue('Quiz night');
  });

  test('opens the Special Day again with what was saved', async ({ browserName }, testInfo) => {
    await addQuizNight(owner, { venueId, date });
    await page.reload();
    await page.getByRole('tab', { name: 'Settings' }).click();
    await menuLine().click();
    await screenshotCloseUp(listPage(), { name: 'list', browserName, testInfo });
    await row().click();
    await expect(editPage().getByLabel('Note (optional)')).toHaveValue('Quiz night');
    await expect(editPage().getByRole('button', { name: 'Kitchen: Open 17:00 to 23:00' })).toBeVisible();
    await expect(editPage().getByRole('button', { name: /^Bar: Same as every Department/ })).toBeVisible();
    await screenshotCloseUp(editPage(), { name: 'edit-special-day', browserName, testInfo });
  });

  test('closes an unchanged Special Day without asking, and asks after a change', async () => {
    await page.goBack();
    await expect(editPage()).toHaveCount(0);
    await row().click();
    await editPage().getByLabel('Note (optional)').fill('Stocktake');
    await page.goBack();
    await expect(question()).toContainText('Leave without saving?');
    await question().getByRole('button', { name: 'Discard changes' }).click();
    await expect(question()).toHaveCount(0);
    await expect(editPage()).toHaveCount(0);
    await expect(row()).toContainText('Quiz night');
  });

  test('removes the Special Day after asking', async () => {
    await row().click();
    await editPage().getByRole('button', { name: 'Remove Special Day' }).click();
    await expect(question()).toContainText('That day goes back to its usual hours.');
    await question().getByRole('button', { name: 'Remove' }).click();
    await expect(question()).toHaveCount(0);
    await expect(editPage()).toHaveCount(0);
    await expect(listPage().getByText('No Special Days coming up.')).toBeVisible();
    await expect(listPage()).toBeVisible();
  });

  test('asks before dropping a choice of one year only, and not once back on every year', async () => {
    await addSpecialDay(owner, { venueId, date, note: 'Founders night', periods: [], repeatsEveryYear: true });
    await page.reload();
    await page.getByRole('tab', { name: 'Settings' }).click();
    await expect(menuLine()).toContainText(`Next: ${formatLocalDate(date)}, Founders night`);
    await menuLine().click();
    await yearlyRow().click();
    await editPage().getByRole('radio', { name: 'One year only' }).check();
    await page.goBack();
    await expect(question()).toContainText('Leave without saving?');
    await question().getByRole('button', { name: 'Cancel' }).click();
    await expect(question()).toHaveCount(0);
    await editPage().getByRole('radio', { name: 'Every year' }).check();
    await page.goBack();
    await expect(editPage()).toHaveCount(0);
    await expect(question()).toHaveCount(0);
  });

  test('says the yearly Special Day applies again when removing its one year', async () => {
    await yearlyRow().click();
    await editPage().getByRole('radio', { name: 'One year only' }).check();
    await editPage().getByRole('button', { name: 'Save' }).click();
    await expect(editPage()).toHaveCount(0);
    await row().click();
    await editPage().getByRole('button', { name: 'Remove Special Day' }).click();
    await expect(question()).toContainText('The yearly Special Day applies to that date again.');
    await question().getByRole('button', { name: 'Remove' }).click();
    await expect(question()).toHaveCount(0);
    await expect(editPage()).toHaveCount(0);
    await expect(row()).toHaveCount(0);
  });

  test('keeps Save and Remove off while a save is running', async () => {
    await yearlyRow().click();
    const release = await holdRequests('PUT');
    await editPage().getByRole('button', { name: 'Save' }).click();
    await expectSaveAndRemoveOff();
    await release();
  });

  test('keeps Save and Remove off while a removal is running', async () => {
    await yearlyRow().click();
    const release = await holdRequests('DELETE');
    await editPage().getByRole('button', { name: 'Remove Special Day' }).click();
    await expect(question()).toContainText('It stops repeating');
    await question().getByRole('button', { name: 'Remove' }).click();
    await expect(question().getByRole('button', { name: 'Remove' })).toBeDisabled();
    await question().getByRole('button', { name: 'Close' }).click();
    await expect(question()).toHaveCount(0);
    await expectSaveAndRemoveOff();
    await release();
    await expect(yearlyRow()).toHaveCount(0);
  });

  test('closes the list on Back, back to the Settings menu', async () => {
    await page.goBack();
    await expect(page.getByRole('list', { name: 'Settings' })).toBeVisible();
    await expect(listPage()).toHaveCount(0);
  });
});

test.describe.serial('when a new Special Day gets two periods and its own Kitchen hours', () => {
  let page: Page;
  let owner: Owner;
  let date: string;

  function addPage() {
    return page.getByRole('dialog', { name: 'Add a Special Day', exact: true });
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    const venue = await openVenue(baseURL);
    owner = venue.owner;
    page = await openJourneyPage(browser, phoneOptions(browser));
    await logIn(page, owner, venueName);
    date = addDays(await thisWeekShownTo(page, venue.venueId), 24);
    await page.getByRole('tab', { name: 'Settings' }).click();
    await page
      .getByRole('list', { name: 'Settings' })
      .getByRole('button', { name: /^Special Days/ })
      .click();
    await page.getByRole('button', { name: 'Add a Special Day' }).click();
    await addPage().getByLabel('Note (optional)').fill('Quiz night');
    await pickDate(addPage().getByLabel('Date', { exact: true }), date);
    await addPage().getByRole('radio', { name: 'Open with its own hours' }).check();
    await pickTime(addPage(), 'Opens', '12:00');
    await pickTime(addPage(), 'Closes', '15:00');
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo });
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test('says a dinner to 01:00 ends the next day', async () => {
    await addPage().getByRole('button', { name: 'Add opening period' }).first().click();
    const dinner = addPage().getByRole('group', { name: 'Opening period 2' }).first();
    await pickTime(dinner, 'Opens', '18:00');
    await pickTime(dinner, 'Closes', '01:00');
    await expect(addPage().getByText('next day', { exact: true })).toBeVisible();
  });

  test("keeps Add opening period in sight under the Kitchen's hours", async ({ browserName }, testInfo) => {
    await openSection(addPage().getByRole('button', { name: /^Kitchen:/ }), addPage());
    await addPage().getByRole('combobox', { name: 'Kitchen' }).selectOption('open');
    const kitchen = addPage().getByRole('group', { name: "Kitchen's hours" });
    await pickTime(kitchen, 'Opens', '17:00');
    await pickTime(kitchen, 'Closes', '23:00');
    await expectFullyShown(kitchen.getByRole('button', { name: 'Add opening period' }));
    await screenshotCloseUp(addPage(), { name: 'add-special-day', browserName, testInfo });
  });

  test('closes the new Special Day on Save', async () => {
    await addPage().getByRole('button', { name: 'Save' }).click();
    await expect(addPage()).toHaveCount(0);
  });

  test("lists both periods and the Kitchen's hours", async () => {
    const row = page
      .getByRole('list', { name: 'Special Days' })
      .getByRole('button', { name: new RegExp(`^${formatLocalDate(date, { withYear: true })}`) });
    await expect(row).toContainText('Quiz night. Open 12:00 to 15:00, 18:00 to 01:00. Kitchen open 17:00 to 23:00');
  });
});

for (const width of [320, 360]) {
  test.describe.serial(`when a saved Special Day is open on a ${width}px phone`, () => {
    let page: Page;
    let owner: Owner;

    function editPage() {
      return page.getByRole('dialog', { name: 'Special Day', exact: true });
    }

    test.beforeAll(async ({ browser, baseURL }) => {
      const venue = await openVenue(baseURL);
      owner = venue.owner;
      page = await openJourneyPage(browser, phoneOptions(browser));
      await logIn(page, owner, venueName);
      const date = addDays(await thisWeekShownTo(page, venue.venueId), 24);
      await addQuizNight(owner, { venueId: venue.venueId, date });
      await page.reload();
      await page.getByRole('tab', { name: 'Settings' }).click();
      await page
        .getByRole('list', { name: 'Settings' })
        .getByRole('button', { name: /^Special Days/ })
        .click();
      await page
        .getByRole('list', { name: 'Special Days' })
        .getByRole('button', { name: new RegExp(`^${formatLocalDate(date, { withYear: true })}`) })
        .click();
      await expect(editPage()).toBeVisible();
    });

    test.afterEach(async ({ browserName }, testInfo) => {
      await screenshotStep(page, { browserName, testInfo });
    });

    test.afterAll(async () => {
      await page.close();
      await owner.api.dispose();
    });

    test('keeps the Opens and Closes boxes apart', async () => {
      await resizeWindow(page, { width, height: phoneSize.height });
      await expectBoxesApart(editPage(), editPage());
    });

    test('keeps them apart with larger text', async () => {
      await page.evaluate(() => (document.documentElement.style.fontSize = '130%'));
      await expectBoxesApart(editPage(), editPage());
    });

    test("keeps the Kitchen's own boxes apart with larger text", async () => {
      await openSection(editPage().getByRole('button', { name: /^Kitchen:/ }), editPage());
      await expectBoxesApart(editPage().getByRole('group', { name: "Kitchen's hours" }), editPage());
    });
  });
}

async function openVenue(baseURL: string | undefined) {
  const owner = await signUpOwner(baseURL);
  const venue = await createVenue(owner, { name: venueName, timeZone: 'Europe/London' });
  await addDepartment(owner, venue.id, { name: 'Bar', currentDepartmentName: 'Kitchen' });
  await setDepartmentHours(owner, {
    venueId: venue.id,
    departmentName: 'Kitchen',
    hours: { ...usualHours, closeDownMinutes: 30 },
  });
  return { owner, venueId: venue.id };
}

async function addQuizNight(owner: Owner, { venueId, date }: { venueId: string; date: string }) {
  const kitchen = await departmentNamed(owner, { venueId, departmentName: 'Kitchen' });
  await addSpecialDay(owner, {
    venueId,
    date,
    note: 'Quiz night',
    periods: [
      { opensAt: '12:00', closesAt: '15:00' },
      { opensAt: '18:00', closesAt: '01:00' },
    ],
    departments: [{ departmentId: kitchen.id, hours: 'open', periods: [{ opensAt: '17:00', closesAt: '23:00' }] }],
  });
}

async function expectBoxesApart(hours: Locator, dialog: Locator) {
  const opens = await hours.getByLabel('Opens minutes').first().boundingBox();
  const closes = await hours.getByLabel('Closes hour').first().boundingBox();
  expect(overlaps(opens as Box, closes as Box)).toBe(false);
  const widest = await dialog
    .locator('[data-slot="dialog-body"]')
    .evaluate((body) => body.scrollWidth - body.clientWidth);
  expect(widest).toBe(0);
}
