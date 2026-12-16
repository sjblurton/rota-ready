import { expect, test, type Page } from '@playwright/test';
import { answerGovUkWith } from '../gov-uk-stub';
import { expectHelpOverview, expectHelpScreenshot, openSeededVenue } from '../help-screen';

const TASK = 'set-up-your-venue';

test.describe.serial('Set up your Venue', () => {
  let page: Page;

  test.beforeAll(async ({ browser }) => {
    await answerGovUkWith({
      englandAndWales: [
        { title: "New Year's Day", date: '2027-01-01' },
        { title: 'Good Friday', date: '2027-03-26' },
        { title: 'Easter Monday', date: '2027-03-29' },
      ],
      scotland: [],
      northernIreland: [],
    });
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
