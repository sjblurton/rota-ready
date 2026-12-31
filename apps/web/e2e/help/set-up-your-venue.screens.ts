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

  test('the whole Settings tab with every step ringed', async () => {
    await expect(page.getByRole('button', { name: /^Make it a Special Day: / }).first()).toBeVisible();
    await expectHelpOverview(page, {
      task: TASK,
      steps: [
        { stepNumber: 1, target: page.getByRole('button', { name: 'Manage Roles' }) },
        { stepNumber: 2, target: page.getByRole('button', { name: 'Add a Department' }) },
        { stepNumber: 3, target: page.getByRole('button', { name: "Edit Tuesday's Opening Hours" }) },
        { stepNumber: 4, target: page.getByRole('button', { name: 'Add Special Day' }) },
        { stepNumber: 5, target: page.getByRole('button', { name: /^Make it a Special Day: / }).first() },
      ],
    });
  });

  test('1. click Manage Roles', async () => {
    await expectHelpScreenshot(page, {
      task: TASK,
      stepNumber: 1,
      targets: [page.getByRole('button', { name: 'Manage Roles' })],
      padding: { x: 560, y: 110 },
    });
  });

  test('2. click Add a Department', async () => {
    await expectHelpScreenshot(page, {
      task: TASK,
      stepNumber: 2,
      targets: [page.getByRole('button', { name: 'Add a Department' })],
      padding: { x: 330, y: 100 },
    });
  });

  test('3. click Edit on a day', async () => {
    await expectHelpScreenshot(page, {
      task: TASK,
      stepNumber: 3,
      targets: [page.getByRole('button', { name: "Edit Tuesday's Opening Hours" })],
      padding: { x: 230, y: 90 },
    });
  });

  test('4. click Add Special Day', async () => {
    await expectHelpScreenshot(page, {
      task: TASK,
      stepNumber: 4,
      targets: [page.getByRole('button', { name: 'Add Special Day' })],
      padding: { x: 330, y: 100 },
    });
  });

  test('5. click Make it a Special Day next to a Bank Holiday', async () => {
    await expectHelpScreenshot(page, {
      task: TASK,
      stepNumber: 5,
      targets: [page.getByRole('button', { name: /^Make it a Special Day: / }).first()],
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
    await expect(page.getByRole('button', { name: /^Bank Holidays/ })).toBeVisible();
  });

  test.afterAll(async () => {
    await page.close();
  });

  test('the Settings tab with every step ringed', async () => {
    await expectHelpOverview(page, {
      task: TASK,
      layout: 'phone',
      fullPage: false,
      steps: [
        { stepNumber: 1, target: page.getByRole('button', { name: /^Roles/ }) },
        { stepNumber: 2, target: page.getByRole('button', { name: /^Departments/ }) },
        { stepNumber: 3, target: page.getByRole('button', { name: /^Opening Hours/ }) },
        { stepNumber: 4, target: page.getByRole('button', { name: /^Special Days/ }) },
        { stepNumber: 5, target: page.getByRole('button', { name: /^Bank Holidays/ }) },
      ],
    });
  });

  test('tapping Roles opens them', async () => {
    await page.getByRole('button', { name: /^Roles/ }).click();
    await expect(page.getByRole('dialog', { name: 'Roles', exact: true })).toBeVisible();
  });

  test('1. tap Add a Role', async () => {
    await expectPhoneStep(page, {
      stepNumber: 1,
      target: page.getByRole('dialog', { name: 'Roles', exact: true }).getByRole('button', { name: 'Add a Role' }),
      screenHeight: 470,
    });
  });

  test('the back arrow leaves Roles', async () => {
    await page.getByRole('dialog', { name: 'Roles', exact: true }).getByRole('button', { name: 'Back' }).click();
    await expect(page.getByRole('dialog', { name: 'Roles', exact: true })).toBeHidden();
  });

  test('tapping Departments opens them', async () => {
    await page.getByRole('button', { name: /^Departments/ }).click();
    await expect(page.getByRole('dialog', { name: 'Departments', exact: true })).toBeVisible();
  });

  test('2. tap Add a Department', async () => {
    await expectPhoneStep(page, {
      stepNumber: 2,
      target: page
        .getByRole('dialog', { name: 'Departments', exact: true })
        .getByRole('button', { name: 'Add a Department' }),
      screenHeight: 470,
    });
  });

  test('the back arrow leaves Departments', async () => {
    await page.getByRole('dialog', { name: 'Departments', exact: true }).getByRole('button', { name: 'Back' }).click();
    await expect(page.getByRole('dialog', { name: 'Departments', exact: true })).toBeHidden();
  });

  test('tapping Opening Hours opens them', async () => {
    await page.getByRole('button', { name: /^Opening Hours/ }).click();
    await expect(page.getByRole('dialog', { name: 'Opening Hours', exact: true })).toBeVisible();
  });

  test('3. tap a day', async () => {
    await expectPhoneStep(page, {
      stepNumber: 3,
      target: page
        .getByRole('dialog', { name: 'Opening Hours', exact: true })
        .getByRole('button', { name: /^Tuesday/ }),
      screenHeight: 441,
    });
  });

  test('tapping Tuesday opens its hours', async () => {
    await page
      .getByRole('dialog', { name: 'Opening Hours', exact: true })
      .getByRole('button', { name: /^Tuesday/ })
      .click();
    await expect(page.getByRole('dialog', { name: 'Tuesday, Kitchen', exact: true })).toBeVisible();
  });

  test("the back arrow leaves Tuesday's hours", async () => {
    await page
      .getByRole('dialog', { name: 'Tuesday, Kitchen', exact: true })
      .getByRole('button', { name: 'Back' })
      .click();
    await expect(page.getByRole('dialog', { name: 'Tuesday, Kitchen', exact: true })).toBeHidden();
  });

  test('the back arrow leaves Opening Hours', async () => {
    await page
      .getByRole('dialog', { name: 'Opening Hours', exact: true })
      .getByRole('button', { name: 'Back' })
      .click();
    await expect(page.getByRole('dialog', { name: 'Opening Hours', exact: true })).toBeHidden();
  });

  test('tapping Special Days opens them', async () => {
    await page.getByRole('button', { name: /^Special Days/ }).click();
    await expect(page.getByRole('dialog', { name: 'Special Days', exact: true })).toBeVisible();
  });

  test('4. tap Add a Special Day', async () => {
    await expectPhoneStep(page, {
      stepNumber: 4,
      target: page
        .getByRole('dialog', { name: 'Special Days', exact: true })
        .getByRole('button', { name: 'Add a Special Day' }),
      screenHeight: 470,
    });
  });

  test('the back arrow leaves Special Days', async () => {
    await page.getByRole('dialog', { name: 'Special Days', exact: true }).getByRole('button', { name: 'Back' }).click();
    await expect(page.getByRole('dialog', { name: 'Special Days', exact: true })).toBeHidden();
  });

  test('tapping Bank Holidays opens them', async () => {
    await page.getByRole('button', { name: /^Bank Holidays/ }).click();
    await expect(page.getByRole('dialog', { name: 'Bank Holidays', exact: true })).toBeVisible();
  });

  test('5. tap a Bank Holiday', async () => {
    await expectPhoneStep(page, {
      stepNumber: 5,
      target: page
        .getByRole('dialog', { name: 'Bank Holidays', exact: true })
        .getByRole('button', { name: /Good Friday$/ }),
      screenHeight: 625,
    });
  });

  test('tapping a Bank Holiday offers it as a yearly Special Day', async () => {
    await page
      .getByRole('dialog', { name: 'Bank Holidays', exact: true })
      .getByRole('button', { name: /Good Friday$/ })
      .click();
    await expect(page.getByRole('checkbox', { name: /^Repeat every year on Good Friday/ })).toBeChecked();
  });
});

type ExpectPhoneStepArguments = { stepNumber: number; target: Locator; screenHeight: number };

async function expectPhoneStep(page: Page, { stepNumber, target, screenHeight }: ExpectPhoneStepArguments) {
  await resizeWindow(page, { width: 390, height: screenHeight });
  await expectHelpScreenshot(page, {
    task: TASK,
    layout: 'phone',
    stepNumber,
    targets: [target],
    padding: { x: 390, y: screenHeight },
  });
}
