import { apiErrorCode } from '@rota-ready/shared';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { openPageIn, phoneOptions, screenshotStep } from './journey-page';
import { addRole, addStaffMember, createVenue, logIn, setStaffMemberHours, signUpOwner, type Owner } from './seed';

const venueName = 'The Ledger Arms';

let context: BrowserContext;
let page: Page;
let owner: Owner;
let venueId: string;
let chefId: string;

test.beforeAll(async ({ browser, baseURL }) => {
  owner = await signUpOwner(baseURL);
  venueId = (await createVenue(owner, { name: venueName, timeZone: 'Europe/London' })).id;
  chefId = (await addRole(owner, { venueId, name: 'Chef' })).id;
  context = await browser.newContext(phoneOptions(browser));
  page = await openPageIn(context);
  await logIn(page, owner, venueName);
});

test.afterEach(async ({ browserName }, testInfo) => {
  await screenshotStep(page, { browserName, testInfo });
});

test.afterAll(async () => {
  await context.close();
  await owner.api.dispose();
});

test.describe.serial('when Maximum Hours has a letter in it', () => {
  let buttonBefore: unknown;

  test.beforeAll(async () => {
    await openHoursOf('Sam Jones');
    await page.getByLabel('Maximum Hours (optional)').clear();
    await page.getByLabel('Maximum Hours (optional)').pressSequentially('e');
    buttonBefore = await page.getByRole('button', { name: 'Save' }).boundingBox();
  });

  test('Save refuses it with a message', async () => {
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByLabel('Maximum Hours (optional)')).toHaveAccessibleDescription(
      /Enter hours from 0\.25 to 168, in quarter hours\./,
    );
  });

  test('leaves Save where it was pressed', async () => {
    expect(await page.getByRole('button', { name: 'Save' }).boundingBox()).toEqual(buttonBefore);
  });
});

test.describe.serial('when Maximum Hours is emptied', () => {
  test.beforeAll(async () => {
    await openHoursOf('Una Vale');
    await page.getByLabel('Maximum Hours (optional)').clear();
  });

  test('Save keeps only the target', async () => {
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByRole('dialog', { name: 'Una Vale' }).getByRole('button', { name: /^Hours/ })).toContainText(
      '35 target hours',
    );
  });
});

test.describe.serial('when somebody else changes the hours before the Owner saves', () => {
  test.beforeAll(async () => {
    const staffMemberId = await openHoursOf('Kit Lane');
    await setStaffMemberHours(owner, { venueId, staffMemberId, hours: { targetHours: 35, maximumHours: 40 } });
    await page.getByLabel('Target Hours (optional)').fill('30');
  });

  test('Save says what they changed', async () => {
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByRole('alertdialog')).toContainText('Maximum Hours: 40 (was 45)');
  });

  test('the message leaves out the hours nobody changed', async () => {
    await expect(page.getByRole('alertdialog')).not.toContainText('Target Hours');
  });

  test('OK shows their maximum', async () => {
    await page.getByRole('alertdialog').getByRole('button', { name: 'OK' }).click();
    await expect(page.getByLabel('Maximum Hours (optional)')).toHaveValue('40');
  });

  test('keeps the typed target', async () => {
    await expect(page.getByLabel('Target Hours (optional)')).toHaveValue('30');
  });
});

test.describe.serial('when somebody else changes the hours while the Owner is on the Rota', () => {
  test.beforeAll(async () => {
    const staffMemberId = await addWithHours('Jo Marsh');
    await page.goto(`/venues/${venueId}/staff`);
    await expect(page.getByRole('button', { name: /Jo Marsh/ })).toContainText('35 target, 45 max hours');
    await page.getByRole('tab', { name: 'Rota' }).click();
    await expect(page.getByRole('list', { name: 'Staff' })).toHaveCount(0);
    await setStaffMemberHours(owner, { venueId, staffMemberId, hours: { targetHours: 20, maximumHours: 25 } });
  });

  test('the Staff list shows the new hours', async () => {
    await page.getByRole('tab', { name: 'Staff' }).click();
    await expect(page.getByRole('button', { name: /Jo Marsh/ })).toContainText('20 target, 25 max hours');
  });
});

test.describe.serial('when saving the hours gets no answer', () => {
  test.beforeAll(async () => {
    await openHoursOf('Ria Holt');
    await page.getByLabel('Target Hours (optional)').fill('30');
    await page.route('**/hours', (route) => route.abort('failed'));
  });

  test.afterAll(async () => {
    await page.unroute('**/hours');
  });

  test("Save says they weren't saved", async () => {
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByRole('alert').filter({ hasText: "These hours weren't saved." })).toBeInViewport();
  });

  test('keeps what was typed', async () => {
    await expect(page.getByLabel('Target Hours (optional)')).toHaveValue('30');
  });
});

test.describe.serial('when the server fails to save the hours', () => {
  let buttonBefore: unknown;

  test.beforeAll(async () => {
    await openHoursOf('Ned Frost');
    await page.getByLabel('Target Hours (optional)').fill('30');
    buttonBefore = await page.getByRole('button', { name: 'Save' }).boundingBox();
    await page.route('**/hours', (route) =>
      route.fulfill({ status: 500, json: { code: apiErrorCode.internal_error } }),
    );
  });

  test.afterAll(async () => {
    await page.unroute('**/hours');
  });

  test("Save says they weren't saved", async () => {
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByRole('alert').filter({ hasText: "These hours weren't saved." })).toBeInViewport();
  });

  test('leaves Save where it was pressed', async () => {
    expect(await page.getByRole('button', { name: 'Save' }).boundingBox()).toEqual(buttonBefore);
  });
});

async function addWithHours(name: string) {
  const { id } = await addStaffMember(owner, venueId, {
    name,
    roleId: chefId,
    email: `${name.replaceAll(' ', '.')}@example.com`,
  });
  await setStaffMemberHours(owner, { venueId, staffMemberId: id, hours: { targetHours: 35, maximumHours: 45 } });
  return id;
}

async function openHoursOf(name: string) {
  const id = await addWithHours(name);
  await page.goto(`/venues/${venueId}/staff`);
  await page.getByRole('button', { name: new RegExp(name) }).click();
  await page
    .getByRole('dialog', { name })
    .getByRole('button', { name: /^Hours/ })
    .click();
  await expect(page.getByLabel('Target Hours (optional)')).toHaveValue('35');
  return id;
}
