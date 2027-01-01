import { expect, test, type Locator, type Page } from '@playwright/test';
import { addDays } from '@rota-ready/shared';
import { expectHelpOverview, expectHelpScreenshot, openSeededVenue, thisWeek } from '../help-screen';
import { phoneOptions } from '../journey-page';
import { resizeWindow } from '../resize-window';

const TASK = 'draft-a-week-with-ai';
const emptyDraftWeek = addDays(thisWeek, 21);

async function inMiddleOfScreen(target: Locator) {
  await target.evaluate((element) => {
    element.scrollIntoView({ block: 'center', inline: 'center' });
  });
}

test.describe.serial('Draft a week with AI on a computer', () => {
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
  });

  test('drafting finishes', async () => {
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
  });

  test('6. click Publish', async () => {
    await expectHelpScreenshot(page, { task: TASK, stepNumber: 6, targets: [publish()], padding: { x: 300, y: 90 } });
  });
});

test.describe.serial('Draft a week with AI on a phone', () => {
  let page: Page;

  test.beforeAll(async ({ browser }) => {
    let venueId: string;
    ({ page, venueId } = await openSeededVenue(browser, phoneOptions(browser)));
    await page.goto(`/venues/${venueId}/rota/${emptyDraftWeek}`);
    await expect(page.getByRole('button', { name: 'Draft with AI' })).toBeVisible();
  });

  test.afterAll(async () => {
    await page.close();
  });

  test('the Rota with Draft, Draft with AI and Publish ringed', async () => {
    await expectHelpOverview(page, {
      task: TASK,
      layout: 'phone',
      fullPage: false,
      steps: [
        { stepNumber: 1, target: page.getByText('Draft', { exact: true }) },
        { stepNumber: 2, target: page.getByRole('button', { name: 'Draft with AI' }) },
        { stepNumber: 6, target: page.getByRole('button', { name: 'Publish' }) },
      ],
    });
  });

  test('1. open a Draft Week', async () => {
    await resizeWindow(page, { width: 390, height: 530 });
    await expectHelpScreenshot(page, {
      task: TASK,
      layout: 'phone',
      stepNumber: 1,
      targets: [page.getByText('Draft', { exact: true })],
      padding: { x: 390, y: 530 },
    });
  });

  test('2. tap Draft with AI', async () => {
    await resizeWindow(page, { width: 390, height: 640 });
    await expectHelpScreenshot(page, {
      task: TASK,
      layout: 'phone',
      stepNumber: 2,
      targets: [page.getByRole('button', { name: 'Draft with AI' })],
      padding: { x: 390, y: 640 },
    });
    await page.getByRole('button', { name: 'Draft with AI' }).click();
  });

  test('3. tap Draft', async () => {
    await resizeWindow(page, { width: 390, height: 700 });
    await expect(page.getByRole('dialog').getByText(/drafts left this month/)).toBeVisible();
    const draft = page.getByRole('dialog').getByRole('button', { name: 'Draft', exact: true });
    await expectHelpScreenshot(page, {
      task: TASK,
      layout: 'phone',
      stepNumber: 3,
      targets: [draft],
      padding: { x: 390, y: 700 },
    });
    await draft.click();
  });

  test('drafting finishes', async () => {
    await expect(page.getByRole('dialog').locator('p', { hasText: /^Finished: \d+ Shifts? added/ })).toBeVisible({
      timeout: 60_000,
    });
  });

  test('Back closes Draft with AI', async () => {
    await page.getByRole('dialog').getByRole('button', { name: 'Back' }).click();
    await expect(page.getByRole('dialog')).toBeHidden();
  });

  test('4. check the Shifts with a dashed outline', async () => {
    await resizeWindow(page, { width: 390, height: 844 });
    await expectHelpScreenshot(page, {
      task: TASK,
      layout: 'phone',
      stepNumber: 4,
      targets: [
        page.getByRole('button', { name: /Drafted by AI$/ }).first(),
        page.getByRole('button', { name: /Drafted by AI$/ }).last(),
      ],
      padding: { x: 390, y: 70 },
    });
  });

  test('5. tap a Shift to change or delete it', async () => {
    await expectHelpScreenshot(page, {
      task: TASK,
      layout: 'phone',
      stepNumber: 5,
      targets: [page.getByRole('button', { name: /Drafted by AI$/ }).last()],
      padding: { x: 390, y: 70 },
    });
  });

  test('6. tap Publish', async () => {
    await resizeWindow(page, { width: 390, height: 470 });
    await expectHelpScreenshot(page, {
      task: TASK,
      layout: 'phone',
      stepNumber: 6,
      targets: [page.getByRole('button', { name: 'Publish' })],
      padding: { x: 390, y: 470 },
    });
  });
});
