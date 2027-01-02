import { addDays } from '@rota-ready/shared';
import { expect, test, type Page } from '@playwright/test';
import { openJourneyPage, screenshotCloseUp, screenshotStep } from './journey-page';
import {
  addRole,
  addShift,
  addStaffMember,
  createVenue,
  logIn,
  setStaffMemberHours,
  setStaffMemberNote,
  signUpOwner,
  thisWeekShownTo,
  type Owner,
} from './seed';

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

  test('Save hours then saves both', async () => {
    await page.getByRole('button', { name: 'Save hours' }).click();
    await expect(page.getByRole('button', { name: /^Hours/ })).toHaveText('Hours30 target · 40 max');
  });
});

test.describe.serial('when somebody else changes only the note before the Owner saves', () => {
  test.beforeAll(async () => {
    const staffMemberId = await openHoursOf('Lee Park');
    await setStaffMemberNote(owner, { venueId, staffMemberId, note: 'No closes.' });
    await page.getByLabel('Target Hours (optional)').fill('30');
  });

  test('Save hours saves them', async () => {
    await page.getByRole('button', { name: 'Save hours' }).click();
    await expect(page.getByRole('button', { name: /^Hours/ })).toHaveText('Hours30 target · 45 max');
  });

  test('says nothing', async () => {
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
  });

  test('keeps their note', async () => {
    await expect(page.getByRole('button', { name: /^Note/ })).toHaveText('NoteNo closes.');
  });
});

test.describe.serial('when the Owner saves a note and then the hours', () => {
  let tries = 0;

  test.beforeAll(async () => {
    await openHoursOf('Ola Finch');
    await page.getByRole('button', { name: /^Note/ }).click();
    await page.getByLabel('Note (optional)').fill('No closes.');
    await page.getByRole('button', { name: 'Save note' }).click();
    await expect(page.getByRole('button', { name: /^Note/ })).toHaveAttribute('aria-expanded', 'false');
    await page.getByRole('button', { name: /^Hours/ }).click();
    await page.getByLabel('Target Hours (optional)').fill('30');
    await page.route('**/hours', async (route) => {
      tries += 1;
      await route.continue();
    });
  });

  test.afterAll(async () => {
    await page.unroute('**/hours');
  });

  test('Save hours saves them', async () => {
    await page.getByRole('button', { name: 'Save hours' }).click();
    await expect(page.getByRole('button', { name: /^Hours/ })).toHaveText('Hours30 target · 45 max');
  });

  test('saves at the first try', () => {
    expect(tries).toBe(1);
  });
});

test.describe.serial('when somebody else changes the note before each try to save', () => {
  let tries = 0;

  test.beforeAll(async () => {
    const staffMemberId = await openHoursOf('Ivy Stone');
    await page.getByLabel('Target Hours (optional)').fill('30');
    await page.route('**/hours', async (route) => {
      tries += 1;
      await setStaffMemberNote(owner, { venueId, staffMemberId, note: `Try ${tries}` });
      await route.continue();
    });
  });

  test.afterAll(async () => {
    await page.unroute('**/hours');
  });

  test("Save hours says they weren't saved", async () => {
    await page.getByRole('button', { name: 'Save hours' }).click();
    await expect(page.getByRole('alert').filter({ hasText: "These hours weren't saved." })).toBeVisible();
  });

  test('tries twice and no more', () => {
    expect(tries).toBe(2);
  });

  test('keeps what was typed', async () => {
    await expect(page.getByLabel('Target Hours (optional)')).toHaveValue('30');
  });
});

test.describe.serial('when somebody else changes the hours while the Owner is on the Rota', () => {
  test.beforeAll(async () => {
    const staffMemberId = await openHoursOf('Jo Marsh');
    await page.getByRole('tab', { name: 'Rota' }).click();
    await expect(page.getByRole('table', { name: 'Staff' })).toHaveCount(0);
    await setStaffMemberHours(owner, { venueId, staffMemberId, hours: { targetHours: 20, maximumHours: 25 } });
  });

  test('the Staff list shows the new hours', async () => {
    await page.getByRole('tab', { name: 'Staff' }).click();
    await expect(page.getByRole('button', { name: "edit Jo Marsh's hours" })).toHaveAccessibleName(
      "20 target · 25 max, edit Jo Marsh's hours",
    );
  });
});

