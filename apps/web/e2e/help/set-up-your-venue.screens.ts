import { expect, test, type Locator, type Page } from '@playwright/test';
import { answerGovUkWith } from '../gov-uk-stub';
import { expectHelpOverview, expectHelpScreenshot, openSeededVenue } from '../help-screen';
import { phoneOptions } from '../journey-page';
import { resizeWindow } from '../resize-window';

const TASK = 'set-up-your-venue';
const bankHolidays = {
  englandAndWales: [
    { title: "New Year's Day", date: '2027-01-01' },
    { title: 'Good Friday', date: '2027-03-26' },
    { title: 'Easter Monday', date: '2027-03-29' },
  ],
  scotland: [],
  northernIreland: [],
};

test.describe.serial('Set up your Venue on a computer', () => {
  let page: Page;

  test.beforeAll(async ({ browser }) => {
    await answerGovUkWith(bankHolidays);
    ({ page } = await openSeededVenue(browser));
    await page.getByRole('tab', { name: 'Settings' }).click();
    await expect(page.getByRole('heading', { name: 'A usual week' })).toBeVisible();
  });

  test.afterAll(async () => {
    await page.close();
  });

  function manageRoles() {
    return page.getByRole('button', { name: 'Manage Roles' });
  }

  function editTuesday() {
    return page.getByRole('button', { name: "Edit Tuesday's Opening Hours" });
  }

  function addSpecialDay() {
    return page.getByRole('button', { name: 'Add Special Day' });
  }

  function makeItASpecialDay() {
    return page.getByRole('button', { name: /^Make it a Special Day: / }).first();
  }

  function addDepartment() {
    return page.getByRole('button', { name: 'Add a Department' });
  }

  test('the whole Settings tab with every step ringed', async () => {
    await expect(makeItASpecialDay()).toBeVisible();
    await expectHelpOverview(page, {
      task: TASK,
      steps: [
        { stepNumber: 1, target: manageRoles() },
        { stepNumber: 2, target: addDepartment() },
        { stepNumber: 3, target: editTuesday() },
        { stepNumber: 4, target: addSpecialDay() },
        { stepNumber: 5, target: makeItASpecialDay() },
      ],
    });
  });

  test('1. click Manage Roles', async () => {
    await expectHelpScreenshot(page, {
      task: TASK,
      stepNumber: 1,
      targets: [manageRoles()],
      padding: { x: 560, y: 110 },
    });
  });

  test('2. click Add a Department', async () => {
    await expectHelpScreenshot(page, {
      task: TASK,
      stepNumber: 2,
      targets: [addDepartment()],
      padding: { x: 330, y: 100 },
    });
  });

  test('3. click Edit on a day', async () => {
    await expectHelpScreenshot(page, {
      task: TASK,
      stepNumber: 3,
      targets: [editTuesday()],
      padding: { x: 230, y: 90 },
    });
  });

  test('4. click Add Special Day', async () => {
    await expectHelpScreenshot(page, {
      task: TASK,
      stepNumber: 4,
      targets: [addSpecialDay()],
      padding: { x: 330, y: 100 },
    });
  });

  test('5. click Make it a Special Day next to a Bank Holiday', async () => {
    await expectHelpScreenshot(page, {
      task: TASK,
      stepNumber: 5,
      targets: [makeItASpecialDay()],
      padding: { x: 330, y: 100 },
    });
  });
});

