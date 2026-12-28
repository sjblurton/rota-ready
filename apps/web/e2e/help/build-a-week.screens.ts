import { pickTime } from '../journey-page';
import { expect, test, type Page } from '@playwright/test';
import { addDays, formatLocalDate } from '@rota-ready/shared';
import { expectHelpOverview, expectHelpScreenshot, openSeededVenue, thisWeek } from '../help-screen';

const TASK = 'build-a-week';
const STAFF_MEMBER = 'Dan Price';
const draftWeek = addDays(thisWeek, 14);
const day = addDays(draftWeek, 1);

test.describe.serial('Build a week', () => {
  let page: Page;
  let venueId: string;

  test.beforeAll(async ({ browser }) => {
    ({ page, venueId } = await openSeededVenue(browser));
    await page.goto(`/venues/${venueId}/rota/${draftWeek}`);
    await expect(page.getByRole('table', { name: 'Rota' })).toBeVisible();
  });

  test.afterAll(async () => {
    await page.close();
  });

  function dayHead() {
    return page
      .getByRole('columnheader')
      .filter({ hasText: formatLocalDate(day) })
      .getByRole('button');
  }

  function dialog() {
    return page.getByRole('dialog', { name: 'Add a Shift' });
  }

  test('1. click the + on the day', async () => {
    const plus = page.getByRole('button', { name: `Add Shift for ${STAFF_MEMBER}, ${formatLocalDate(day)}` });
    await expectHelpScreenshot(page, { task: TASK, stepNumber: 1, targets: [plus], padding: { x: 420, y: 90 } });
    await plus.click();
    await expect(dialog()).toBeVisible();
  });

  test('2. pick the Role', async () => {
    await expectHelpScreenshot(page, {
      task: TASK,
      stepNumber: 2,
      targets: [dialog().getByLabel('Role', { exact: true })],
      padding: { x: 40, y: 110 },
    });
  });

  test('3. tap a recent time, or pick the Start and End times', async () => {
    await pickTime(dialog(), 'Start', '17:00');
    await pickTime(dialog(), 'End', '22:00');
    await expectHelpScreenshot(page, {
      task: TASK,
      stepNumber: 3,
      targets: [
        dialog().getByRole('group', { name: /recent times$/ }),
        dialog().getByRole('group', { name: 'Start' }),
        dialog().getByRole('group', { name: 'End' }),
      ],
      padding: { x: 40, y: 110 },
    });
  });

  test('4. click Add Shift', async () => {
    const save = dialog().getByRole('button', { name: 'Add Shift' });
    await expectHelpScreenshot(page, { task: TASK, stepNumber: 4, targets: [save], padding: { x: 370, y: 90 } });
    await save.click();
    await expect(dialog()).toHaveCount(0);
  });

  test('5. the Shift shows on the Rota', async () => {
    const shift = page.getByRole('button', {
      name: `Edit ${STAFF_MEMBER}'s Shift on ${formatLocalDate(day)}, 17:00–22:00`,
    });
    await expect(shift).toBeVisible();
    await expectHelpScreenshot(page, { task: TASK, stepNumber: 5, targets: [shift], padding: { x: 420, y: 90 } });
  });

  test('6. tap a day heading', async () => {
    await expectHelpScreenshot(page, { task: TASK, stepNumber: 6, targets: [dayHead()], padding: { x: 200, y: 90 } });
  });

  test('the Rota with the + and the new Shift ringed', async () => {
    await expectHelpOverview(page, {
      task: TASK,
      steps: [
        {
          stepNumber: 1,
          target: page.getByRole('button', { name: `Add Shift for ${STAFF_MEMBER}, ${formatLocalDate(day)}` }),
        },
        { stepNumber: 6, target: dayHead() },
        {
          stepNumber: 5,
          target: page.getByRole('button', {
            name: `Edit ${STAFF_MEMBER}'s Shift on ${formatLocalDate(day)}, 17:00–22:00`,
          }),
        },
      ],
    });
  });
});
