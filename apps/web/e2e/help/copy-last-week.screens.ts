import { expect, test, type Page } from '@playwright/test';
import { addDays } from '@rota-ready/shared';
import { expectHelpOverview, expectHelpScreenshot, openSeededVenue, thisWeek } from '../help-screen';
import { phoneOptions } from '../journey-page';
import { goToWeek } from '../seed';

const TASK = 'copy-last-week';
const weekWithShifts = addDays(thisWeek, 14);

test.describe.serial('Copy last week on a computer', () => {
  let page: Page;

  test.beforeAll(async ({ browser }) => {
    let venueId: string;
    ({ page, venueId } = await openSeededVenue(browser));
    await page.goto(`/venues/${venueId}/rota/${weekWithShifts}`);
    await expect(page.getByRole('table', { name: 'Rota' })).toBeVisible();
  });

  test.afterAll(async () => {
    await page.close();
  });

  test('1. click Next Week', async () => {
    await expectHelpScreenshot(page, {
      task: TASK,
      stepNumber: 1,
      targets: [page.getByRole('link', { name: 'Next Week' })],
      padding: { x: 300, y: 90 },
    });
  });

  test('Next Week shows Copy Last Week', async () => {
    await goToWeek(page, { link: 'Next Week', weekStart: addDays(weekWithShifts, 7) });
    await expect(page.getByRole('button', { name: 'Copy Last Week' })).toBeVisible();
  });

  test('2. click Copy Last Week', async () => {
    await expectHelpScreenshot(page, {
      task: TASK,
      stepNumber: 2,
      targets: [page.getByRole('button', { name: 'Copy Last Week' })],
      padding: { x: 300, y: 90 },
    });
  });

  test('the Rota with Next Week and Copy Last Week ringed', async () => {
    await expectHelpOverview(page, {
      task: TASK,
      steps: [
        { stepNumber: 1, target: page.getByRole('link', { name: 'Next Week' }) },
        { stepNumber: 2, target: page.getByRole('button', { name: 'Copy Last Week' }) },
      ],
    });
  });

  test('Copy Last Week adds Shifts', async () => {
    await page.getByRole('button', { name: 'Copy Last Week' }).click();
    await expect(page.getByRole('button', { name: /^Edit .+'s Shift on / }).first()).toBeVisible();
  });

  test('3. check the Shifts it added', async () => {
    const shift = page.getByRole('button', { name: /^Edit .+'s Shift on Tue/ }).first();
    await expectHelpScreenshot(page, { task: TASK, stepNumber: 3, targets: [shift], padding: { x: 480, y: 190 } });
  });
});

test.describe.serial('Copy last week on a phone', () => {
  let page: Page;

  test.beforeAll(async ({ browser }) => {
    let venueId: string;
    ({ page, venueId } = await openSeededVenue(browser, phoneOptions(browser)));
    await page.goto(`/venues/${venueId}/rota/${weekWithShifts}`);
    await expect(page.getByRole('link', { name: 'Next Week' })).toBeVisible();
  });

  test.afterAll(async () => {
    await page.close();
  });

  test('1. tap the next Week arrow', async () => {
    await expectHelpScreenshot(page, {
      task: TASK,
      layout: 'phone',
      stepNumber: 1,
      targets: [page.getByRole('link', { name: 'Next Week' })],
      padding: { x: 390, y: 56 },
    });
  });

  test('the next Week arrow shows Copy Last Week', async () => {
    await goToWeek(page, { link: 'Next Week', weekStart: addDays(weekWithShifts, 7) });
    await expect(page.getByRole('button', { name: 'Copy Last Week' })).toBeVisible();
  });

  test('2. tap Copy Last Week', async () => {
    await expectHelpScreenshot(page, {
      task: TASK,
      layout: 'phone',
      stepNumber: 2,
      targets: [page.getByRole('button', { name: 'Copy Last Week' })],
      padding: { x: 390, y: 80 },
    });
  });

  test('the Rota with the next Week arrow and Copy Last Week ringed', async () => {
    await expectHelpOverview(page, {
      task: TASK,
      layout: 'phone',
      fullPage: false,
      steps: [
        { stepNumber: 1, target: page.getByRole('link', { name: 'Next Week' }) },
        { stepNumber: 2, target: page.getByRole('button', { name: 'Copy Last Week' }) },
      ],
    });
  });

  test('Copy Last Week adds Shifts', async () => {
    await page.getByRole('button', { name: 'Copy Last Week' }).click();
    await expect(page.getByRole('button', { name: /^Edit .+'s Shift on / }).first()).toBeVisible();
  });

  test('3. check the Shifts it added', async () => {
    const shift = page.getByRole('button', { name: /^Edit .+'s Shift on / }).first();
    await expectHelpScreenshot(page, {
      task: TASK,
      layout: 'phone',
      stepNumber: 3,
      targets: [shift],
      padding: { x: 390, y: 116 },
    });
  });
});
