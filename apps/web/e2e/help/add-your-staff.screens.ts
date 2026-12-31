import { expect, test, type Locator, type Page } from '@playwright/test';
import { expectHelpOverview, expectHelpScreenshot, openSeededVenue } from '../help-screen';
import { phoneOptions } from '../journey-page';

const TASK = 'add-your-staff';
const STAFF_MEMBER = 'Dan Price';

test.describe.serial('Add your staff on a computer', () => {
  let page: Page;

  test.beforeAll(async ({ browser }) => {
    ({ page } = await openSeededVenue(browser));
    await page.getByRole('tab', { name: 'Staff' }).click();
    await expect(page.getByRole('table', { name: 'Staff' })).toBeVisible();
  });

  test.afterAll(async () => {
    await page.close();
  });

  test('1. fill in the add form and click Add staff member', async () => {
    const form = page.locator('form').filter({ has: page.getByRole('button', { name: 'Add staff member' }) });
    await expectHelpScreenshot(page, {
      task: TASK,
      stepNumber: 1,
      targets: [
        form.getByLabel('Name'),
        form.getByLabel('Email'),
        form.getByRole('button', { name: 'Add staff member' }),
      ],
      padding: { x: 40, y: 60 },
    });
  });

  test("2. click a Staff Member's Roles", async () => {
    const roles = page.getByRole('button', { name: new RegExp(`edit ${STAFF_MEMBER}'s Roles$`) });
    await expectHelpScreenshot(page, { task: TASK, stepNumber: 2, targets: [roles], padding: { x: 300, y: 90 } });
  });

  test('the Staff tab with every step ringed that shows before a Staff Member is opened', async () => {
    const form = page.locator('form').filter({ has: page.getByRole('button', { name: 'Add staff member' }) });
    await expectHelpOverview(page, {
      task: TASK,
      steps: [
        { stepNumber: 1, target: form },
        { stepNumber: 2, target: page.getByRole('button', { name: new RegExp(`edit ${STAFF_MEMBER}'s Roles$`) }) },
        { stepNumber: 3, target: page.getByRole('button', { name: new RegExp(`edit ${STAFF_MEMBER}'s hours$`) }) },
      ],
    });
  });

  test('3. click their Hours', async () => {
    const hours = page.getByRole('button', { name: new RegExp(`edit ${STAFF_MEMBER}'s hours$`) });
    await expectHelpScreenshot(page, { task: TASK, stepNumber: 3, targets: [hours], padding: { x: 300, y: 90 } });
  });

  test('clicking their Hours opens them', async () => {
    await page.getByRole('button', { name: new RegExp(`edit ${STAFF_MEMBER}'s hours$`) }).click();
    const section = page.getByRole('region', { name: STAFF_MEMBER });
    await expect(section.getByRole('button', { name: /^Hours/, expanded: true })).toBeVisible();
  });

  test('4. open their Note', async () => {
    const note = page.getByRole('region', { name: STAFF_MEMBER }).getByRole('button', { name: /^Note/ });
    await expectHelpScreenshot(page, { task: TASK, stepNumber: 4, targets: [note], padding: { x: 300, y: 90 } });
  });

  test('5. open their Unavailable section', async () => {
    const unavailable = page.getByRole('region', { name: STAFF_MEMBER }).getByRole('button', { name: /^Unavailable/ });
    await expectHelpScreenshot(page, { task: TASK, stepNumber: 5, targets: [unavailable], padding: { x: 300, y: 90 } });
  });
});

test.describe.serial('Add your staff on a phone', () => {
  let page: Page;

  test.beforeAll(async ({ browser }) => {
    ({ page } = await openSeededVenue(browser, phoneOptions(browser)));
    await page.getByRole('tab', { name: 'Staff' }).click();
    await expect(page.getByRole('button', { name: new RegExp(`^${STAFF_MEMBER}`) })).toBeVisible();
  });

  test.afterAll(async () => {
    await page.close();
  });

  test('1. tap Add a staff member', async () => {
    await expectPhoneStep(page, {
      stepNumber: 1,
      target: page.getByRole('button', { name: 'Add a staff member' }),
      y: 159,
    });
  });

  test('the Staff tab with every step ringed that shows before a Staff Member is opened', async () => {
    await expectHelpOverview(page, {
      task: TASK,
      layout: 'phone',
      fullPage: false,
      steps: [
        { stepNumber: 1, target: page.getByRole('button', { name: 'Add a staff member' }) },
        { stepNumber: 2, target: page.getByRole('button', { name: new RegExp(`^${STAFF_MEMBER}`) }) },
      ],
    });
  });

  test('tapping a Staff Member opens their page', async () => {
    await page.getByRole('button', { name: new RegExp(`^${STAFF_MEMBER}`) }).click();
    await expect(
      page.getByRole('dialog', { name: STAFF_MEMBER }).getByRole('button', { name: /^Roles/ }),
    ).toBeVisible();
  });

  test('2. tap Roles', async () => {
    await expectPhoneStep(page, {
      stepNumber: 2,
      target: page.getByRole('dialog', { name: STAFF_MEMBER }).getByRole('button', { name: /^Roles/ }),
    });
  });

  test('3. tap Hours', async () => {
    await expectPhoneStep(page, {
      stepNumber: 3,
      target: page.getByRole('dialog', { name: STAFF_MEMBER }).getByRole('button', { name: /^Hours/ }),
    });
  });

  test('4. tap Note', async () => {
    await expectPhoneStep(page, {
      stepNumber: 4,
      target: page.getByRole('dialog', { name: STAFF_MEMBER }).getByRole('button', { name: /^Note/ }),
    });
  });

  test('5. tap Unavailable', async () => {
    await expectPhoneStep(page, {
      stepNumber: 5,
      target: page.getByRole('dialog', { name: STAFF_MEMBER }).getByRole('button', { name: /^Unavailable/ }),
    });
  });
});

type ExpectPhoneStepArguments = { stepNumber: number; target: Locator; y?: number };

async function expectPhoneStep(page: Page, { stepNumber, target, y = 138 }: ExpectPhoneStepArguments) {
  await expectHelpScreenshot(page, {
    task: TASK,
    layout: 'phone',
    stepNumber,
    targets: [target],
    padding: { x: 390, y },
  });
}
