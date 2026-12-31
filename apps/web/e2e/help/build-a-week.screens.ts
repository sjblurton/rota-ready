import { pickTime, phoneOptions } from '../journey-page';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { addDays, formatLocalDate } from '@rota-ready/shared';
import { expectHelpOverview, expectHelpScreenshot, openSeededVenue, thisWeek } from '../help-screen';
import { resizeWindow } from '../resize-window';

const TASK = 'build-a-week';
const STAFF_MEMBER = 'Dan Price';
const draftWeek = addDays(thisWeek, 14);
const day = addDays(draftWeek, 1);
const nextDay = addDays(draftWeek, 2);
const dayName = formatLocalDate(day);
const plusName = `Add Shift for ${STAFF_MEMBER}, ${dayName}`;
const newShiftName = `Edit ${STAFF_MEMBER}'s Shift on ${dayName}, 17:00–22:00`;
const computerScreen = { width: 1280, height: 720 };
const tallComputerScreen = { width: 1280, height: 1200 };
const phoneScreen = { width: 390, height: 844 };

test.describe.serial('Build a week on a computer', () => {
  let page: Page;

  test.beforeAll(async ({ browser }) => {
    let venueId: string;
    ({ page, venueId } = await openSeededVenue(browser));
    await page.goto(`/venues/${venueId}/rota/${draftWeek}`);
    await expect(page.getByRole('table', { name: 'Rota' })).toBeVisible();
  });

  test.afterAll(async () => {
    await page.close();
  });

  test('1. click the + on the day', async () => {
    const plus = page.getByRole('button', { name: plusName });
    await scrollToMiddle(plus);
    await expectHelpScreenshot(page, {
      task: TASK,
      stepNumber: 1,
      targets: [plus],
      alsoShow: [page.getByRole('columnheader', { name: 'Staff Member' })],
      padding: { x: 60, y: 30 },
    });
  });

  test('clicking the + opens the Shift form', async () => {
    await resizeWindow(page, tallComputerScreen);
    await page.getByRole('button', { name: plusName }).click();
    await expect(page.getByRole('dialog', { name: 'Add a Shift' })).toBeVisible();
  });

  test('2. pick the Role', async () => {
    const form = page.getByRole('dialog', { name: 'Add a Shift' });
    await expectHelpScreenshot(page, {
      task: TASK,
      stepNumber: 2,
      targets: [form.getByText('Role', { exact: true }), form.getByLabel('Role', { exact: true })],
      alsoShow: [form.getByRole('heading', { name: 'Add a Shift' })],
      padding: { x: 16, y: 16 },
    });
  });

  test('3. click a recent time, or pick the Start and End times', async () => {
    const form = page.getByRole('dialog', { name: 'Add a Shift' });
    await pickTime(form, 'Start', '17:00');
    await pickTime(form, 'End', '22:00');
    await expectHelpScreenshot(page, {
      task: TASK,
      stepNumber: 3,
      targets: [
        form.getByRole('group', { name: /recent times$/ }),
        form.getByRole('group', { name: 'Start' }),
        form.getByRole('group', { name: 'End' }),
      ],
      alsoShow: [form.getByRole('heading', { name: 'Add a Shift' })],
      padding: { x: 16, y: 40 },
    });
  });

  test('4. click Add Shift', async () => {
    const form = page.getByRole('dialog', { name: 'Add a Shift' });
    await expectHelpScreenshot(page, {
      task: TASK,
      stepNumber: 4,
      targets: [form.getByRole('button', { name: 'Add Shift' })],
      alsoShow: [form.getByRole('heading', { name: 'Add a Shift' })],
      padding: { x: 16, y: 16 },
    });
  });

  test('Add Shift adds it to the Rota', async () => {
    const form = page.getByRole('dialog', { name: 'Add a Shift' });
    await form.getByRole('button', { name: 'Add Shift' }).click();
    await expect(form).toHaveCount(0);
    await expect(page.getByRole('button', { name: newShiftName })).toBeVisible();
    await resizeWindow(page, computerScreen);
  });

  test('5. the Shift shows on the Rota', async () => {
    const shift = page.getByRole('button', { name: newShiftName });
    await scrollToMiddle(shift);
    await expectHelpScreenshot(page, {
      task: TASK,
      stepNumber: 5,
      targets: [shift],
      alsoShow: [page.getByRole('columnheader', { name: 'Staff Member' })],
      padding: { x: 60, y: 60 },
    });
  });

  test('6. click a day heading', async () => {
    const dayHead = page.getByRole('button', { name: dayName, exact: true });
    await scrollToMiddle(dayHead);
    await expectHelpScreenshot(page, {
      task: TASK,
      stepNumber: 6,
      targets: [dayHead],
      alsoShow: [page.getByRole('columnheader', { name: 'Staff Member' })],
      padding: { x: 120, y: 30 },
    });
  });

  test('the Rota with the + and the new Shift ringed', async () => {
    await expectHelpOverview(page, {
      task: TASK,
      steps: [
        { stepNumber: 1, target: page.getByRole('button', { name: plusName }) },
        { stepNumber: 6, target: page.getByRole('button', { name: dayName, exact: true }) },
        { stepNumber: 5, target: page.getByRole('button', { name: newShiftName }) },
      ],
    });
  });
});

