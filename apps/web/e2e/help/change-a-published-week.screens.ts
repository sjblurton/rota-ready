import { pickTime } from '../journey-page';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { expectHelpOverview, expectHelpScreenshot, openSeededVenue, thisWeek } from '../help-screen';
import { putVenueOnPlan } from '../seed';

const TASK = 'change-a-published-week';
const STAFF_MEMBER = 'Dan Price';

async function inMiddleOfScreen(target: Locator) {
  await target.evaluate((element) => {
    element.scrollIntoView({ block: 'center', inline: 'center' });
  });
}

test.describe.serial('Change a published Week', () => {
  let page: Page;

  test.beforeAll(async ({ browser }) => {
    let venueId: string;
    ({ page, venueId } = await openSeededVenue(browser));
    await putVenueOnPlan(venueId, 'free');
    await page.goto(`/venues/${venueId}/rota/${thisWeek}`);
    await expect(page.getByRole('table', { name: 'Rota' })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Needs cover' })).toBeVisible();
  });

  test.afterAll(async () => {
    await page.close();
  });

  function rota() {
    return page.getByRole('table', { name: 'Rota' });
  }

  function shift() {
    return rota()
      .getByRole('button', { name: new RegExp(`^Edit ${STAFF_MEMBER}'s Shift on .*11:00–16:00`) })
      .first();
  }

  function dialog() {
    return page.getByRole('dialog');
  }

  function save() {
    return dialog().getByRole('button', { name: 'Save changes' });
  }

  function changed() {
    return rota()
      .getByRole('row', { name: new RegExp(STAFF_MEMBER) })
      .getByText('Changed', { exact: true });
  }

  function changedShift() {
    return rota()
      .getByRole('button', { name: new RegExp(`^Edit ${STAFF_MEMBER}'s Shift on .*12:00–16:00`) })
      .first();
  }

  function otherShift() {
    return rota()
      .getByRole('button', { name: new RegExp(`^Edit Tom Okafor's Shift on Sat `) })
      .first();
  }

  function sendUpdates() {
    return page.getByRole('button', { name: 'Send Updates' });
  }

  function confirmDialog() {
    return page.getByRole('alertdialog');
  }

  test('1. click a Shift', async () => {
    await inMiddleOfScreen(shift());
    await expectHelpScreenshot(page, { task: TASK, stepNumber: 1, targets: [shift()], padding: { x: 300, y: 90 } });
  });

  test('2. change the Shift and click Save changes', async () => {
    await shift().click();
    await pickTime(dialog(), 'Start', '12:00');
    await expectHelpScreenshot(page, { task: TASK, stepNumber: 2, targets: [save()], padding: { x: 330, y: 560 } });
    await save().click();
    await expect(dialog()).toBeHidden();
  });

  test('3. see the Shift marked Changed', async () => {
    await inMiddleOfScreen(changed());
    await expectHelpScreenshot(page, {
      task: TASK,
      stepNumber: 3,
      targets: [changedShift(), changed()],
      padding: { x: 200, y: 90 },
    });
  });

  test('the Rota with a Shift, a Changed badge and Send Updates ringed', async () => {
    await expectHelpOverview(page, {
      task: TASK,
      steps: [
        { stepNumber: 1, target: otherShift() },
        { stepNumber: 3, target: changed().locator('xpath=ancestor::td[1]') },
        { stepNumber: 4, target: sendUpdates() },
      ],
    });
  });

  test('4. click Send Updates', async () => {
    await sendUpdates().scrollIntoViewIfNeeded();
    await expectHelpScreenshot(page, {
      task: TASK,
      stepNumber: 4,
      targets: [sendUpdates()],
      padding: { x: 300, y: 90 },
    });
  });

  test('5. click Send Updates to confirm', async () => {
    await sendUpdates().click();
    const confirm = confirmDialog().getByRole('button', { name: 'Send Updates' });
    await expect(confirm).toBeVisible();
    await expectHelpScreenshot(page, { task: TASK, stepNumber: 5, targets: [confirm], padding: { x: 450, y: 150 } });
    await confirm.click();
  });

  test('6. click Message the group, or send a Staff Link', async () => {
    const copyLink = confirmDialog().getByRole('button', { name: `Copy ${STAFF_MEMBER}'s Staff Link` });
    await expect(copyLink).toBeVisible();
    const messageGroup = confirmDialog().getByRole('link', { name: 'Message the group' });
    await expectHelpScreenshot(page, {
      task: TASK,
      stepNumber: 6,
      targets: [messageGroup],
      padding: { x: 450, y: 200 },
    });
  });
});
