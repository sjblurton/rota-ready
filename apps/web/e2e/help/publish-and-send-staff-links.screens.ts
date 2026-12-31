import { expect, test, type Locator, type Page } from '@playwright/test';
import { addDays } from '@rota-ready/shared';
import { expectHelpOverview, expectHelpScreenshot, openSeededVenue, thisWeek } from '../help-screen';
import { phoneOptions } from '../journey-page';
import { resizeWindow } from '../resize-window';
import { putVenueOnPlan } from '../seed';

const TASK = 'publish-and-send-staff-links';
const STAFF_MEMBER = 'Priya Shah';
const FIRST_TO_SEND = 'Dan Price';
const WITH_A_MOBILE = 'Kit Morgan';
const SPACE_ABOVE_LIST_HEADING = 68;
const LIST_HEADING_TOP = 154;
const draftWeek = addDays(thisWeek, 14);

test.describe.serial('Publish and send Staff Links on a computer', () => {
  let page: Page;

  test.beforeAll(async ({ browser }) => {
    let venueId: string;
    ({ page, venueId } = await openSeededVenue(browser));
    await openDraftWeek(page, venueId);
  });

  test.afterAll(async () => {
    await page.close();
  });

  test('1. click Publish', async () => {
    await expectHelpScreenshot(page, {
      task: TASK,
      stepNumber: 1,
      targets: [page.getByRole('button', { name: 'Publish' })],
      alsoShow: [page.getByRole('heading', { name: /^Week of/ })],
      padding: { x: 150, y: 16 },
    });
  });

  test('the Rota with Publish ringed', async () => {
    await expectHelpOverview(page, {
      task: TASK,
      steps: [{ stepNumber: 1, target: page.getByRole('button', { name: 'Publish' }) }],
    });
  });

  test('clicking Publish asks first', async () => {
    await resizeWindow(page, { width: 1280, height: 1200 });
    await page.getByRole('button', { name: 'Publish' }).click();
    await expect(page.getByRole('alertdialog').getByRole('button', { name: 'Cancel' })).toBeVisible();
  });

  test('2. click Publish to confirm', async () => {
    await expectHelpScreenshot(page, {
      task: TASK,
      stepNumber: 2,
      targets: [page.getByRole('alertdialog').getByRole('button', { name: 'Publish' })],
      alsoShow: [page.getByRole('alertdialog').getByRole('heading').first()],
      padding: { x: 16, y: 16 },
    });
  });

  test('confirming publishes the Week', async () => {
    await page.getByRole('alertdialog').getByRole('button', { name: 'Publish' }).click();
    await expect(
      page.getByRole('alertdialog').getByRole('button', { name: `Copy ${FIRST_TO_SEND}'s Staff Link` }),
    ).toBeVisible();
  });

  test('3. click Message the group', async () => {
    await expectHelpScreenshot(page, {
      task: TASK,
      stepNumber: 3,
      targets: [page.getByRole('alertdialog').getByRole('link', { name: 'Message the group' })],
      alsoShow: [page.getByRole('alertdialog').getByRole('heading').first()],
      padding: { x: 16, y: 40 },
    });
  });

  test('4. send a Staff Link with WhatsApp or Copy link', async () => {
    await expectHelpScreenshot(page, {
      task: TASK,
      stepNumber: 4,
      targets: [page.getByRole('alertdialog').getByRole('button', { name: `Copy ${FIRST_TO_SEND}'s Staff Link` })],
      alsoShow: [
        page.getByRole('alertdialog').getByRole('heading').first(),
        page.getByRole('alertdialog').getByRole('link', { name: `WhatsApp ${WITH_A_MOBILE} their Staff Link` }),
      ],
      padding: { x: 24, y: 16 },
    });
  });

  test('Done closes the list', async () => {
    await page.getByRole('alertdialog').getByRole('button', { name: 'Done' }).click();
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
    await resizeWindow(page, { width: 1280, height: 720 });
  });

  test('clicking a name on the Rota opens that Staff Member', async () => {
    await page
      .getByRole('table', { name: 'Rota' })
      .getByRole('button', { name: new RegExp(`^${STAFF_MEMBER}`) })
      .click();
    await expect(page.getByRole('dialog', { name: STAFF_MEMBER })).toBeVisible();
  });

  test('5. click Staff Link', async () => {
    const panel = page.getByRole('dialog', { name: STAFF_MEMBER });
    await expectHelpScreenshot(page, {
      task: TASK,
      stepNumber: 5,
      targets: [panel.getByRole('button', { name: 'Staff Link' })],
      alsoShow: [panel.getByRole('heading', { name: STAFF_MEMBER }), panel.getByRole('button', { name: 'Close' })],
      padding: { x: 24, y: 24 },
    });
  });
});