test.describe.serial('Build a week on a phone', () => {
  let page: Page;

  test.beforeAll(async ({ browser }) => {
    let venueId: string;
    ({ page, venueId } = await openSeededVenue(browser, phoneOptions(browser)));
    await page.goto(`/venues/${venueId}/rota/${draftWeek}`);
    await expect(page.getByRole('table', { name: 'Rota' })).toBeVisible();
  });

  test.afterAll(async () => {
    await page.close();
  });

  test('1. tap the + on the day', async () => {
    await expectHelpScreenshot(page, {
      task: TASK,
      layout: 'phone',
      stepNumber: 1,
      targets: [page.getByRole('button', { name: plusName })],
      alsoShow: [page.getByRole('button', { name: dayName, exact: true })],
      padding: { x: 390, y: 24 },
    });
  });

  test('tapping the + opens the Shift form', async () => {
    await page.getByRole('button', { name: plusName }).click();
    await expect(page.getByRole('dialog', { name: 'Add a Shift' })).toBeVisible();
  });

  test('2. pick the Role', async () => {
    const form = page.getByRole('dialog', { name: 'Add a Shift' });
    await expectPhoneStep(page, {
      stepNumber: 2,
      targets: [form.getByText('Role', { exact: true }), form.getByLabel('Role', { exact: true })],
      screenHeight: 440,
    });
  });

  test('3. tap a recent time, or pick the Start and End times', async () => {
    const form = page.getByRole('dialog', { name: 'Add a Shift' });
    await pickTime(form, 'Start', '17:00');
    await pickTime(form, 'End', '22:00');
    await expectPhoneStep(page, {
      stepNumber: 3,
      targets: [
        form.getByRole('group', { name: /recent times$/ }),
        form.getByRole('group', { name: 'Start' }),
        form.getByRole('group', { name: 'End' }),
      ],
      screenHeight: 520,
    });
  });

  test('4. tap Add Shift', async () => {
    const form = page.getByRole('dialog', { name: 'Add a Shift' });
    await expectPhoneStep(page, {
      stepNumber: 4,
      targets: [form.getByRole('button', { name: 'Add Shift' })],
      screenHeight: 470,
    });
  });

  test('Add Shift adds it to the Rota', async () => {
    const form = page.getByRole('dialog', { name: 'Add a Shift' });
    await form.getByRole('button', { name: 'Add Shift' }).click();
    await expect(form).toHaveCount(0);
    await expect(page.getByRole('button', { name: newShiftName })).toBeVisible();
    await resizeWindow(page, phoneScreen);
  });

  test('5. the Shift shows on the Rota', async () => {
    await expectHelpScreenshot(page, {
      task: TASK,
      layout: 'phone',
      stepNumber: 5,
      targets: [page.getByRole('button', { name: newShiftName })],
      alsoShow: [page.getByRole('button', { name: dayName, exact: true })],
      padding: { x: 390, y: 24 },
    });
  });

  test('6. tap a day at the top', async () => {
    await expectHelpScreenshot(page, {
      task: TASK,
      layout: 'phone',
      stepNumber: 6,
      targets: [page.getByRole('button', { name: dayName, exact: true })],
      padding: { x: 390, y: 50 },
    });
  });

  test('the Rota with the +, the new Shift and the day ringed', async () => {
    await expectHelpOverview(page, {
      task: TASK,
      layout: 'phone',
      fullPage: false,
      steps: [
        {
          stepNumber: 1,
          target: page.getByRole('button', { name: `Add Shift for ${STAFF_MEMBER}, ${formatLocalDate(nextDay)}` }),
        },
        { stepNumber: 6, target: page.getByRole('button', { name: dayName, exact: true }) },
        { stepNumber: 5, target: page.getByRole('button', { name: newShiftName }) },
      ],
    });
  });
});

async function scrollToMiddle(target: Locator) {
  await target.evaluate((element) => element.scrollIntoView({ block: 'center' }));
}

type ExpectPhoneStepArguments = { stepNumber: number; targets: Locator[]; screenHeight: number };

async function expectPhoneStep(page: Page, { stepNumber, targets, screenHeight }: ExpectPhoneStepArguments) {
  await resizeWindow(page, { width: 390, height: screenHeight });
  await expectHelpScreenshot(page, {
    task: TASK,
    layout: 'phone',
    stepNumber,
    targets,
    padding: { x: 390, y: screenHeight },
  });
}
