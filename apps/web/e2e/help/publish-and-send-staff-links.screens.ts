import { expect, test, type Page } from '@playwright/test';
import { addDays } from '@rota-ready/shared';
import { expectHelpOverview, expectHelpScreenshot, openSeededVenue, thisWeek } from '../help-screen';
import { putVenueOnPlan } from '../seed';

const TASK = 'publish-and-send-staff-links';
const STAFF_MEMBER = 'Priya Shah';
const draftWeek = addDays(thisWeek, 14);

test.describe.serial('Publish and send Staff Links', () => {
  let page: Page;
  let venueId: string;

  test.beforeAll(async ({ browser }) => {
    ({ page, venueId } = await openSeededVenue(browser));
    await putVenueOnPlan(venueId, 'free');
    await page.goto(`/venues/${venueId}/rota/${draftWeek}`);
    await expect(page.getByRole('table', { name: 'Rota' })).toBeVisible();
  });

  test.afterAll(async () => {
    await page.close();
  });

  function publish() {
    return page.getByRole('button', { name: 'Publish' });
  }

  function dialog() {
    return page.getByRole('alertdialog');
  }

  function copyLink() {
    return dialog().getByRole('button', { name: `Copy ${STAFF_MEMBER}'s Staff Link` });
  }

  test('1. click Publish', async () => {
    await expectHelpScreenshot(page, { task: TASK, stepNumber: 1, targets: [publish()], padding: { x: 300, y: 90 } });
  });

  test('the Rota with Publish ringed', async () => {
    await expectHelpOverview(page, { task: TASK, steps: [{ stepNumber: 1, target: publish() }] });
  });

  test('2. click Publish to confirm', async () => {
    await publish().click();
    const confirm = dialog().getByRole('button', { name: 'Publish' });
    await expect(confirm).toBeVisible();
    await expectHelpScreenshot(page, { task: TASK, stepNumber: 2, targets: [confirm], padding: { x: 450, y: 150 } });
    await confirm.click();
    await expect(copyLink()).toBeVisible();
  });

  test('3. click Message the group', async () => {
    const messageGroup = dialog().getByRole('link', { name: 'Message the group' });
    await expectHelpScreenshot(page, {
      task: TASK,
      stepNumber: 3,
      targets: [messageGroup],
      padding: { x: 450, y: 150 },
    });
  });

  test('4. send a Staff Link with WhatsApp or Copy link', async () => {
    await expectHelpScreenshot(page, { task: TASK, stepNumber: 4, targets: [copyLink()], padding: { x: 450, y: 200 } });
    await dialog().getByRole('button', { name: 'Done' }).click();
    await expect(dialog()).toHaveCount(0);
  });

  test('5. click Staff Link on the Staff tab', async () => {
    await page.getByRole('tab', { name: 'Staff' }).click();
    const staffLink = page.getByRole('button', { name: `Staff Link for ${STAFF_MEMBER}` });
    await expect(staffLink).toBeVisible();
    await expectHelpScreenshot(page, { task: TASK, stepNumber: 5, targets: [staffLink], padding: { x: 300, y: 90 } });
  });
});
