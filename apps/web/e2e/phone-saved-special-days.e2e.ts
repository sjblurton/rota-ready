import { expect, test, type Locator, type Page } from '@playwright/test';
import { addDays, departmentHours, formatLocalDate } from '@rota-ready/shared';
import { openJourneyPage, openSection, phoneOptions, screenshotStep } from './journey-page';
import { required } from './required';
import {
  addDepartment,
  addSpecialDay,
  createVenue,
  departmentNamed,
  logIn,
  removeEverySpecialDay,
  setDepartmentHours,
  signUpOwner,
  thisWeekShownTo,
  type Owner,
} from './seed';
import { resizeWindow } from './resize-window';

const venueName = 'The Red Lion';
const usualHours = { weekdays: [1, 2, 3, 4, 5, 6, 7], periods: [{ opensAt: '12:00', closesAt: '22:00' }] };
const phoneSize = { width: 390, height: 844 };

type Box = { x: number; y: number; width: number; height: number };

let page: Page;
let owner: Owner;
let venueId: string;

test.beforeAll(async ({ browser, baseURL }) => {
  owner = await signUpOwner(baseURL);
  venueId = (await createVenue(owner, { name: venueName, timeZone: 'Europe/London' })).id;
  await addDepartment(owner, venueId, { name: 'Bar', currentDepartmentName: 'Kitchen' });
  await setDepartmentHours(owner, {
    venueId,
    departmentName: 'Kitchen',
    hours: { ...usualHours, closeDownMinutes: 30 },
  });
  page = await openJourneyPage(browser, phoneOptions(browser));
  await logIn(page, owner, venueName);
});

test.afterEach(async ({ browserName }, testInfo) => {
  await screenshotStep(page, { browserName, testInfo });
});

test.afterAll(async () => {
  await page.close();
  await owner.api.dispose();
});

test.describe.serial('when a saved Special Day is changed and then closed', () => {
  let date: string;

  test.beforeAll(async () => {
    date = await openSavedSpecialDay();
    await page
      .getByRole('dialog', { name: 'Special Day', exact: true })
      .getByLabel('Note (optional)')
      .fill('Stocktake');
  });

  test('asks before closing on Back', async () => {
    await page.goBack();
    await expect(page.getByRole('alertdialog')).toContainText('Leave without saving?');
  });

  test('closes the question on Discard changes', async () => {
    await page.getByRole('alertdialog').getByRole('button', { name: 'Discard changes' }).click();
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
  });

  test('closes the changed Special Day with it', async () => {
    await expect(page.getByRole('dialog', { name: 'Special Day', exact: true })).toHaveCount(0);
  });

  test('keeps the saved note in the list', async () => {
    const row = page
      .getByRole('list', { name: 'Special Days' })
      .getByRole('button', { name: new RegExp(`^${formatLocalDate(date, { withYear: true })}`) });
    await expect(row).toContainText('Quiz night');
  });
});

test.describe.serial('when a saved Special Day is left unchanged', () => {
  test.beforeAll(async () => {
    await openSavedSpecialDay();
  });

  test('closes on Back without asking', async () => {
    await page.goBack();
    await expect(page.getByRole('dialog', { name: 'Special Day', exact: true })).toHaveCount(0);
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
  });
});

test.describe.serial('when the Owner removes a saved Special Day', () => {
  test.beforeAll(async () => {
    await openSavedSpecialDay();
  });

  test('asks before removing it', async () => {
    await page
      .getByRole('dialog', { name: 'Special Day', exact: true })
      .getByRole('button', { name: 'Remove Special Day' })
      .click();
    await expect(page.getByRole('alertdialog')).toContainText('That day goes back to its usual hours.');
  });

  test('closes the question on Remove', async () => {
    await page.getByRole('alertdialog').getByRole('button', { name: 'Remove' }).click();
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
  });

  test('closes the removed Special Day with it', async () => {
    await expect(page.getByRole('dialog', { name: 'Special Day', exact: true })).toHaveCount(0);
  });

  test('says no Special Days are coming up', async () => {
    const list = page.getByRole('dialog', { name: 'Special Days', exact: true });
    await expect(list.getByText('No Special Days coming up.')).toBeVisible();
    await expect(list).toBeVisible();
  });
});

