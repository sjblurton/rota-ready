import { expect, test, type Page } from '@playwright/test';
import { addDays, departmentHours, formatLocalDate } from '@rota-ready/shared';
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
import { required } from './required';
import {
  addDepartment,
  addSpecialDay,
  createVenue,
  logIn,
  removeEverySpecialDay,
  setDepartmentHours,
  signUpOwner,
  thisWeekShownTo,
  type Owner,
} from './seed';

const venueName = 'The Red Lion';
const usualHours = { weekdays: [1, 2, 3, 4, 5, 6, 7], periods: [{ opensAt: '12:00', closesAt: '22:00' }] };
const phoneSize = { width: 390, height: 844 };

let page: Page;
let owner: Owner;
let venueId: string;

test.beforeAll(async ({ browser, baseURL }) => {
  owner = await signUpOwner(baseURL);
  venueId = (await createVenue(owner, { name: venueName, timeZone: 'Europe/London' })).id;
  await addDepartment(owner, venueId, { name: 'Bar', currentDepartmentName: 'Kitchen' });
  await setDepartmentHours(owner, {
    venueId,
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
  let date: string;

  test.beforeAll(async () => {
    date = addDays(await thisWeekShownTo(page, venueId), 24);
  });

  test('opens the list with Add a Special Day at the bottom', async () => {
    await page.getByRole('tab', { name: 'Settings' }).click();
    await expect(
      page.getByRole('list', { name: 'Settings' }).getByRole('button', { name: /^Special Days/ }),
    ).toContainText('None coming up');
    await page
      .getByRole('list', { name: 'Settings' })
      .getByRole('button', { name: /^Special Days/ })
      .click();
    await expect(
      page.getByRole('dialog', { name: 'Special Days', exact: true }).getByText('No Special Days coming up.'),
    ).toBeVisible();
    const newDayButton = page
      .getByRole('dialog', { name: 'Special Days', exact: true })
      .getByRole('button', { name: 'Add a Special Day' });
    const add = required(await newDayButton.boundingBox(), 'No button');
    expect(phoneSize.height - add.y - add.height).toBeLessThan(24);
  });

  test('asks before closing a new Special Day with something typed in it', async () => {
    await page
      .getByRole('dialog', { name: 'Special Days', exact: true })
      .getByRole('button', { name: 'Add a Special Day' })
      .click();
    await page
      .getByRole('dialog', { name: 'Add a Special Day', exact: true })
      .getByLabel('Note (optional)')
      .fill('Quiz night');
    await page.goBack();
    await expect(page.getByRole('alertdialog')).toContainText('Leave without saving?');
    await page.getByRole('alertdialog').getByRole('button', { name: 'Cancel' }).click();
    await expect(
      page.getByRole('dialog', { name: 'Add a Special Day', exact: true }).getByLabel('Note (optional)'),
    ).toHaveValue('Quiz night');
  });

  test('asks before dropping a choice of one year only, and not once back on every year', async () => {
    await addSpecialDay(owner, { venueId, date, note: 'Founders night', periods: [], repeatsEveryYear: true });
    await page.reload();
    await page.getByRole('tab', { name: 'Settings' }).click();
    await expect(
      page.getByRole('list', { name: 'Settings' }).getByRole('button', { name: /^Special Days/ }),
    ).toContainText(`Next: ${formatLocalDate(date)}, Founders night`);
    await page
      .getByRole('list', { name: 'Settings' })
      .getByRole('button', { name: /^Special Days/ })
      .click();
    await page
      .getByRole('dialog', { name: 'Special Days', exact: true })
      .getByRole('list', { name: 'Special Days' })
      .getByRole('button', { name: /every year/ })
      .click();
    await page
      .getByRole('dialog', { name: 'Special Day', exact: true })
      .getByRole('radio', { name: 'One year only' })
      .check();
    await page.goBack();
    await expect(page.getByRole('alertdialog')).toContainText('Leave without saving?');
    await page.getByRole('alertdialog').getByRole('button', { name: 'Cancel' }).click();
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
    await page
      .getByRole('dialog', { name: 'Special Day', exact: true })
      .getByRole('radio', { name: 'Every year' })
      .check();
    await page.goBack();
    await expect(page.getByRole('dialog', { name: 'Special Day', exact: true })).toHaveCount(0);
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
  });

  test('says the yearly Special Day applies again when removing its one year', async () => {
    const dayRow = page
      .getByRole('dialog', { name: 'Special Days', exact: true })
      .getByRole('list', { name: 'Special Days' })
      .getByRole('button', { name: new RegExp(`^${formatLocalDate(date, { withYear: true })}`) });
    await page
      .getByRole('dialog', { name: 'Special Days', exact: true })
      .getByRole('list', { name: 'Special Days' })
      .getByRole('button', { name: /every year/ })
      .click();
    await page
      .getByRole('dialog', { name: 'Special Day', exact: true })
      .getByRole('radio', { name: 'One year only' })
      .check();
    await page.getByRole('dialog', { name: 'Special Day', exact: true }).getByRole('button', { name: 'Save' }).click();
    await expect(page.getByRole('dialog', { name: 'Special Day', exact: true })).toHaveCount(0);
    await dayRow.click();
    await page
      .getByRole('dialog', { name: 'Special Day', exact: true })
      .getByRole('button', { name: 'Remove Special Day' })
      .click();
    await expect(page.getByRole('alertdialog')).toContainText('The yearly Special Day applies to that date again.');
    await page.getByRole('alertdialog').getByRole('button', { name: 'Remove' }).click();
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
    await expect(page.getByRole('dialog', { name: 'Special Day', exact: true })).toHaveCount(0);
    await expect(dayRow).toHaveCount(0);
  });

  test('keeps Save and Remove off while a save is running', async () => {
    await page
      .getByRole('dialog', { name: 'Special Days', exact: true })
      .getByRole('list', { name: 'Special Days' })
      .getByRole('button', { name: /every year/ })
      .click();
    const release = await holdRequests('PUT');
    await page.getByRole('dialog', { name: 'Special Day', exact: true }).getByRole('button', { name: 'Save' }).click();
    await expectSaveAndRemoveOff();
    await release();
  });

  test('keeps Save and Remove off while a removal is running', async () => {
    await page
      .getByRole('dialog', { name: 'Special Days', exact: true })
      .getByRole('list', { name: 'Special Days' })
      .getByRole('button', { name: /every year/ })
      .click();
    const release = await holdRequests('DELETE');
    await page
      .getByRole('dialog', { name: 'Special Day', exact: true })
      .getByRole('button', { name: 'Remove Special Day' })
      .click();
    await expect(page.getByRole('alertdialog')).toContainText('It stops repeating');
    await page.getByRole('alertdialog').getByRole('button', { name: 'Remove' }).click();
    await expect(page.getByRole('alertdialog').getByRole('button', { name: 'Remove' })).toBeDisabled();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Close' }).click();
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
    await expectSaveAndRemoveOff();
    await release();
    await expect(
      page
        .getByRole('dialog', { name: 'Special Days', exact: true })
        .getByRole('list', { name: 'Special Days' })
        .getByRole('button', { name: /every year/ }),
    ).toHaveCount(0);
  });

  test('closes the list on Back, back to the Settings menu', async () => {
    await page.goBack();
    await expect(page.getByRole('list', { name: 'Settings' })).toBeVisible();
    await expect(page.getByRole('dialog', { name: 'Special Days', exact: true })).toHaveCount(0);
  });
});

test.describe.serial('when a new Special Day gets two periods and its own Kitchen hours', () => {
  let date: string;

  test.beforeAll(async () => {
    await removeEverySpecialDay(owner, venueId);
    date = addDays(await thisWeekShownTo(page, venueId), 24);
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

  test('lists the saved note', async () => {
    const row = page
      .getByRole('list', { name: 'Special Days' })
      .getByRole('button', { name: new RegExp(`^${formatLocalDate(date, { withYear: true })}`) });
    await expect(row).toContainText('Quiz night.');
  });

  test('lists both periods', async () => {
    const row = page
      .getByRole('list', { name: 'Special Days' })
      .getByRole('button', { name: new RegExp(`^${formatLocalDate(date, { withYear: true })}`) });
    await expect(row).toContainText('Open 12:00 to 15:00, 18:00 to 01:00');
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
    await expect(page.getByRole('dialog', { name: 'Special Day', exact: true })).toHaveCount(0);
    await page.unrouteAll({ behavior: 'wait' });
  };
}

async function expectSaveAndRemoveOff() {
  await expect(
    page.getByRole('dialog', { name: 'Special Day', exact: true }).getByRole('button', { name: 'Save' }),
  ).toBeDisabled();
  await expect(
    page.getByRole('dialog', { name: 'Special Day', exact: true }).getByRole('button', { name: 'Remove Special Day' }),
  ).toBeDisabled();
}
