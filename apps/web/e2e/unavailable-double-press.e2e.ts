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
let computer: Page;
let phoneContext: BrowserContext;
let phone: Page;
let computerStaffUrl: string;
let phoneStaffUrl: string;
let firstDate: string;

test.beforeAll(async ({ browser, baseURL }) => {
  owner = await signUpOwner(baseURL);
  const venueId = (await createVenue(owner, { name: venueName, timeZone: 'Europe/London' })).id;
  const chef = await addRole(owner, { venueId, name: 'Chef' });
  for (const name of ['Sam Jones', 'Cy Cole', 'Bo Birch', 'Ana Ash', 'Dee Dunn']) {
    await addStaffMember(owner, venueId, { name, roleId: chef.id });
  }
  computer = await openJourneyPage(browser);
  await logIn(computer, owner, venueName);
  firstDate = addDays(await thisWeekShownTo(computer, venueId), 14);
  await computer.getByRole('tab', { name: 'Staff' }).click();
  await expect(computer).toHaveURL(/\/staff$/);
  computerStaffUrl = computer.url();
  phoneContext = await browser.newContext(phoneOptions(browser));
  phone = await openPageIn(phoneContext);
  await phone.clock.install();
  await logIn(phone, owner, venueName);
  await phone.getByRole('tab', { name: 'Staff' }).click();
  await expect(phone).toHaveURL(/\/staff$/);
  phoneStaffUrl = phone.url();
});

test.afterAll(async () => {
  await computer.close();
  await phoneContext.close();
  await owner.api.dispose();
});

test.describe.serial('when the Owner double-clicks Add dates on a computer', () => {
  test.beforeAll(async () => {
    await computer.goto(computerStaffUrl);
    await computer.getByRole('button', { name: "edit Sam Jones's Unavailable dates" }).click();
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(computer, { browserName, testInfo });
  });

  test('the dates are listed once', async () => {
    const section = computer.getByRole('region', { name: 'Sam Jones' });
    await pickDate(section.getByLabel('First date'), firstDate);
    await section.getByRole('button', { name: 'Add dates' }).dblclick();
    await fastForwardOnceApiIsIdle(computer, 0);
    await expect(section.getByRole('list', { name: "Sam Jones's Unavailable dates" }).getByRole('listitem')).toHaveText(
      [`${formatLocalDate(firstDate)}Remove`],
    );
  });

  test('different dates can be added next', async () => {
    const section = computer.getByRole('region', { name: 'Sam Jones' });
    await pickDate(section.getByLabel('First date'), addDays(firstDate, 1));
    await section.getByRole('button', { name: 'Add dates' }).click();
    await expect(section.getByRole('list', { name: "Sam Jones's Unavailable dates" }).getByRole('listitem')).toHaveText(
      [`${formatLocalDate(firstDate)}Remove`, `${formatLocalDate(addDays(firstDate, 1))}Remove`],
    );
  });
});

test.describe.serial('when the Owner double-clicks Add every week on a computer', () => {
  test.beforeAll(async () => {
    await computer.goto(computerStaffUrl);
    await computer.getByRole('button', { name: "edit Cy Cole's Unavailable dates" }).click();
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(computer, { browserName, testInfo });
  });

  test('the time every week is listed once', async () => {
    const section = computer.getByRole('region', { name: 'Cy Cole' });
    await section.getByLabel('Days', { exact: true }).selectOption('monday');
    await section.getByRole('button', { name: 'Add every week' }).dblclick();
    await fastForwardOnceApiIsIdle(computer, 0);
    await expect(
      section.getByRole('list', { name: "Cy Cole's Unavailable every week" }).getByRole('listitem'),
    ).toHaveCount(1);
  });

  test('another time every week can be added next', async () => {
    const section = computer.getByRole('region', { name: 'Cy Cole' });
    await section.getByLabel('Days', { exact: true }).selectOption('tuesday');
    await section.getByRole('button', { name: 'Add every week' }).click();
    await expect(
      section.getByRole('list', { name: "Cy Cole's Unavailable every week" }).getByRole('listitem'),
    ).toHaveCount(2);
  });
});