test.describe.serial('Set up your Venue on a phone', () => {
  let page: Page;

  test.beforeAll(async ({ browser }) => {
    await answerGovUkWith(bankHolidays);
    ({ page } = await openSeededVenue(browser, phoneOptions(browser)));
    await page.getByRole('tab', { name: 'Settings' }).click();
    await expect(line('Bank Holidays')).toBeVisible();
  });

  test.afterAll(async () => {
    await page.close();
  });

  function line(name: string) {
    return page.getByRole('button', { name: new RegExp(`^${name}`) });
  }

  function opened(name: string) {
    return page.getByRole('dialog', { name, exact: true });
  }

  async function expectPhoneStep(stepNumber: number, target: Locator, screenHeight: number) {
    await resizeWindow(page, { width: 390, height: screenHeight });
    await expectHelpScreenshot(page, {
      task: TASK,
      layout: 'phone',
      stepNumber,
      targets: [target],
      padding: { x: 390, y: screenHeight },
    });
  }

  test('the Settings tab with every step ringed', async () => {
    await expectHelpOverview(page, {
      task: TASK,
      layout: 'phone',
      fullPage: false,
      steps: ['Roles', 'Departments', 'Opening Hours', 'Special Days', 'Bank Holidays'].map((name, index) => ({
        stepNumber: index + 1,
        target: line(name),
      })),
    });
  });

  test('tapping Roles opens them', async () => {
    await line('Roles').click();
    await expect(opened('Roles')).toBeVisible();
  });

  test('1. tap Add a Role', async () => {
    await expectPhoneStep(1, opened('Roles').getByRole('button', { name: 'Add a Role' }), 470);
  });

  test('the back arrow leaves Roles', async () => {
    await opened('Roles').getByRole('button', { name: 'Back' }).click();
    await expect(opened('Roles')).toBeHidden();
  });

  test('tapping Departments opens them', async () => {
    await line('Departments').click();
    await expect(opened('Departments')).toBeVisible();
  });

  test('2. tap Add a Department', async () => {
    await expectPhoneStep(2, opened('Departments').getByRole('button', { name: 'Add a Department' }), 470);
  });

  test('the back arrow leaves Departments', async () => {
    await opened('Departments').getByRole('button', { name: 'Back' }).click();
    await expect(opened('Departments')).toBeHidden();
  });

  test('tapping Opening Hours opens them', async () => {
    await line('Opening Hours').click();
    await expect(opened('Opening Hours')).toBeVisible();
  });

  test('3. tap a day', async () => {
    await expectPhoneStep(3, opened('Opening Hours').getByRole('button', { name: /^Tuesday/ }), 441);
  });

  test('tapping Tuesday opens its hours', async () => {
    await opened('Opening Hours')
      .getByRole('button', { name: /^Tuesday/ })
      .click();
    await expect(opened('Tuesday, Kitchen')).toBeVisible();
  });

  test("the back arrow leaves Tuesday's hours", async () => {
    await opened('Tuesday, Kitchen').getByRole('button', { name: 'Back' }).click();
    await expect(opened('Tuesday, Kitchen')).toBeHidden();
  });

  test('the back arrow leaves Opening Hours', async () => {
    await opened('Opening Hours').getByRole('button', { name: 'Back' }).click();
    await expect(opened('Opening Hours')).toBeHidden();
  });

  test('tapping Special Days opens them', async () => {
    await line('Special Days').click();
    await expect(opened('Special Days')).toBeVisible();
  });

  test('4. tap Add a Special Day', async () => {
    await expectPhoneStep(4, opened('Special Days').getByRole('button', { name: 'Add a Special Day' }), 470);
  });

  test('the back arrow leaves Special Days', async () => {
    await opened('Special Days').getByRole('button', { name: 'Back' }).click();
    await expect(opened('Special Days')).toBeHidden();
  });

  test('tapping Bank Holidays opens them', async () => {
    await line('Bank Holidays').click();
    await expect(opened('Bank Holidays')).toBeVisible();
  });

  test('5. tap a Bank Holiday', async () => {
    await expectPhoneStep(5, opened('Bank Holidays').getByRole('button', { name: /Good Friday$/ }), 625);
  });

  test('tapping a Bank Holiday offers it as a yearly Special Day', async () => {
    await opened('Bank Holidays')
      .getByRole('button', { name: /Good Friday$/ })
      .click();
    await expect(page.getByRole('checkbox', { name: /^Repeat every year on Good Friday/ })).toBeChecked();
  });
});
