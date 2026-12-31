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
const computerScreen = { width: 1280, height: 720 };
const tallComputerScreen = { width: 1280, height: 1200 };
const phoneScreen = { width: 390, height: 844 };

function plusFor(page: Page, date: string) {
  return page.getByRole('button', { name: new RegExp(`^Add Shift for ${STAFF_MEMBER}, ${formatLocalDate(date)}`) });
}

function newShift(page: Page) {
  return page.getByRole('button', {
    name: new RegExp(`^Edit ${STAFF_MEMBER}'s Shift on ${formatLocalDate(day)}, 17:00–22:00`),
  });
}

function addShiftDialog(page: Page) {
  return page.getByRole('dialog', { name: 'Add a Shift' });
}

function roleField(page: Page) {
  return [
    addShiftDialog(page).getByText('Role', { exact: true }),
    addShiftDialog(page).getByLabel('Role', { exact: true }),
  ];
}

async function scrollToMiddle(target: Locator) {
  await target.evaluate((element) => element.scrollIntoView({ block: 'center' }));
}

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

  function dayHead() {
    return page
      .getByRole('columnheader')
      .filter({ hasText: formatLocalDate(day) })
      .getByRole('button');
  }

  function staffHead() {
    return page.getByRole('columnheader', { name: 'Staff Member' });
  }

  function title() {
    return addShiftDialog(page).getByRole('heading', { name: 'Add a Shift' });
  }

  test('1. click the + on the day', async () => {
    await scrollToMiddle(plusFor(page, day));
    await expectHelpScreenshot(page, {
      task: TASK,
      stepNumber: 1,
      targets: [plusFor(page, day)],
      alsoShow: [staffHead()],
      padding: { x: 60, y: 30 },
    });
  });

  test('clicking the + opens the Shift form', async () => {
    await resizeWindow(page, tallComputerScreen);
    await plusFor(page, day).click();
    await expect(addShiftDialog(page)).toBeVisible();
  });

  test('2. pick the Role', async () => {
    await expectHelpScreenshot(page, {
      task: TASK,
      stepNumber: 2,
      targets: roleField(page),
      alsoShow: [title()],
      padding: { x: 16, y: 16 },
    });
  });

  test('3. click a recent time, or pick the Start and End times', async () => {
    await pickTime(addShiftDialog(page), 'Start', '17:00');
    await pickTime(addShiftDialog(page), 'End', '22:00');
    await expectHelpScreenshot(page, {
      task: TASK,
      stepNumber: 3,
      targets: [
        addShiftDialog(page).getByRole('group', { name: /recent times$/ }),
        addShiftDialog(page).getByRole('group', { name: 'Start' }),
        addShiftDialog(page).getByRole('group', { name: 'End' }),
      ],
      alsoShow: [title()],
      padding: { x: 16, y: 40 },
    });
  });

  test('4. click Add Shift', async () => {
    await expectHelpScreenshot(page, {
      task: TASK,
      stepNumber: 4,
      targets: [addShiftDialog(page).getByRole('button', { name: 'Add Shift' })],
      alsoShow: [title()],
      padding: { x: 16, y: 16 },
    });
  });

  test('Add Shift adds it to the Rota', async () => {
    await addShiftDialog(page).getByRole('button', { name: 'Add Shift' }).click();
    await expect(addShiftDialog(page)).toHaveCount(0);
    await resizeWindow(page, computerScreen);
  });

  test('5. the Shift shows on the Rota', async () => {
    await scrollToMiddle(newShift(page));
    await expectHelpScreenshot(page, {
      task: TASK,
      stepNumber: 5,
      targets: [newShift(page)],
      alsoShow: [staffHead()],
      padding: { x: 60, y: 60 },
    });
  });

  test('6. click a day heading', async () => {
    await scrollToMiddle(dayHead());
    await expectHelpScreenshot(page, {
      task: TASK,
      stepNumber: 6,
      targets: [dayHead()],
      alsoShow: [staffHead()],
      padding: { x: 120, y: 30 },
    });
  });

  test('the Rota with the + and the new Shift ringed', async () => {
    await expectHelpOverview(page, {
      task: TASK,
      steps: [
        { stepNumber: 1, target: plusFor(page, day) },
        { stepNumber: 6, target: dayHead() },
        { stepNumber: 5, target: newShift(page) },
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

  function dayHead() {
    return page.getByRole('button', { name: formatLocalDate(day), exact: true });
  }

  test('1. tap the + on the day', async () => {
    await expectHelpScreenshot(page, {
      task: TASK,
      layout: 'phone',
      stepNumber: 1,
      targets: [plusFor(page, day)],
      padding: { x: 390, y: 90 },
    });
  });

  test('tapping the + opens the Shift form', async () => {
    await plusFor(page, day).click();
    await expect(addShiftDialog(page)).toBeVisible();
  });

  test('2. pick the Role', async () => {
    await expectPhoneStep(page, {
      stepNumber: 2,
      targets: roleField(page),
      screenHeight: 440,
    });
  });

  test('3. tap a recent time, or pick the Start and End times', async () => {
    await pickTime(addShiftDialog(page), 'Start', '17:00');
    await pickTime(addShiftDialog(page), 'End', '22:00');
    await expectPhoneStep(page, {
      stepNumber: 3,
      targets: [
        addShiftDialog(page).getByRole('group', { name: /recent times$/ }),
        addShiftDialog(page).getByRole('group', { name: 'Start' }),
        addShiftDialog(page).getByRole('group', { name: 'End' }),
      ],
      screenHeight: 520,
    });
  });

  test('4. tap Add Shift', async () => {
    await expectPhoneStep(page, {
      stepNumber: 4,
      targets: [addShiftDialog(page).getByRole('button', { name: 'Add Shift' })],
      screenHeight: 470,
    });
  });

  test('Add Shift adds it to the Rota', async () => {
    await addShiftDialog(page).getByRole('button', { name: 'Add Shift' }).click();
    await expect(addShiftDialog(page)).toHaveCount(0);
    await resizeWindow(page, phoneScreen);
  });

  test('5. the Shift shows on the Rota', async () => {
    await expectHelpScreenshot(page, {
      task: TASK,
      layout: 'phone',
      stepNumber: 5,
      targets: [newShift(page)],
      padding: { x: 390, y: 90 },
    });
  });

  test('6. tap a day at the top', async () => {
    await expectHelpScreenshot(page, {
      task: TASK,
      layout: 'phone',
      stepNumber: 6,
      targets: [dayHead()],
      padding: { x: 390, y: 50 },
    });
  });

  test('the Rota with the +, the new Shift and the day ringed', async () => {
    await expectHelpOverview(page, {
      task: TASK,
      layout: 'phone',
      fullPage: false,
      steps: [
        { stepNumber: 1, target: plusFor(page, nextDay) },
        { stepNumber: 6, target: dayHead() },
        { stepNumber: 5, target: newShift(page) },
      ],
    });
  });
});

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
