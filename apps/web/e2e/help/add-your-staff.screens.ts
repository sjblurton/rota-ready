import { expect, test, type Page } from '@playwright/test';
import { expectHelpOverview, expectHelpScreenshot, openSeededVenue } from '../help-screen';

const TASK = 'add-your-staff';
const STAFF_MEMBER = 'Dan Price';

test.describe.serial('Add your staff', () => {
  let page: Page;

  test.beforeAll(async ({ browser }) => {
    ({ page } = await openSeededVenue(browser));
    await page.getByRole('tab', { name: 'Staff' }).click();
    await expect(page.getByRole('table', { name: 'Staff' })).toBeVisible();
  });

  test.afterAll(async () => {
    await page.close();
  });

  function section() {
    return page.getByRole('region', { name: STAFF_MEMBER });
  }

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
    await hours.click();
    await expect(section()).toBeVisible();
  });

  test('4. open their Note', async () => {
    const note = section().getByRole('button', { name: /^Note/ });
    await expectHelpScreenshot(page, { task: TASK, stepNumber: 4, targets: [note], padding: { x: 300, y: 90 } });
  });

  test('5. open their Unavailable section', async () => {
    const unavailable = section().getByRole('button', { name: /^Unavailable/ });
    await expectHelpScreenshot(page, { task: TASK, stepNumber: 5, targets: [unavailable], padding: { x: 300, y: 90 } });
  });
});
