import { phoneOptions, pickTime } from '../journey-page';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { expectHelpOverview, expectHelpScreenshot, openSeededVenue, thisWeek } from '../help-screen';
import { resizeWindow } from '../resize-window';
import { putVenueOnPlan } from '../seed';

const TASK = 'change-a-published-week';
const STAFF_MEMBER = 'Dan Price';

async function inMiddleOfScreen(target: Locator) {
  await target.evaluate((element) => {
    element.scrollIntoView({ block: 'center', inline: 'center' });
  });
}

test.describe.serial('Change a published Week on a computer', () => {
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

  function sendUpdates() {
    return page.getByRole('button', { name: 'Send Updates' });
  }

  function confirmDialog() {
    return page.getByRole('alertdialog');
  }

  test('the Rota with a Shift and Send Updates ringed', async () => {
    await expectHelpOverview(page, {
      task: TASK,
      steps: [
        { stepNumber: 1, target: shift() },
        { stepNumber: 4, target: sendUpdates() },
      ],
    });
  });

  test('1. click a Shift', async () => {
    await inMiddleOfScreen(shift());
    await expectHelpScreenshot(page, { task: TASK, stepNumber: 1, targets: [shift()], padding: { x: 300, y: 90 } });
    await shift().click();
  });

  test('2. change the Shift and click Save changes', async () => {
    await resizeWindow(page, { width: 1280, height: 1200 });
    await pickTime(dialog(), 'Start', '12:00');
    await expectHelpScreenshot(page, {
      task: TASK,
      stepNumber: 2,
      targets: [save()],
      alsoShow: [dialog()],
      padding: { x: 16, y: 16 },
    });
    await save().click();
    await resizeWindow(page, { width: 1280, height: 720 });
  });

  test('saving closes Edit Shift', async () => {
    await expect(dialog()).toBeHidden();
  });

  test('the reloaded Rota has them back under their Maximum Hours', async () => {
    const row = rota().getByRole('row', { name: new RegExp(STAFF_MEMBER) });
    await expect(row.getByText(/Over Maximum Hours/)).toHaveCount(0);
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

  test('4. click Send Updates', async () => {
    await sendUpdates().scrollIntoViewIfNeeded();
    await expectHelpScreenshot(page, {
      task: TASK,
      stepNumber: 4,
      targets: [sendUpdates()],
      padding: { x: 300, y: 90 },
    });
    await sendUpdates().click();
  });

  test('5. click Send Updates to confirm', async () => {
    const confirm = confirmDialog().getByRole('button', { name: 'Send Updates' });
    await expect(confirm).toBeVisible();
    await expectHelpScreenshot(page, {
      task: TASK,
      stepNumber: 5,
      targets: [confirm],
      alsoShow: [confirmDialog()],
      padding: { x: 16, y: 16 },
    });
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
      alsoShow: [confirmDialog().getByRole('heading').first(), copyLink],
      padding: { x: 24, y: 24 },
    });
  });
});

test.describe.serial('Change a published Week on a phone', () => {
  let page: Page;

  test.beforeAll(async ({ browser }) => {
    let venueId: string;
    ({ page, venueId } = await openSeededVenue(browser, phoneOptions(browser)));
    await putVenueOnPlan(venueId, 'free');
    await page.goto(`/venues/${venueId}/rota/${thisWeek}`);
    await expect(page.getByRole('table', { name: 'Rota' })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Needs cover' })).toBeVisible();
  });

  test.afterAll(async () => {
    await page.close();
  });

  test('the Rota with a Shift and Send Updates ringed', async () => {
    await expectHelpOverview(page, {
      task: TASK,
      layout: 'phone',
      fullPage: false,
      steps: [
        { stepNumber: 1, target: danShift(page, '11:00–16:00') },
        { stepNumber: 4, target: page.getByRole('button', { name: 'Send Updates' }) },
      ],
    });
  });

  test('1. tap a Shift', async () => {
    await expectHelpScreenshot(page, {
      task: TASK,
      layout: 'phone',
      stepNumber: 1,
      targets: [danShift(page, '11:00–16:00')],
      padding: { x: 390, y: 70 },
    });
    await danShift(page, '11:00–16:00').click();
  });

  test('2. change the Shift and tap Save changes', async () => {
    await pickTime(page.getByRole('dialog'), 'Start', '12:00');
    const save = page.getByRole('dialog').getByRole('button', { name: 'Save changes' });
    await expectHelpScreenshot(page, {
      task: TASK,
      layout: 'phone',
      stepNumber: 2,
      targets: [save],
      padding: { x: 390, y: 844 },
    });
    await save.click();
  });

  test('saving closes Edit Shift', async () => {
    await expect(page.getByRole('dialog')).toBeHidden();
  });

  test('3. see the Shift marked Changed', async () => {
    await expectHelpScreenshot(page, {
      task: TASK,
      layout: 'phone',
      stepNumber: 3,
      targets: [danShift(page, '12:00–16:00')],
      padding: { x: 390, y: 70 },
    });
  });

  test('4. tap Send Updates', async () => {
    await resizeWindow(page, { width: 390, height: 470 });
    await expectHelpScreenshot(page, {
      task: TASK,
      layout: 'phone',
      stepNumber: 4,
      targets: [page.getByRole('button', { name: 'Send Updates' })],
      padding: { x: 390, y: 470 },
    });
    await page.getByRole('button', { name: 'Send Updates' }).click();
  });

  test('5. tap Send Updates to confirm', async () => {
    await resizeWindow(page, { width: 390, height: 560 });
    const confirm = page.getByRole('alertdialog').getByRole('button', { name: 'Send Updates' });
    await expect(confirm).toBeVisible();
    await expectHelpScreenshot(page, {
      task: TASK,
      layout: 'phone',
      stepNumber: 5,
      targets: [confirm],
      padding: { x: 390, y: 560 },
    });
    await confirm.click();
  });

  test('6. tap Message the group, or send a Staff Link', async () => {
    await resizeWindow(page, { width: 390, height: 700 });
    await expect(
      page.getByRole('alertdialog').getByRole('button', { name: `Copy ${STAFF_MEMBER}'s Staff Link` }),
    ).toBeVisible();
    await expectHelpScreenshot(page, {
      task: TASK,
      layout: 'phone',
      stepNumber: 6,
      targets: [page.getByRole('alertdialog').getByRole('link', { name: 'Message the group' })],
      padding: { x: 390, y: 700 },
    });
  });
});

function danShift(page: Page, times: string) {
  return page.getByRole('button', { name: new RegExp(`^Edit ${STAFF_MEMBER}'s Shift on .*${times}`) }).first();
}
