import { expect, test, type Page } from '@playwright/test';
import { openJourneyPage, screenshotCloseUp, screenshotStep } from './journey-page';
import { addRole, addStaffMember, createVenue, logIn, setStaffMemberHours, signUpOwner, type Owner } from './seed';

const venueName = 'The Ledger';

let page: Page;
let owner: Owner;
let venueId: string;
let chefId: string;

test.beforeAll(async ({ browser, baseURL }) => {
  owner = await signUpOwner(baseURL);
  venueId = (await createVenue(owner, { name: venueName, timeZone: 'Europe/London' })).id;
  chefId = (await addRole(owner, { venueId, name: 'Chef' })).id;
  page = await openJourneyPage(browser);
  await logIn(page, owner, venueName);
});

test.afterEach(async ({ browserName }, testInfo) => {
  await screenshotStep(page, { browserName, testInfo });
});

test.afterAll(async () => {
  await page.close();
  await owner.api.dispose();
});

test.describe.serial('when Maximum Hours has a letter in it', () => {
  let buttonBefore: number;

  test.beforeAll(async () => {
    await openHoursOf('Sam Jones');
    await page.getByLabel('Maximum Hours (optional)').clear();
    await page.getByLabel('Maximum Hours (optional)').pressSequentially('e');
    buttonBefore = await saveHoursDownThePage();
  });

  test('Save hours refuses it with a message', async ({ browserName }, testInfo) => {
    await page.getByRole('button', { name: 'Save hours' }).click();
    await expect(page.getByLabel('Maximum Hours (optional)')).toHaveAccessibleDescription(
      /Enter hours from 0\.25 to 168, in quarter hours\./,
    );
    await screenshotCloseUp(page.getByRole('region', { name: 'Sam Jones' }), {
      name: 'letter-refused',
      browserName,
      testInfo,
    });
  });

  test('leaves Save hours where it was pressed', async () => {
    expect(await saveHoursDownThePage()).toEqual(buttonBefore);
  });

  test('keeps the saved maximum', async () => {
    await expect(page.getByRole('button', { name: /^Hours/ })).toHaveText('Hours35 target · 45 max');
  });
});

test.describe.serial('when somebody else changes the hours before the Owner saves', () => {
  test.beforeAll(async () => {
    const staffMemberId = await openHoursOf('Kit Lane');
    await setStaffMemberHours(owner, { venueId, staffMemberId, hours: { targetHours: 35, maximumHours: 40 } });
    await page.getByLabel('Target Hours (optional)').fill('30');
  });

  test('Save hours says what they changed', async ({ browserName }, testInfo) => {
    await page.getByRole('button', { name: 'Save hours' }).click();
    await expect(page.getByRole('alertdialog')).toContainText('Maximum Hours: 40 (was 45)');
    await screenshotCloseUp(page.getByRole('alertdialog'), { name: 'hours-changed', browserName, testInfo });
  });

  test('OK shows their maximum', async () => {
    await page.getByRole('alertdialog').getByRole('button', { name: 'OK' }).click();
    await expect(page.getByLabel('Maximum Hours (optional)')).toHaveValue('40');
  });

  test('keeps the typed target', async () => {
    await expect(page.getByLabel('Target Hours (optional)')).toHaveValue('30');
  });

  test('Save hours then saves both', async () => {
    await page.getByRole('button', { name: 'Save hours' }).click();
    await expect(page.getByRole('button', { name: /^Hours/ })).toHaveText('Hours30 target · 40 max');
  });
});

test.describe.serial('when somebody else changes the hours while the Owner is on the Rota', () => {
  test.beforeAll(async () => {
    const staffMemberId = await openHoursOf('Jo Marsh');
    await page.getByRole('tab', { name: 'Rota' }).click();
    await expect(page).toHaveURL(/\/rota\//);
    await setStaffMemberHours(owner, { venueId, staffMemberId, hours: { targetHours: 20, maximumHours: 25 } });
  });

  test('the Staff list shows the new hours', async () => {
    await page.getByRole('tab', { name: 'Staff' }).click();
    await expect(page.getByRole('button', { name: "edit Jo Marsh's hours" })).toHaveAccessibleName(
      "20 target · 25 max, edit Jo Marsh's hours",
    );
  });
});

test.describe.serial('when saving the hours gets no answer', () => {
  let buttonBefore: number;

  test.beforeAll(async () => {
    await openHoursOf('Ria Holt');
    await page.getByLabel('Target Hours (optional)').fill('30');
    buttonBefore = await saveHoursDownThePage();
    await page.route('**/hours', (route) => route.abort('failed'));
  });

  test.afterAll(async () => {
    await page.unroute('**/hours');
  });

  test("Save hours says they weren't saved", async ({ browserName }, testInfo) => {
    await page.getByRole('button', { name: 'Save hours' }).click();
    await expect(page.getByRole('alert').filter({ hasText: "These hours weren't saved." })).toBeVisible();
    await screenshotCloseUp(page.getByRole('region', { name: 'Ria Holt' }), {
      name: 'not-saved',
      browserName,
      testInfo,
    });
  });

  test('keeps what was typed', async () => {
    await expect(page.getByLabel('Target Hours (optional)')).toHaveValue('30');
  });

  test('leaves Save hours where it was pressed', async () => {
    expect(await saveHoursDownThePage()).toEqual(buttonBefore);
  });
});

function saveHoursDownThePage() {
  return page
    .getByRole('button', { name: 'Save hours' })
    .evaluate((button) => Math.round(button.getBoundingClientRect().top + window.scrollY));
}

async function openHoursOf(name: string) {
  const { id } = await addStaffMember(owner, venueId, {
    name,
    roleId: chefId,
    email: `${name.replaceAll(' ', '.')}@example.com`,
  });
  await setStaffMemberHours(owner, { venueId, staffMemberId: id, hours: { targetHours: 35, maximumHours: 45 } });
  await page.goto(`/venues/${venueId}/staff`);
  await page.getByRole('button', { name: `edit ${name}'s hours` }).click();
  await expect(page.getByLabel('Target Hours (optional)')).toHaveValue('35');
  return id;
}