test.describe.serial('when adding dates fails', () => {
  test.beforeAll(async () => {
    await computer.goto(computerStaffUrl);
    await computer.getByRole('button', { name: "edit Bo Birch's Unavailable dates" }).click();
    const section = computer.getByRole('region', { name: 'Bo Birch' });
    await pickDate(section.getByLabel('First date'), firstDate);
    await computer.route(
      '**/unavailable-dates',
      (route) => route.fulfill({ status: 500, json: { code: 'internal_error' } }),
      { times: 1 },
    );
    await section.getByRole('button', { name: 'Add dates' }).click();
    await expect(computer.locator('[data-sonner-toast]')).toBeVisible();
  });

  test('pressing Add dates again adds them', async () => {
    const section = computer.getByRole('region', { name: 'Bo Birch' });
    await section.getByRole('button', { name: 'Add dates' }).click();
    await expect(section.getByRole('list', { name: /Unavailable dates/ }).getByRole('listitem')).toHaveCount(1);
  });
});

test.describe.serial('when the Owner double-taps Save for dates on a phone', () => {
  test.beforeAll(async () => {
    await phone.goto(phoneStaffUrl);
    await phone
      .getByRole('list', { name: 'Staff' })
      .getByRole('button', { name: /Ana Ash/ })
      .click();
    await phone
      .getByRole('dialog', { name: 'Ana Ash', exact: true })
      .getByRole('button', { name: /^Unavailable/ })
      .click();
    await phone
      .getByRole('dialog', { name: 'Unavailable', exact: true })
      .getByRole('button', { name: /^On dates/ })
      .click();
    await phone.getByRole('button', { name: 'Add dates' }).click();
    await pickDate(phone.getByRole('dialog', { name: 'Add dates', exact: true }).getByLabel('First date'), firstDate);
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(phone, { browserName, testInfo });
  });

  test('the dates are listed once', async () => {
    await phone
      .getByRole('dialog', { name: 'Add dates', exact: true })
      .getByRole('button', { name: 'Save' })
      .dblclick();
    await fastForwardOnceApiIsIdle(phone, 0);
    await expect(phone.getByRole('dialog', { name: 'On dates', exact: true }).getByRole('listitem')).toHaveCount(1);
  });

  test('Add dates opens an empty form', async () => {
    await phone.getByRole('button', { name: 'Add dates' }).click();
    await expect(phone.getByRole('dialog', { name: 'Add dates', exact: true }).getByLabel('First date')).toHaveText(
      'Pick a date',
    );
  });

  test('different dates can be added next', async () => {
    const form = phone.getByRole('dialog', { name: 'Add dates', exact: true });
    await pickDate(form.getByLabel('First date'), addDays(firstDate, 1));
    await form.getByRole('button', { name: 'Save' }).click();
    await expect(phone.getByRole('dialog', { name: 'On dates', exact: true }).getByRole('listitem')).toHaveCount(2);
  });
});

test.describe.serial('when the Owner double-taps Save for every week on a phone', () => {
  test.beforeAll(async () => {
    await phone.goto(phoneStaffUrl);
    await phone
      .getByRole('list', { name: 'Staff' })
      .getByRole('button', { name: /Dee Dunn/ })
      .click();
    await phone
      .getByRole('dialog', { name: 'Dee Dunn', exact: true })
      .getByRole('button', { name: /^Unavailable/ })
      .click();
    await phone
      .getByRole('dialog', { name: 'Unavailable', exact: true })
      .getByRole('button', { name: /^Every week/ })
      .click();
    await phone.getByRole('button', { name: 'Add every week' }).click();
    await phone
      .getByRole('dialog', { name: 'Add every week', exact: true })
      .getByLabel('Days', { exact: true })
      .selectOption('monday');
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(phone, { browserName, testInfo });
  });

  test('the time every week is listed once', async () => {
    await phone
      .getByRole('dialog', { name: 'Add every week', exact: true })
      .getByRole('button', { name: 'Save' })
      .dblclick();
    await fastForwardOnceApiIsIdle(phone, 0);
    await expect(phone.getByRole('dialog', { name: 'Every week', exact: true }).getByRole('listitem')).toHaveCount(1);
  });
});