test.describe.serial('when the Owner saves before the Staff list has answered', () => {
  let heldList: Awaited<ReturnType<typeof holdBackTheStaffList>>;

  test.beforeAll(async () => {
    await openHoursOf('Ava Reed');
    await page.getByRole('tab', { name: 'Rota' }).click();
    await expect(page.getByRole('table', { name: 'Staff' })).toHaveCount(0);
    heldList = await holdBackTheStaffList();
    await page.getByRole('tab', { name: 'Staff' }).click();
    await page.getByRole('button', { name: "edit Ava Reed's hours" }).click();
    await page.getByLabel('Target Hours (optional)').fill('30');
  });

  test.afterAll(async () => {
    await page.unroute('**/staff-members');
  });

  test('Save hours shows the new hours', async () => {
    await page.getByRole('button', { name: 'Save hours' }).click();
    await expect(page.getByRole('button', { name: /^Hours/ })).toHaveText('Hours30 target · 45 max');
  });

  test('the older answer leaves them', async () => {
    await heldList.letGo();
    await expect(page.getByRole('button', { name: /^Hours/ })).toHaveText('Hours30 target · 45 max');
  });
});

test.describe.serial('when the Owner saves the maximum somebody else has just saved', () => {
  test.beforeAll(async () => {
    const { id } = await addStaffMember(owner, venueId, {
      name: 'Max Byrne',
      roleId: chefId,
      email: 'max.byrne@example.com',
    });
    const hours = { targetHours: null, maximumHours: 45 };
    await setStaffMemberHours(owner, { venueId, staffMemberId: id, hours });
    const inTwoWeeks = addDays(await thisWeekShownTo(page, venueId), 14);
    await addShift(
      owner,
      { id: venueId, timeZone: 'Europe/London' },
      { staffMemberId: id, date: inTwoWeeks, startTime: '09:00', endTime: '17:00', roleId: chefId },
    );
    await page.goto(`/venues/${venueId}/rota/${inTwoWeeks}`);
    await expect(page.getByRole('button', { name: /09:00/ }).first()).toBeVisible();
    await page.getByRole('tab', { name: 'Staff' }).click();
    await page.getByRole('button', { name: "edit Max Byrne's hours" }).click();
    await setStaffMemberHours(owner, { venueId, staffMemberId: id, hours: { targetHours: null, maximumHours: 4 } });
    await page.getByLabel('Maximum Hours (optional)').fill('4');
    await page.getByRole('button', { name: 'Save hours' }).click();
    await expect(page.getByRole('button', { name: /^Hours/ })).toHaveText('Hours4 max');
  });

  test("that Week's Rota warns of the new maximum", async () => {
    await page.goBack();
    await expect(page.getByText('Max hours', { exact: true }).first()).toBeVisible();
  });
});

test.describe.serial('when the Owner opens Hours again while it is still closing', () => {
  test.beforeAll(async () => {
    await openHoursOf('Noor Vance');
    await page.addStyleTag({ content: '[data-slot="accordion-content"] { animation-duration: 3s !important; }' });
    await page.getByLabel('Target Hours (optional)').fill('30');
    await page.getByRole('button', { name: 'Save hours' }).click();
    await expect(page.getByRole('button', { name: /^Hours/ })).toHaveAttribute('aria-expanded', 'false');
    await page.getByRole('button', { name: /^Hours/ }).click();
    await page.getByLabel('Target Hours (optional)').fill('25');
  });

  test('Save hours saves again', async () => {
    await page.getByRole('button', { name: 'Save hours' }).click();
    await expect(page.getByRole('button', { name: /^Hours/ })).toHaveText('Hours25 target · 45 max');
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

async function holdBackTheStaffList() {
  const { promise: released, resolve: release } = Promise.withResolvers<boolean>();
  let isHeld = false;
  await page.route('**/staff-members', async (route) => {
    if (isHeld || route.request().method() !== 'GET') {
      await route.fallback();
      return;
    }
    isHeld = true;
    const response = await route.fetch();
    await released;
    await route.fulfill({ response });
  });
  return {
    async letGo() {
      const answered = page.waitForResponse('**/staff-members');
      release(true);
      await (await answered).finished();
      await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    },
  };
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
