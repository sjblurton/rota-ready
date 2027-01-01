import { expect, test, type Locator, type Page } from '@playwright/test';
import { addDays, departmentHours, formatLocalDate, specialDayListSchema } from '@rota-ready/shared';
import {
  expectFullyShown,
  expectTime,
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

type AddQuizNightArguments = { venueId: string; date: string };

let page: Page;
let owner: Owner;
let usualVenueId: string;

test.beforeAll(async ({ browser, baseURL }) => {
  owner = await signUpOwner(baseURL);
  usualVenueId = (await createVenue(owner, { name: venueName, timeZone: 'Europe/London' })).id;
  await addDepartment(owner, usualVenueId, { name: 'Bar', currentDepartmentName: 'Kitchen' });
  await setDepartmentHours(owner, {
    venueId: usualVenueId,
    departmentName: 'Kitchen',
    hours: { ...usualHours, closeDownMinutes: 30 },
  });
  page = await openJourneyPage(browser, phoneOptions(browser));
  await logIn(page, owner, venueName);
});

test.afterEach(async ({ browserName }, testInfo) => {
  await screenshotStep(page, { browserName, testInfo });
});

test.afterAll(async () => {
  await page.close();
  await owner.api.dispose();
});

test.describe.serial('Special Days on a phone', () => {
  let venueId: string;
  let date: string;

  function row() {
    return listPage()
      .getByRole('list', { name: 'Special Days' })
      .getByRole('button', { name: new RegExp(`^${formatLocalDate(date, { withYear: true })}`) });
  }

  test.beforeAll(async () => {
    venueId = usualVenueId;
    date = addDays(await thisWeekShownTo(page, venueId), 24);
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
  let date: string;

  test.beforeAll(async () => {
    await removeEverySpecialDay();
    date = addDays(await thisWeekShownTo(page, usualVenueId), 24);
    await page.getByRole('tab', { name: 'Settings' }).click();
    await page
      .getByRole('list', { name: 'Settings' })
      .getByRole('button', { name: /^Special Days/ })
      .click();
    await page.getByRole('button', { name: 'Add a Special Day' }).click();
    const form = page.getByRole('dialog', { name: 'Add a Special Day', exact: true });
    await form.getByLabel('Note (optional)').fill('Quiz night');
    await pickDate(form.getByLabel('Date', { exact: true }), date);
    await form.getByRole('radio', { name: 'Open with its own hours' }).check();
    await pickTime(form, 'Opens', '12:00');
    await pickTime(form, 'Closes', '15:00');
    await form.getByRole('button', { name: 'Add opening period' }).first().click();
    await pickTime(form.getByRole('group', { name: 'Opening period 2' }).first(), 'Opens', '18:00');
    await openSection(form.getByRole('button', { name: /^Kitchen:/ }), form);
  });

  test('says a dinner to 01:00 ends the next day', async () => {
    const form = page.getByRole('dialog', { name: 'Add a Special Day', exact: true });
    await pickTime(form.getByRole('group', { name: 'Opening period 2' }).first(), 'Closes', '01:00');
    await expect(form.getByText('next day', { exact: true })).toBeVisible();
  });

  test("keeps Add opening period in sight under the Kitchen's hours", async ({ browserName }, testInfo) => {
    const form = page.getByRole('dialog', { name: 'Add a Special Day', exact: true });
    await form.getByRole('combobox', { name: 'Kitchen' }).selectOption(departmentHours.open);
    const kitchen = form.getByRole('group', { name: "Kitchen's hours" });
    await pickTime(kitchen, 'Opens', '17:00');
    await pickTime(kitchen, 'Closes', '23:00');
    await expectFullyShown(kitchen.getByRole('button', { name: 'Add opening period' }));
    await screenshotCloseUp(form, { name: 'add-special-day', browserName, testInfo });
  });

  test('closes the new Special Day on Save', async () => {
    const form = page.getByRole('dialog', { name: 'Add a Special Day', exact: true });
    await form.getByRole('button', { name: 'Save' }).click();
    await expect(form).toHaveCount(0);
  });

  test('lists both periods', async () => {
    const row = page
      .getByRole('list', { name: 'Special Days' })
      .getByRole('button', { name: new RegExp(`^${formatLocalDate(date, { withYear: true })}`) });
    await expect(row).toContainText('Quiz night. Open 12:00 to 15:00, 18:00 to 01:00');
  });

  test("lists the Kitchen's hours", async () => {
    const row = page
      .getByRole('list', { name: 'Special Days' })
      .getByRole('button', { name: new RegExp(`^${formatLocalDate(date, { withYear: true })}`) });
    await expect(row).toContainText('Kitchen open 17:00 to 23:00');
  });

  test('opens it again with the saved note', async ({ browserName }, testInfo) => {
    await screenshotCloseUp(page.getByRole('dialog', { name: 'Special Days', exact: true }), {
      name: 'list',
      browserName,
      testInfo,
    });
    await page
      .getByRole('list', { name: 'Special Days' })
      .getByRole('button', { name: new RegExp(`^${formatLocalDate(date, { withYear: true })}`) })
      .click();
    await expect(
      page.getByRole('dialog', { name: 'Special Day', exact: true }).getByLabel('Note (optional)'),
    ).toHaveValue('Quiz night');
  });

  test('shows the hours saved for each Department', async ({ browserName }, testInfo) => {
    const saved = page.getByRole('dialog', { name: 'Special Day', exact: true });
    await expect(saved.getByRole('button', { name: 'Kitchen: Open 17:00 to 23:00' })).toBeVisible();
    await expect(saved.getByRole('button', { name: /^Bar: Same as every Department/ })).toBeVisible();
    await screenshotCloseUp(saved, { name: 'edit-special-day', browserName, testInfo });
  });

  test('shows the saved periods', async () => {
    const saved = page.getByRole('dialog', { name: 'Special Day', exact: true });
    const lunch = saved.getByRole('group', { name: 'Opening period 1' }).first();
    const dinner = saved.getByRole('group', { name: 'Opening period 2' }).first();
    await expectTime(lunch, 'Opens', '12:00');
    await expectTime(lunch, 'Closes', '15:00');
    await expectTime(dinner, 'Opens', '18:00');
    await expectTime(dinner, 'Closes', '01:00');
  });
});

test.describe.serial('when a saved Special Day is changed and then closed', () => {
  let date: string;

  test.beforeAll(async () => {
    date = await openSavedSpecialDay();
    await page
      .getByRole('dialog', { name: 'Special Day', exact: true })
      .getByLabel('Note (optional)')
      .fill('Stocktake');
  });

  test('asks before closing on Back', async () => {
    await page.goBack();
    await expect(page.getByRole('alertdialog')).toContainText('Leave without saving?');
  });

  test('closes on Discard changes', async () => {
    await page.getByRole('alertdialog').getByRole('button', { name: 'Discard changes' }).click();
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
    await expect(page.getByRole('dialog', { name: 'Special Day', exact: true })).toHaveCount(0);
  });

  test('keeps the saved note in the list', async () => {
    const row = page
      .getByRole('list', { name: 'Special Days' })
      .getByRole('button', { name: new RegExp(`^${formatLocalDate(date, { withYear: true })}`) });
    await expect(row).toContainText('Quiz night');
  });
});

test.describe.serial('when a saved Special Day is left unchanged', () => {
  test.beforeAll(async () => {
    await openSavedSpecialDay();
  });

  test('closes on Back without asking', async () => {
    await page.goBack();
    await expect(page.getByRole('dialog', { name: 'Special Day', exact: true })).toHaveCount(0);
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
  });
});

test.describe.serial('when the Owner removes a saved Special Day', () => {
  test.beforeAll(async () => {
    await openSavedSpecialDay();
  });

  test('asks before removing it', async () => {
    await page
      .getByRole('dialog', { name: 'Special Day', exact: true })
      .getByRole('button', { name: 'Remove Special Day' })
      .click();
    await expect(page.getByRole('alertdialog')).toContainText('That day goes back to its usual hours.');
  });

  test('closes the Special Day on Remove', async () => {
    await page.getByRole('alertdialog').getByRole('button', { name: 'Remove' }).click();
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
    await expect(page.getByRole('dialog', { name: 'Special Day', exact: true })).toHaveCount(0);
  });

  test('says no Special Days are coming up', async () => {
    const list = page.getByRole('dialog', { name: 'Special Days', exact: true });
    await expect(list.getByText('No Special Days coming up.')).toBeVisible();
    await expect(list).toBeVisible();
  });
});

for (const width of [320, 360]) {
  test.describe.serial(`when a saved Special Day is open on a ${width}px phone`, () => {
    test.beforeAll(async () => {
      await openSavedSpecialDay();
      await resizeWindow(page, { width, height: phoneSize.height });
    });

    test('keeps the Opens and Closes boxes apart', async () => {
      await expectBoxesApart(page.getByRole('dialog', { name: 'Special Day', exact: true }));
    });

    test('has no sideways scroll', async () => {
      await expectNoSidewaysScroll(page.getByRole('dialog', { name: 'Special Day', exact: true }));
    });

    test('keeps the Opens and Closes boxes apart with larger text', async () => {
      await page.evaluate(() => (document.documentElement.style.fontSize = '130%'));
      await expectBoxesApart(page.getByRole('dialog', { name: 'Special Day', exact: true }));
    });

    test('has no sideways scroll with larger text', async () => {
      await expectNoSidewaysScroll(page.getByRole('dialog', { name: 'Special Day', exact: true }));
    });

    test("keeps the Kitchen's own boxes apart with larger text", async () => {
      const saved = page.getByRole('dialog', { name: 'Special Day', exact: true });
      await openSection(saved.getByRole('button', { name: /^Kitchen:/ }), saved);
      await expectBoxesApart(saved.getByRole('group', { name: "Kitchen's hours" }));
    });

    test("has no sideways scroll with the Kitchen's hours open", async ({ browserName }, testInfo) => {
      await expectNoSidewaysScroll(page.getByRole('dialog', { name: 'Special Day', exact: true }));
      await screenshotStep(page, { browserName, testInfo, name: `${width}-large-text` });
    });
  });
}

function dialog(name: string) {
  return page.getByRole('dialog', { name, exact: true });
}

function question() {
  return page.getByRole('alertdialog');
}

function menuLine() {
  return page.getByRole('list', { name: 'Settings' }).getByRole('button', { name: /^Special Days/ });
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

function yearlyRow() {
  return listPage()
    .getByRole('list', { name: 'Special Days' })
    .getByRole('button', { name: /every year/ });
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

async function removeEverySpecialDay() {
  const path = `/api/venues/${usualVenueId}/special-days`;
  const specialDays = specialDayListSchema.parse(await (await owner.api.get(path)).json());
  for (const { id } of specialDays) {
    expect((await owner.api.delete(`${path}/${id}`)).ok()).toBe(true);
  }
}

async function openSavedSpecialDay() {
  await removeEverySpecialDay();
  const date = addDays(await thisWeekShownTo(page, usualVenueId), 24);
  await addQuizNight({ venueId: usualVenueId, date });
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
  await expect(page.getByRole('dialog', { name: 'Special Day', exact: true })).toBeVisible();
  return date;
}

async function addQuizNight({ venueId, date }: AddQuizNightArguments) {
  const kitchen = await departmentNamed(owner, { venueId, departmentName: 'Kitchen' });
  await addSpecialDay(owner, {
    venueId,
    date,
    note: 'Quiz night',
    periods: [
      { opensAt: '12:00', closesAt: '15:00' },
      { opensAt: '18:00', closesAt: '01:00' },
    ],
    departments: [
      { departmentId: kitchen.id, hours: departmentHours.open, periods: [{ opensAt: '17:00', closesAt: '23:00' }] },
    ],
  });
}

async function expectBoxesApart(hours: Locator) {
  const opens = await hours.getByLabel('Opens minutes').first().boundingBox();
  const closes = await hours.getByLabel('Closes hour').first().boundingBox();
  expect(overlaps(opens as Box, closes as Box)).toBe(false);
}

async function expectNoSidewaysScroll(dialog: Locator) {
  const widest = await dialog
    .locator('[data-slot="dialog-body"]')
    .evaluate((body) => body.scrollWidth - body.clientWidth);
  expect(widest).toBe(0);
}
