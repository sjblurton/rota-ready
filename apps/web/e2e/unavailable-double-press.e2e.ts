import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { addDays, formatLocalDate } from '@rota-ready/shared';
import {
  fastForwardOnceApiIsIdle,
  openJourneyPage,
  openPageIn,
  phoneOptions,
  pickDate,
  screenshotStep,
} from './journey-page';
import { addRole, addStaffMember, createVenue, logIn, signUpOwner, thisWeekShownTo, type Owner } from './seed';

const venueName = 'The Wheatsheaf';
let owner: Owner;
let venueId: string;

test.beforeAll(async ({ baseURL }) => {
  owner = await signUpOwner(baseURL);
  venueId = (await createVenue(owner, { name: venueName, timeZone: 'Europe/London' })).id;
  const chef = await addRole(owner, { venueId, name: 'Chef' });
  for (const name of ['Sam Jones', 'Ana Ash', 'Bo Birch']) {
    await addStaffMember(owner, venueId, { name, roleId: chef.id });
  }
});

test.afterAll(async () => {
  await owner.api.dispose();
});

test.describe.serial('when the Owner double-clicks the add buttons for Unavailable on a computer', () => {
  let page: Page;
  let firstDate: string;

  function section() {
    return page.getByRole('region', { name: 'Sam Jones' });
  }

  function datesList() {
    return section().getByRole('list', { name: "Sam Jones's Unavailable dates" });
  }

  function everyWeekList() {
    return section().getByRole('list', { name: "Sam Jones's Unavailable every week" });
  }

  test.beforeAll(async ({ browser }) => {
    page = await openJourneyPage(browser);
    await logIn(page, owner, venueName);
    firstDate = addDays(await thisWeekShownTo(page, venueId), 14);
    await page.getByRole('tab', { name: 'Staff' }).click();
    await page.getByRole('button', { name: "edit Sam Jones's Unavailable dates" }).click();
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo });
  });

  test.afterAll(async () => {
    await page.close();
  });

  test('the dates are listed once', async () => {
    await pickDate(section().getByLabel('First date'), firstDate);
    await section().getByRole('button', { name: 'Add dates' }).dblclick();
    await fastForwardOnceApiIsIdle(page, 0);
    await expect(datesList().getByRole('listitem')).toHaveText([`${formatLocalDate(firstDate)}Remove`]);
  });

  test('different dates can be added next', async () => {
    await pickDate(section().getByLabel('First date'), addDays(firstDate, 1));
    await section().getByRole('button', { name: 'Add dates' }).click();
    await expect(datesList().getByRole('listitem')).toHaveText([
      `${formatLocalDate(firstDate)}Remove`,
      `${formatLocalDate(addDays(firstDate, 1))}Remove`,
    ]);
  });

  test('the time every week is listed once', async () => {
    await section().getByLabel('Days', { exact: true }).selectOption('monday');
    await section().getByRole('button', { name: 'Add every week' }).dblclick();
    await fastForwardOnceApiIsIdle(page, 0);
    await expect(everyWeekList().getByRole('listitem')).toHaveCount(1);
  });

  test('another time every week can be added next', async () => {
    await section().getByLabel('Days', { exact: true }).selectOption('tuesday');
    await section().getByRole('button', { name: 'Add every week' }).click();
    await expect(everyWeekList().getByRole('listitem')).toHaveCount(2);
  });
});

test.describe.serial('when adding dates fails', () => {
  let page: Page;
  let firstDate: string;

  function section() {
    return page.getByRole('region', { name: 'Bo Birch' });
  }

  test.beforeAll(async ({ browser }) => {
    page = await openJourneyPage(browser);
    await logIn(page, owner, venueName);
    firstDate = addDays(await thisWeekShownTo(page, venueId), 14);
    await page.getByRole('tab', { name: 'Staff' }).click();
    await page.getByRole('button', { name: "edit Bo Birch's Unavailable dates" }).click();
    await pickDate(section().getByLabel('First date'), firstDate);
    await page.route(
      '**/unavailable-dates',
      (route) => route.fulfill({ status: 500, json: { code: 'internal_error' } }),
      { times: 1 },
    );
    await section().getByRole('button', { name: 'Add dates' }).click();
    await expect(page.locator('[data-sonner-toast]')).toBeVisible();
  });

  test.afterAll(async () => {
    await page.close();
  });

  test('pressing Add dates again adds them', async () => {
    await section().getByRole('button', { name: 'Add dates' }).click();
    await expect(
      section()
        .getByRole('list', { name: /Unavailable dates/ })
        .getByRole('listitem'),
    ).toHaveCount(1);
  });
});

test.describe.serial('when the Owner double-taps Save for Unavailable on a phone', () => {
  let context: BrowserContext;
  let page: Page;
  let firstDate: string;

  function form(title: string) {
    return page.getByRole('dialog', { name: title, exact: true });
  }

  async function addOn(date: string) {
    await form('On dates').getByRole('button', { name: 'Add dates' }).click();
    await pickDate(form('Add dates').getByLabel('First date'), date);
  }

  test.beforeAll(async ({ browser }) => {
    context = await browser.newContext(phoneOptions(browser));
    page = await openPageIn(context);
    await page.clock.install();
    await logIn(page, owner, venueName);
    firstDate = addDays(await thisWeekShownTo(page, venueId), 14);
    await page.getByRole('tab', { name: 'Staff' }).click();
    await page
      .getByRole('list', { name: 'Staff' })
      .getByRole('button', { name: /Ana Ash/ })
      .click();
    await form('Ana Ash')
      .getByRole('button', { name: /^Unavailable/ })
      .click();
    await form('Unavailable')
      .getByRole('button', { name: /^On dates/ })
      .click();
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo });
  });

  test.afterAll(async () => {
    await context.close();
  });

  test('the dates are listed once', async () => {
    await addOn(firstDate);
    await form('Add dates').getByRole('button', { name: 'Save' }).dblclick();
    await expect(form('Add dates')).toBeHidden();
    await fastForwardOnceApiIsIdle(page, 0);
    await expect(form('On dates').getByRole('listitem')).toHaveCount(1);
  });

  test('different dates can be added next', async () => {
    await addOn(addDays(firstDate, 1));
    await form('Add dates').getByRole('button', { name: 'Save' }).click();
    await expect(form('On dates').getByRole('listitem')).toHaveCount(2);
  });

  test('the time every week is listed once', async () => {
    await form('On dates').getByRole('button', { name: 'Back' }).click();
    await form('Unavailable')
      .getByRole('button', { name: /^Every week/ })
      .click();
    await form('Every week').getByRole('button', { name: 'Add every week' }).click();
    await form('Add every week').getByLabel('Days', { exact: true }).selectOption('monday');
    await form('Add every week').getByRole('button', { name: 'Save' }).dblclick();
    await expect(form('Add every week')).toBeHidden();
    await fastForwardOnceApiIsIdle(page, 0);
    await expect(form('Every week').getByRole('listitem')).toHaveCount(1);
  });
});
