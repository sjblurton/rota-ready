import { expect, test, type Locator, type Page } from '@playwright/test';
import { expectHelpOverview, expectHelpScreenshot, openSeededVenue, thisWeek } from '../help-screen';

const TASK = 'see-whos-confirmed';

async function inMiddleOfScreen(target: Locator) {
  await target.evaluate((element) => {
    element.scrollIntoView({ block: 'center', inline: 'center' });
  });
}

test.describe.serial("See who's seen their Shifts", () => {
  let page: Page;

  test.beforeAll(async ({ browser }) => {
    let venueId: string;
    ({ page, venueId } = await openSeededVenue(browser));
    await page.goto(`/venues/${venueId}/rota/${thisWeek}`);
    await expect(page.getByRole('table', { name: 'Rota' })).toBeVisible();
  });

  test.afterAll(async () => {
    await page.close();
  });

  function rota() {
    return page.getByRole('table', { name: 'Rota' });
  }

  function published() {
    return page.getByText('Published', { exact: true }).last();
  }

  function confirmed() {
    return rota()
      .getByRole('row', { name: /Ellie Ward/ })
      .getByText('Seen', { exact: true });
  }

  function needsCover() {
    return rota().getByRole('button', { name: 'Needs cover: see the reason' }).first();
  }

  function noReply() {
    return rota().getByText('No reply', { exact: true }).first();
  }

  test('1. open a Published Week', async () => {
    await expectHelpScreenshot(page, { task: TASK, stepNumber: 1, targets: [published()], padding: { x: 300, y: 90 } });
  });

  test('2. read the answer under each Shift', async () => {
    await inMiddleOfScreen(confirmed());
    await expectHelpScreenshot(page, { task: TASK, stepNumber: 2, targets: [confirmed()], padding: { x: 200, y: 90 } });
  });

  test('3. click Needs cover to read the reason', async () => {
    await inMiddleOfScreen(needsCover());
    await expectHelpScreenshot(page, {
      task: TASK,
      stepNumber: 3,
      targets: [needsCover()],
      padding: { x: 200, y: 90 },
    });
  });

  test('4. find No reply on a Shift that has started', async () => {
    await inMiddleOfScreen(noReply());
    await expectHelpScreenshot(page, { task: TASK, stepNumber: 4, targets: [noReply()], padding: { x: 200, y: 90 } });
  });

  test('the Rota with the Published badge and each answer ringed', async () => {
    await expectHelpOverview(page, {
      task: TASK,
      steps: [
        { stepNumber: 1, target: published() },
        { stepNumber: 2, target: confirmed() },
        { stepNumber: 3, target: needsCover() },
        { stepNumber: 4, target: noReply() },
      ],
    });
  });
});