for (const width of [320, 360]) {
  test.describe.serial(`when a saved Special Day is open on a ${width}px phone`, () => {
    test.beforeAll(async () => {
      await openSavedSpecialDay();
      await resizeWindow(page, { width, height: phoneSize.height });
    });

    test('keeps the Opens and Closes boxes apart', async () => {
      await expectBoxesApart(page.getByRole('dialog', { name: 'Special Day', exact: true }));
    });

    test('has no sideways scroll', async () => {
      await expectNoSidewaysScroll(page.getByRole('dialog', { name: 'Special Day', exact: true }));
    });

    test('keeps the Opens and Closes boxes apart with larger text', async () => {
      await page.evaluate(() => (document.documentElement.style.fontSize = '130%'));
      await expectBoxesApart(page.getByRole('dialog', { name: 'Special Day', exact: true }));
    });

    test('has no sideways scroll with larger text', async () => {
      await expectNoSidewaysScroll(page.getByRole('dialog', { name: 'Special Day', exact: true }));
    });

    test("keeps the Kitchen's own boxes apart with larger text", async () => {
      const saved = page.getByRole('dialog', { name: 'Special Day', exact: true });
      await openSection(saved.getByRole('button', { name: /^Kitchen:/ }), saved);
      await expectBoxesApart(saved.getByRole('group', { name: "Kitchen's hours" }));
    });

    test("has no sideways scroll with the Kitchen's hours open", async ({ browserName }, testInfo) => {
      await expectNoSidewaysScroll(page.getByRole('dialog', { name: 'Special Day', exact: true }));
      await screenshotStep(page, { browserName, testInfo, name: `${width}-large-text` });
    });
  });
}

async function openSavedSpecialDay() {
  await removeEverySpecialDay(owner, venueId);
  const date = addDays(await thisWeekShownTo(page, venueId), 24);
  await addQuizNight(date);
  await page.reload();
  await page.getByRole('tab', { name: 'Settings' }).click();
  await page
    .getByRole('list', { name: 'Settings' })
    .getByRole('button', { name: /^Special Days/ })
    .click();
  await page
    .getByRole('list', { name: 'Special Days' })
    .getByRole('button', { name: new RegExp(`^${formatLocalDate(date, { withYear: true })}`) })
    .click();
  await expect(page.getByRole('dialog', { name: 'Special Day', exact: true })).toBeVisible();
  return date;
}

async function addQuizNight(date: string) {
  const kitchen = await departmentNamed(owner, { venueId, departmentName: 'Kitchen' });
  await addSpecialDay(owner, {
    venueId,
    date,
    note: 'Quiz night',
    periods: [
      { opensAt: '12:00', closesAt: '15:00' },
      { opensAt: '18:00', closesAt: '01:00' },
    ],
    departments: [
      { departmentId: kitchen.id, hours: departmentHours.open, periods: [{ opensAt: '17:00', closesAt: '23:00' }] },
    ],
  });
}

async function expectBoxesApart(hours: Locator) {
  const opens = await hours.getByLabel('Opens minutes').first().boundingBox();
  const closes = await hours.getByLabel('Closes hour').first().boundingBox();
  expect(overlaps(required(opens, 'No Opens box'), required(closes, 'No Closes box'))).toBe(false);
}

async function expectNoSidewaysScroll(dialog: Locator) {
  const widest = await dialog
    .locator('[data-slot="dialog-body"]')
    .evaluate((body) => body.scrollWidth - body.clientWidth);
  expect(widest).toBe(0);
}

function overlaps(box: Box, other: Box) {
  return (
    box.x < other.x + other.width &&
    other.x < box.x + box.width &&
    box.y < other.y + other.height &&
    other.y < box.y + box.height
  );
}
