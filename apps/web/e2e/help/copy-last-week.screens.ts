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

  function nextWeek() {
    return page.getByRole('link', { name: 'Next Week' });
  }

  function copyLastWeek() {
    return page.getByRole('button', { name: 'Copy Last Week' });
  }

  test('1. click Next Week', async () => {
    await expectHelpScreenshot(page, { task: TASK, stepNumber: 1, targets: [nextWeek()], padding: { x: 300, y: 90 } });
    await goToWeek(page, { link: 'Next Week', weekStart: addDays(weekWithShifts, 7) });
    await expect(copyLastWeek()).toBeVisible();
  });

  test('2. click Copy Last Week', async () => {
    await expectHelpScreenshot(page, {
      task: TASK,
      stepNumber: 2,
      targets: [copyLastWeek()],
      padding: { x: 300, y: 90 },
    });
  });

  test('the Rota with Next Week and Copy Last Week ringed', async () => {
    await expectHelpOverview(page, {
      task: TASK,
      steps: [
        { stepNumber: 1, target: nextWeek() },
        { stepNumber: 2, target: copyLastWeek() },
      ],
    });
  });

  test('3. check the Shifts it added', async () => {
    await copyLastWeek().click();
    await expect(copyLastWeek()).toHaveCount(0);
    const shift = page.getByRole('button', { name: /^Edit .+'s Shift on / }).first();
    await expect(shift).toBeVisible();
    await expectHelpScreenshot(page, { task: TASK, stepNumber: 3, targets: [shift], padding: { x: 420, y: 90 } });
  });
});

test.describe.serial('Copy last week on a phone', () => {
  let page: Page;

  test.beforeAll(async ({ browser }) => {
    let venueId: string;
    ({ page, venueId } = await openSeededVenue(browser, phoneOptions(browser)));
    await page.goto(`/venues/${venueId}/rota/${weekWithShifts}`);
    await expect(nextWeek()).toBeVisible();
  });

  test.afterAll(async () => {
    await page.close();
  });

  function nextWeek() {
    return page.getByRole('link', { name: 'Next Week' });
  }

  function copyLastWeek() {
    return page.getByRole('button', { name: 'Copy Last Week' });
  }

  test('1. tap the next Week arrow', async () => {
    await expectHelpScreenshot(page, {
      task: TASK,
      layout: 'phone',
      stepNumber: 1,
      targets: [nextWeek()],
      padding: { x: 390, y: 56 },
    });
    await goToWeek(page, { link: 'Next Week', weekStart: addDays(weekWithShifts, 7) });
    await expect(copyLastWeek()).toBeVisible();
  });

  test('2. tap Copy Last Week', async () => {
    await expectHelpScreenshot(page, {
      task: TASK,
      layout: 'phone',
      stepNumber: 2,
      targets: [copyLastWeek()],
      padding: { x: 390, y: 80 },
    });
  });

  test('the Rota with the next Week arrow and Copy Last Week ringed', async () => {
    await expectHelpOverview(page, {
      task: TASK,
      layout: 'phone',
      fullPage: false,
      steps: [
        { stepNumber: 1, target: nextWeek() },
        { stepNumber: 2, target: copyLastWeek() },
      ],
    });
  });

  test('3. check the Shifts it added', async () => {
    await copyLastWeek().click();
    await expect(copyLastWeek()).toHaveCount(0);
    const shift = page.getByRole('button', { name: /^Edit .+'s Shift on / }).first();
    await expect(shift).toBeVisible();
    await expectHelpScreenshot(page, {
      task: TASK,
      layout: 'phone',
      stepNumber: 3,
      targets: [shift],
      padding: { x: 390, y: 116 },
    });
  });
});
