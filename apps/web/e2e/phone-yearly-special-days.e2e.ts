import { expect, test, type Page } from '@playwright/test';
import { addDays, formatLocalDate } from '@rota-ready/shared';
import { openJourneyPage, phoneOptions, screenshotStep } from './journey-page';
import {
  addSpecialDay,
  createVenue,
  logIn,
  removeEverySpecialDay,
  signUpOwner,
  thisWeekShownTo,
  type Owner,
} from './seed';

const venueName = 'The Red Lion';

let page: Page;
let owner: Owner;
let venueId: string;

test.beforeAll(async ({ browser, baseURL }) => {
  owner = await signUpOwner(baseURL);
  venueId = (await createVenue(owner, { name: venueName, timeZone: 'Europe/London' })).id;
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

test.describe.serial('when a yearly Special Day is coming up', () => {
  let date: string;

  test.beforeAll(async () => {
    date = await showSettingsWithFoundersNight();
  });

  test('names it as the next one in the settings menu', async () => {
    const day = formatLocalDate(date);
    await expect(
      page.getByRole('list', { name: 'Settings' }).getByRole('button', { name: /^Special Days/ }),
    ).toContainText(`Next: ${day}, Founders night`);
  });
});

test.describe.serial('when a yearly Special Day is changed to one year only and not saved', () => {
  test.beforeAll(async () => {
    await openFoundersNight();
    await page
      .getByRole('dialog', { name: 'Special Day', exact: true })
      .getByRole('radio', { name: 'One year only' })
      .check();
  });

  test('asks before closing on Back', async () => {
    await page.goBack();
    await expect(page.getByRole('alertdialog')).toContainText('Leave without saving?');
  });

  test('closes the question on Cancel', async () => {
    await page.getByRole('alertdialog').getByRole('button', { name: 'Cancel' }).click();
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
  });

  test('takes Every year back', async () => {
    await page
      .getByRole('dialog', { name: 'Special Day', exact: true })
      .getByRole('radio', { name: 'Every year' })
      .check();
    await expect(
      page.getByRole('dialog', { name: 'Special Day', exact: true }).getByRole('radio', { name: 'Every year' }),
    ).toBeChecked();
  });

  test('then closes on Back without asking', async () => {
    await page.goBack();
    await expect(page.getByRole('dialog', { name: 'Special Day', exact: true })).toHaveCount(0);
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
  });
});

test.describe.serial('when one year only of a yearly Special Day is saved', () => {
  test.beforeAll(async () => {
    await openFoundersNight();
    await page
      .getByRole('dialog', { name: 'Special Day', exact: true })
      .getByRole('radio', { name: 'One year only' })
      .check();
  });

  test('closes the form on Save', async () => {
    await page.getByRole('dialog', { name: 'Special Day', exact: true }).getByRole('button', { name: 'Save' }).click();
    await expect(page.getByRole('dialog', { name: 'Special Day', exact: true })).toHaveCount(0);
  });
});

test.describe.serial('when the one year of a yearly Special Day is removed', () => {
  let date: string;

  test.beforeAll(async () => {
    date = await showSettingsWithFoundersNight();
    await addSpecialDay(owner, { venueId, date, note: 'Founders night', periods: [] });
    await page.reload();
    await page.getByRole('tab', { name: 'Settings' }).click();
    await page
      .getByRole('list', { name: 'Settings' })
      .getByRole('button', { name: /^Special Days/ })
      .click();
  });

  test('opens that one year from the list', async () => {
    await page
      .getByRole('dialog', { name: 'Special Days', exact: true })
      .getByRole('list', { name: 'Special Days' })
      .getByRole('button', { name: new RegExp(`^${formatLocalDate(date, { withYear: true })}`) })
      .click();
    await expect(page.getByRole('dialog', { name: 'Special Day', exact: true })).toBeVisible();
  });

  test('says the yearly Special Day applies again before removing it', async () => {
    await page
      .getByRole('dialog', { name: 'Special Day', exact: true })
      .getByRole('button', { name: 'Remove Special Day' })
      .click();
    await expect(page.getByRole('alertdialog')).toContainText('The yearly Special Day applies to that date again.');
  });

  test('closes the question on Remove', async () => {
    await page.getByRole('alertdialog').getByRole('button', { name: 'Remove' }).click();
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
  });

  test('closes the removed Special Day with it', async () => {
    await expect(page.getByRole('dialog', { name: 'Special Day', exact: true })).toHaveCount(0);
  });

  test('takes that year off the list', async () => {
    const dayRow = page
      .getByRole('dialog', { name: 'Special Days', exact: true })
      .getByRole('list', { name: 'Special Days' })
      .getByRole('button', { name: new RegExp(`^${formatLocalDate(date, { withYear: true })}`) });
    await expect(dayRow).toHaveCount(0);
  });
});

test.describe.serial('when a save of a Special Day is slow to answer', () => {
  let answer: () => void;

  test.beforeAll(async () => {
    await openFoundersNight();
    answer = await holdRequests('PUT');
  });

  test.afterAll(async () => {
    await page.unrouteAll({ behavior: 'wait' });
  });

  test('turns Save off while it saves', async () => {
    await page.getByRole('dialog', { name: 'Special Day', exact: true }).getByRole('button', { name: 'Save' }).click();
    await expect(
      page.getByRole('dialog', { name: 'Special Day', exact: true }).getByRole('button', { name: 'Save' }),
    ).toBeDisabled();
  });

  test('turns Remove Special Day off too', async () => {
    await expect(
      page
        .getByRole('dialog', { name: 'Special Day', exact: true })
        .getByRole('button', { name: 'Remove Special Day' }),
    ).toBeDisabled();
  });

  test('closes the form once the save answers', async () => {
    answer();
    await expect(page.getByRole('dialog', { name: 'Special Day', exact: true })).toHaveCount(0);
  });
});

test.describe.serial('when a removal of a Special Day is slow to answer', () => {
  let answer: () => void;

  test.beforeAll(async () => {
    await openFoundersNight();
    answer = await holdRequests('DELETE');
  });

  test.afterAll(async () => {
    await page.unrouteAll({ behavior: 'wait' });
  });

  test('says it stops repeating before removing it', async () => {
    await page
      .getByRole('dialog', { name: 'Special Day', exact: true })
      .getByRole('button', { name: 'Remove Special Day' })
      .click();
    await expect(page.getByRole('alertdialog')).toContainText('It stops repeating');
  });

  test('turns the question’s Remove off while it removes', async () => {
    await page.getByRole('alertdialog').getByRole('button', { name: 'Remove' }).click();
    await expect(page.getByRole('alertdialog').getByRole('button', { name: 'Remove' })).toBeDisabled();
  });

  test('closes the question on Close', async () => {
    await page.getByRole('alertdialog').getByRole('button', { name: 'Close' }).click();
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
  });

  test('keeps Save off behind the closed question', async () => {
    await expect(
      page.getByRole('dialog', { name: 'Special Day', exact: true }).getByRole('button', { name: 'Save' }),
    ).toBeDisabled();
  });

  test('keeps Remove Special Day off behind the closed question', async () => {
    await expect(
      page
        .getByRole('dialog', { name: 'Special Day', exact: true })
        .getByRole('button', { name: 'Remove Special Day' }),
    ).toBeDisabled();
  });

  test('closes the form once the removal answers', async () => {
    answer();
    await expect(page.getByRole('dialog', { name: 'Special Day', exact: true })).toHaveCount(0);
  });

  test('takes the yearly Special Day off the list', async () => {
    await expect(
      page
        .getByRole('dialog', { name: 'Special Days', exact: true })
        .getByRole('list', { name: 'Special Days' })
        .getByRole('button', { name: /every year/ }),
    ).toHaveCount(0);
  });
});

async function showSettingsWithFoundersNight() {
  await removeEverySpecialDay(owner, venueId);
  const date = addDays(await thisWeekShownTo(page, venueId), 24);
  await addSpecialDay(owner, { venueId, date, note: 'Founders night', periods: [], repeatsEveryYear: true });
  await page.reload();
  await page.getByRole('tab', { name: 'Settings' }).click();
  return date;
}

async function openFoundersNight() {
  const date = await showSettingsWithFoundersNight();
  await page
    .getByRole('list', { name: 'Settings' })
    .getByRole('button', { name: /^Special Days/ })
    .click();
  await page
    .getByRole('dialog', { name: 'Special Days', exact: true })
    .getByRole('list', { name: 'Special Days' })
    .getByRole('button', { name: /every year/ })
    .click();
  await expect(page.getByRole('dialog', { name: 'Special Day', exact: true })).toBeVisible();
  return date;
}

async function holdRequests(method: 'PUT' | 'DELETE') {
  const held = Promise.withResolvers<undefined>();
  await page.route('**/special-days/*', async (route) => {
    if (route.request().method() === method) {
      await held.promise;
    }
    await route.continue();
  });
  return () => held.resolve(undefined);
}
