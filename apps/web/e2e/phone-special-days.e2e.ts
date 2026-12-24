import { expect, test, type Page } from '@playwright/test';
import { addDays, formatLocalDate } from '@rota-ready/shared';
import { answerGovUkWith } from './gov-uk-stub';
import {
  openJourneyPage,
  phoneOptions,
  pickDate,
  pickTime,
  screenshotCloseUp,
  screenshotStep,
  waitForAnimations,
} from './journey-page';
import {
  addDepartment,
  addSpecialDay,
  createVenue,
  logIn,
  setDepartmentHours,
  signUpOwner,
  thisWeekShownTo,
  type Owner,
} from './seed';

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
  let holidayDate: string;

  function dialog(name: string) {
    return page.getByRole('dialog', { name, exact: true });
  }

  function listPage() {
    return dialog('Special Days and Bank Holidays');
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

  async function openList() {
    await page.getByRole('tab', { name: 'Settings' }).click();
    await page
      .getByRole('list', { name: 'Settings' })
      .getByRole('button', { name: /^Special Days/ })
      .click();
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

  async function addPeriod(number: number, [opensAt, closesAt]: [string, string]) {
    const form = addPage();
    await form.getByRole('button', { name: 'Add opening period' }).first().click();
    const period = form.getByRole('group', { name: `Opening period ${number}` }).first();
    await pickTime(period, 'Opens', opensAt);
    await pickTime(period, 'Closes', closesAt);
  }

  async function expectBoxesApart(form: 'Special Day' | 'Add a Special Day') {
    const opens = await dialog(form).getByLabel('Opens minutes').first().boundingBox();
    const closes = await dialog(form).getByLabel('Closes hour').first().boundingBox();
    expect(overlaps(opens as Box, closes as Box)).toBe(false);
    const widest = await dialog(form)
      .locator('[data-slot="dialog-body"]')
      .evaluate((body) => body.scrollWidth - body.clientWidth);
    expect(widest).toBe(0);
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
    holidayDate = addDays(thisWeek, 30);
    await answerGovUkWith({
      englandAndWales: [{ title: 'Founders Day', date: holidayDate }],
      scotland: [],
      northernIreland: [],
    });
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
    await page
      .getByRole('list', { name: 'Settings' })
      .getByRole('button', { name: /^Special Days/ })
      .click();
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

  test('saves two periods, one closing after midnight, with its own hours for the Kitchen', async ({
    browserName,
  }, testInfo) => {
    await pickDate(addPage().getByLabel('Date', { exact: true }), date);
    await addPage().getByRole('radio', { name: 'Open with its own hours' }).check();
    await pickTime(addPage(), 'Opens', '12:00');
    await pickTime(addPage(), 'Closes', '15:00');
    await addPeriod(2, ['18:00', '01:00']);
    await expect(addPage().getByText('next day', { exact: true })).toBeVisible();

    await addPage()
      .getByRole('button', { name: /^Kitchen:/ })
      .click();
    await addPage().getByRole('combobox', { name: 'Kitchen' }).selectOption('open');
    const kitchen = addPage().getByRole('group', { name: "Kitchen's hours" });
    await pickTime(kitchen, 'Opens', '17:00');
    await pickTime(kitchen, 'Closes', '23:00');
    await screenshotCloseUp(addPage(), { name: 'add-special-day', browserName, testInfo });

    await addPage().getByRole('button', { name: 'Save' }).click();
    await expect(addPage()).toHaveCount(0);
    await expect(row()).toContainText('Quiz night. Open 12:00 to 15:00, 18:00 to 01:00. Kitchen open 17:00 to 23:00');
  });

  test('opens the Special Day again with what was saved', async ({ browserName }, testInfo) => {
    await screenshotCloseUp(listPage(), { name: 'list', browserName, testInfo });
    await row().click();
    await expect(editPage().getByLabel('Note (optional)')).toHaveValue('Quiz night');
    await expect(editPage().getByRole('button', { name: 'Kitchen: Open 17:00 to 23:00' })).toBeVisible();
    await expect(editPage().getByRole('button', { name: /^Bar: Same as every Department/ })).toBeVisible();
    await screenshotCloseUp(editPage(), { name: 'edit-special-day', browserName, testInfo });
  });

  test('keeps the Opens and Closes boxes apart on the narrowest phones with larger text', async ({
    browserName,
  }, testInfo) => {
    for (const width of [320, 360]) {
      await page.setViewportSize({ width, height: phoneSize.height });
      await expectBoxesApart('Special Day');
      await page.evaluate(() => (document.documentElement.style.fontSize = '130%'));
      await expectBoxesApart('Special Day');
      await editPage()
        .getByRole('button', { name: /^Kitchen:/ })
        .click();
      await waitForAnimations(editPage());
      await screenshotStep(page, { browserName, testInfo, name: `${width}-large-text` });
      await editPage()
        .getByRole('button', { name: /^Kitchen:/ })
        .click();
      await page.evaluate(() => (document.documentElement.style.fontSize = ''));
    }
    await page.setViewportSize(phoneSize);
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

  test('asks before closing a Bank Holiday made into a Special Day and then changed', async () => {
    await listPage()
      .getByRole('button', { name: /^Make it a Special Day: / })
      .first()
      .click();
    const form = page.getByRole('dialog', { name: /a Special Day$/ });
    await form.getByLabel('Note (optional)').fill('Fair');
    await page.goBack();
    await expect(question()).toContainText('Leave without saving?');
    await question().getByRole('button', { name: 'Discard changes' }).click();
    await expect(question()).toHaveCount(0);
    await expect(form).toHaveCount(0);
  });

  test('asks before dropping a choice of one year only, and not once back on every year', async () => {
    await addSpecialDay(owner, { venueId, date, note: 'Founders night', periods: [], repeatsEveryYear: true });
    await page.reload();
    await openList();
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