test.describe.serial('Publish and send Staff Links on a phone', () => {
  let page: Page;

  test.beforeAll(async ({ browser }) => {
    let venueId: string;
    ({ page, venueId } = await openSeededVenue(browser, phoneOptions(browser)));
    await openDraftWeek(page, venueId);
  });

  test.afterAll(async () => {
    await page.close();
  });

  test('the Rota with Publish ringed', async () => {
    await expectHelpOverview(page, {
      task: TASK,
      layout: 'phone',
      fullPage: false,
      steps: [{ stepNumber: 1, target: page.getByRole('button', { name: 'Publish' }) }],
    });
  });

  test('1. tap Publish', async () => {
    await expectPhoneStep(page, {
      stepNumber: 1,
      target: page.getByRole('button', { name: 'Publish' }),
      screenHeight: 470,
    });
  });

  test('tapping Publish asks first', async () => {
    await page.getByRole('button', { name: 'Publish' }).click();
    await expect(page.getByRole('alertdialog', { name: 'Publish this Rota?' })).toBeVisible();
  });

  test('2. tap Publish to confirm', async () => {
    await expectPhoneStep(page, {
      stepNumber: 2,
      target: page.getByRole('alertdialog').getByRole('button', { name: 'Publish' }),
      screenHeight: 560,
    });
  });

  test('confirming publishes the Week', async () => {
    await page.getByRole('alertdialog').getByRole('button', { name: 'Publish' }).click();
    await expect(
      page.getByRole('alertdialog').getByRole('button', { name: `Copy ${FIRST_TO_SEND}'s Staff Link` }),
    ).toBeVisible();
  });

  test('3. tap Message the group', async () => {
    await expectPhoneStep(page, {
      stepNumber: 3,
      target: page.getByRole('alertdialog').getByRole('link', { name: 'Message the group' }),
      screenHeight: 470,
    });
  });

  test('4. send a Staff Link with WhatsApp or Copy link', async () => {
    await resizeWindow(page, { width: 390, height: 640 });
    const heading = page.getByRole('alertdialog').getByRole('heading', { name: 'Send these yourself' });
    await heading.evaluate((element, space) => {
      element.style.scrollMarginTop = `${space}px`;
      element.scrollIntoView({ block: 'start' });
    }, SPACE_ABOVE_LIST_HEADING);
    await expect.poll(async () => Math.round((await heading.boundingBox())?.y ?? 0)).toBe(LIST_HEADING_TOP);
    await expectPhoneStep(page, {
      stepNumber: 4,
      target: page.getByRole('alertdialog').getByRole('button', { name: `Copy ${FIRST_TO_SEND}'s Staff Link` }),
      screenHeight: 640,
    });
  });

  test('Done closes the list', async () => {
    await page.getByRole('alertdialog').getByRole('button', { name: 'Done' }).click();
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
  });

  test('tapping a name on the Rota opens that Staff Member', async () => {
    await page
      .getByRole('table', { name: 'Rota' })
      .getByRole('button', { name: new RegExp(`^${STAFF_MEMBER}`) })
      .click();
    await expect(page.getByRole('dialog', { name: STAFF_MEMBER })).toBeVisible();
  });

  test('5. tap Staff Link', async () => {
    await expectPhoneStep(page, {
      stepNumber: 5,
      target: page.getByRole('dialog', { name: STAFF_MEMBER }).getByRole('button', { name: 'Staff Link' }),
      screenHeight: 390,
    });
  });
});

async function openDraftWeek(page: Page, venueId: string) {
  await putVenueOnPlan(venueId, 'free');
  await page.goto(`/venues/${venueId}/rota/${draftWeek}`);
  await expect(page.getByRole('table', { name: 'Rota' })).toBeVisible();
}

type ExpectPhoneStepArguments = { stepNumber: number; target: Locator; screenHeight: number };

async function expectPhoneStep(page: Page, { stepNumber, target, screenHeight }: ExpectPhoneStepArguments) {
  await resizeWindow(page, { width: 390, height: screenHeight });
  await expectHelpScreenshot(page, {
    task: TASK,
    layout: 'phone',
    stepNumber,
    targets: [target],
    padding: { x: 390, y: screenHeight },
  });
}
