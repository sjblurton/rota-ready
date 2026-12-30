import { expect, test, type Locator, type Page } from '@playwright/test';
import { addDays } from '@rota-ready/shared';
import { expectHelpOverview, expectHelpScreenshot, openSeededVenue, thisWeek } from '../help-screen';

const TASK = 'draft-a-week-with-ai';
const emptyDraftWeek = addDays(thisWeek, 21);

async function inMiddleOfScreen(target: Locator) {
  await target.evaluate((element) => {
    element.scrollIntoView({ block: 'center', inline: 'center' });
  });
}

test.describe.serial('Draft a week with AI', () => {
  let page: Page;

  test.beforeAll(async ({ browser }) => {
    let venueId: string;
    ({ page, venueId } = await openSeededVenue(browser));
    await page.goto(`/venues/${venueId}/rota/${emptyDraftWeek}`);
    await expect(page.getByRole('button', { name: 'Draft with AI' })).toBeVisible();
  });

  test.afterAll(async () => {
    await page.close();
  });

  function draftBadge() {
    return page.locator('[data-slot="badge"]:not([role="tablist"] *)').filter({ hasText: /^Draft$/ });
  }

  function draftWithAi() {
    return page.getByRole('button', { name: 'Draft with AI' });
  }

  function panel() {
    return page.getByRole('region', { name: 'Draft with AI' });
  }

  function draft() {
    return panel().getByRole('button', { name: 'Draft', exact: true });
  }

  function suggestedShiftBadge() {
    return page.getByRole('table', { name: 'Rota' }).getByText('Drafted by AI', { exact: true }).first();
  }

  function suggestedShift() {
    return page
      .getByRole('table', { name: 'Rota' })
      .getByRole('button', { name: /^Edit .+'s Shift on / })
      .nth(1);
  }

  function dialog() {
    return page.getByRole('dialog');
  }

  function publish() {
    return page.getByRole('button', { name: 'Publish' });
  }

  test('1. open a Draft Week', async () => {
    await expectHelpScreenshot(page, {
      task: TASK,
      stepNumber: 1,
      targets: [draftBadge()],
      padding: { x: 420, y: 190 },
    });
  });

  test('2. click Draft with AI', async () => {
    await expectHelpScreenshot(page, {
      task: TASK,
      stepNumber: 2,
      targets: [draftWithAi()],
      padding: { x: 300, y: 90 },
    });
    await draftWithAi().click();
    await expect(draft()).toBeEnabled();
  });

  test('3. click Draft', async () => {
    await expectHelpScreenshot(page, { task: TASK, stepNumber: 3, targets: [draft()], padding: { x: 560, y: 200 } });
    await draft().click();
    await expect(panel().locator('p', { hasText: /^Finished: \d+ Shifts? added/ })).toBeVisible({ timeout: 60_000 });
  });

  test('4. check the Shifts marked Drafted by AI', async () => {
    await inMiddleOfScreen(suggestedShiftBadge());
    await expectHelpScreenshot(page, {
      task: TASK,
      stepNumber: 4,
      targets: [suggestedShiftBadge()],
      padding: { x: 300, y: 90 },
    });
  });

  test('the Rota with each step ringed', async () => {
    await page.evaluate(() => {
      window.scrollTo(0, 0);
    });
    await expectHelpOverview(page, {
      task: TASK,
      steps: [
        { stepNumber: 1, target: draftBadge() },
        { stepNumber: 2, target: draftWithAi() },
        { stepNumber: 3, target: draft() },
        { stepNumber: 4, target: suggestedShiftBadge() },
        { stepNumber: 5, target: suggestedShift() },
        { stepNumber: 6, target: publish() },
      ],
    });
  });

  test('5. click a Shift to change or delete it', async () => {
    await inMiddleOfScreen(suggestedShift());
    await expectHelpScreenshot(page, {
      task: TASK,
      stepNumber: 5,
      targets: [suggestedShift()],
      padding: { x: 300, y: 90 },
    });
    await suggestedShift().click();
    await expect(dialog()).toBeVisible();
    await dialog().getByRole('button', { name: 'Cancel' }).click();
  });

  test('6. click Publish', async () => {
    await expectHelpScreenshot(page, { task: TASK, stepNumber: 6, targets: [publish()], padding: { x: 300, y: 90 } });
  });
});
