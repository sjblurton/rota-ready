import { expect, test, type Page } from '@playwright/test';
import { addDays, formatLocalDate, type Shift } from '@rota-ready/shared';
import { openJourneyPage, screenshotStep } from './journey-page';
import {
  addRole,
  addShift,
  addStaffMember,
  archiveRole,
  changeShift,
  createVenue,
  deleteShift,
  logIn,
  setStaffMemberRoles,
  signUpOwner,
  type Owner,
} from './seed';

const timeZone = 'Europe/London';

let page: Page;
let owner: Owner;
let venueId: string;
let floorRoleId: string;
let samId: string;
let thisWeek: string;
let weeksUsed = 0;

test.beforeAll(async ({ browser, baseURL }) => {
  owner = await signUpOwner(baseURL);
  venueId = (await createVenue(owner, { name: 'The Rose & Crown', timeZone })).id;
  floorRoleId = (await addRole(owner, { venueId, name: 'Floor' })).id;
  samId = (await addStaffMember(owner, venueId, { name: 'Sam Jones', roleId: floorRoleId })).id;
  page = await openJourneyPage(browser);
  await logIn(page, owner, 'The Rose & Crown');
  await page.getByRole('tab', { name: 'Rota' }).click();
  await page.waitForURL(/\/rota\/\d{4}-\d{2}-\d{2}$/);
  thisWeek = page.url().slice(-10);
});

test.afterEach(async ({ browserName }, testInfo) => {
  await screenshotStep(page, { browserName, testInfo });
});

test.afterAll(async () => {
  await page.close();
  await owner.api.dispose();
});

const editDialog = () => page.getByRole('dialog', { name: 'Edit Shift' });
const changedDialog = () => page.getByRole('alertdialog', { name: 'Someone else changed this Shift' });
const saveButton = () => editDialog().getByRole('button', { name: 'Save changes' });

async function openNewShift({ notes = '', otherRoleIds = [] }: { notes?: string; otherRoleIds?: string[] } = {}) {
  weeksUsed += 1;
  const week = addDays(thisWeek, 7 * (weeksUsed + 1));
  const friday = addDays(week, 4);
  if (otherRoleIds.length > 0) {
    await setStaffMemberRoles(owner, {
      venueId,
      staffMemberId: samId,
      roles: { roleIds: [floorRoleId, ...otherRoleIds], usualRoleId: floorRoleId },
    });
  }
  const shift = await addShift(
    owner,
    { id: venueId, timeZone },
    { staffMemberId: samId, date: friday, startTime: '12:00', endTime: '16:00', notes },
  );
  await page.unrouteAll({ behavior: 'ignoreErrors' });
  await page.goto(`/venues/${venueId}/rota/${week}`);
  const shiftButton = (times: string) =>
    page.getByRole('button', { name: `Edit Sam Jones's Shift on ${formatLocalDate(friday)}, ${times}` });
  const cell = page
    .getByRole('table', { name: 'Rota' })
    .getByRole('row', { name: 'Sam Jones' })
    .getByRole('cell')
    .nth(5);
  await shiftButton('12:00–16:00').click();
  return { week, day: formatLocalDate(friday), shift, shiftButton, cell };
}

type OpenedShift = Awaited<ReturnType<typeof openNewShift>>;

async function typeNotesWhileSomeoneElseSaves(shift: Shift, theirChanges: { endsAt?: string; notes: string }) {
  await editDialog().getByLabel('Notes (optional)').fill('Mine');
  await changeShift(owner, { venueId, shift, changes: theirChanges });
}

async function askToDeleteWhileSomeoneElseSaves(shift: Shift, theirChanges: { notes: string }) {
  await editDialog().getByRole('button', { name: 'Delete Shift' }).click();
  await changeShift(owner, { venueId, shift, changes: theirChanges });
}

const confirmDeleteButton = () => page.getByRole('alertdialog').getByRole('button', { name: 'Delete', exact: true });
const chooseOk = () => page.getByRole('alertdialog').getByRole('button', { name: 'OK' }).click();

const anHourLater = (isoTime: string) => new Date(Date.parse(isoTime) + 60 * 60 * 1000).toISOString();

async function holdBack(isHeld: (method: string, pathname: string) => boolean) {
  const held = Promise.withResolvers<unknown>();
  await page.route(
    () => true,
    async (route) => {
      if (isHeld(route.request().method(), new URL(route.request().url()).pathname)) {
        await held.promise;
      }
      await route.continue();
    },
  );
  return () => held.resolve(undefined);
}

const isShiftSave = (method: string, pathname: string) => method === 'PATCH' && pathname.includes('/shifts/');
const rotaLookupOf = (week: string) => (method: string, pathname: string) =>
  method === 'GET' && pathname.endsWith(`/rotas/${week}`);

const refused = (method: string) =>
  page.waitForResponse((response) => response.request().method() === method && response.status() === 409);

test.describe.serial('when someone else changes the Shift before the Owner saves', () => {
  let opened: OpenedShift;

  test.beforeAll(async () => {
    opened = await openNewShift();
    const { shift } = opened;
    await typeNotesWhileSomeoneElseSaves(shift, { endsAt: anHourLater(shift.endsAt), notes: 'Theirs' });
  });

  test("Save says what they changed, and that the Owner's change wasn't saved", async () => {
    await saveButton().click();
    await expect(changedDialog()).toBeVisible();
    await expect
      .soft(changedDialog())
      .toContainText(`When: ${opened.day}, 12:00–17:00 (was ${opened.day}, 12:00–16:00)`);
    await expect.soft(changedDialog()).toContainText('Notes: Theirs (was no notes)');
    await expect.soft(changedDialog()).toContainText("Your change wasn't saved.");
    await expect.soft(changedDialog().getByRole('button')).toHaveText(['OK']);
  });

  test('OK closes both dialogs and shows their version', async () => {
    await chooseOk();
    await expect(page.getByRole('alertdialog')).toBeHidden();
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(opened.cell).toHaveText('12:00–17:00Theirs');
  });

  test('opening it again and saving works', async () => {
    await opened.shiftButton('12:00–17:00').click();
    await editDialog().getByLabel('Notes (optional)').fill('Mine again');
    await saveButton().click();
    await expect(editDialog()).toBeHidden();
    await expect(opened.cell).toHaveText('12:00–17:00Mine again');
  });
});

test.describe.serial('when someone else changes the Shift before the Owner confirms Delete', () => {
  let opened: OpenedShift;

  test.beforeAll(async () => {
    opened = await openNewShift({ notes: 'First' });
    await askToDeleteWhileSomeoneElseSaves(opened.shift, { notes: 'Changed again' });
  });

  test("Delete says what they changed, and that the Shift wasn't deleted", async () => {
    await confirmDeleteButton().click();
    await expect(changedDialog()).toBeVisible();
    await expect.soft(changedDialog()).toContainText('Notes: Changed again (was First)');
    await expect.soft(changedDialog()).toContainText("The Shift wasn't deleted.");
    await expect.soft(changedDialog().getByRole('button')).toHaveText(['OK']);
  });

  test('OK closes both dialogs, keeps the Shift and puts focus back on it', async () => {
    await chooseOk();
    await expect(page.getByRole('alertdialog')).toBeHidden();
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect.soft(opened.cell).toHaveText('12:00–16:00Changed again');
    await expect.soft(opened.shiftButton('12:00–16:00')).toBeFocused();
  });

  test('opening it again and deleting it works', async () => {
    await opened.shiftButton('12:00–16:00').click();
    await editDialog().getByRole('button', { name: 'Delete Shift' }).click();
    await confirmDeleteButton().click();
    await expect(page.getByRole('alertdialog')).toBeHidden();
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(opened.cell).toHaveText('');
  });
});

test.describe.serial('when someone else deletes the Shift before the Owner saves', () => {
  let opened: OpenedShift;

  test.beforeAll(async () => {
    opened = await openNewShift();
    await deleteShift(owner, { venueId, shift: opened.shift });
  });

  test('Save says it was already deleted, closes the dialog and clears the Rota', async () => {
    await saveButton().click();
    await expect(page.getByText('This Shift has already been deleted. It is gone from the Rota.')).toBeVisible();
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(opened.cell).toHaveText('');
  });
});

test.describe.serial('when the Owner leaves the changed dialog with Escape', () => {
  let opened: OpenedShift;

  test.beforeAll(async () => {
    opened = await openNewShift();
    await typeNotesWhileSomeoneElseSaves(opened.shift, { notes: 'Theirs' });
  });

  test('Save shows the changed dialog', async () => {
    await saveButton().click();
    await expect(changedDialog()).toBeVisible();
  });

  test('Escape does the same as OK', async () => {
    await page.keyboard.press('Escape');
    await expect(page.getByRole('alertdialog')).toBeHidden();
    await expect(editDialog()).toBeHidden();
    await expect(opened.cell).toHaveText('12:00–16:00Theirs');
  });
});

test.describe.serial('when a save that will be refused is slow', () => {
  let opened: OpenedShift;
  let letTheSaveThrough: () => void;

  test.beforeAll(async () => {
    opened = await openNewShift();
    letTheSaveThrough = await holdBack(isShiftSave);
    await typeNotesWhileSomeoneElseSaves(opened.shift, { notes: 'Theirs' });
  });

  test('Save turns Cancel off while it is on its way', async () => {
    await saveButton().click();
    await expect(editDialog().getByRole('button', { name: 'Cancel' })).toBeDisabled();
  });

  test('Escape keeps Edit Shift open', async () => {
    await page.keyboard.press('Escape');
    await expect.soft(editDialog().getByRole('button', { name: 'Cancel' })).toBeDisabled();
    await expect.soft(editDialog()).toHaveAttribute('data-state', 'open');
  });

  test('the refusal then says they saved it while it was open', async () => {
    letTheSaveThrough();
    await expect(page.getByRole('alertdialog')).toContainText(
      "They saved it while you had it open. This is what is different now. Your change wasn't saved.",
    );
  });

  test('OK closes Edit Shift and shows their version', async () => {
    await chooseOk();
    await expect(editDialog()).toBeHidden();
    await expect(opened.cell).toHaveText('12:00–16:00Theirs');
  });
});

test.describe.serial("when looking up the other person's version after a refused save is slow", () => {
  let letTheLookupThrough: () => void;

  test.beforeAll(async () => {
    const { shift, week } = await openNewShift();
    letTheLookupThrough = await holdBack(rotaLookupOf(week));
    await typeNotesWhileSomeoneElseSaves(shift, { notes: 'Theirs' });
  });

  test('Save stays off after the refusal', async () => {
    const refusal = refused('PATCH');
    await saveButton().click();
    await refusal;
    await expect(saveButton()).toBeDisabled();
  });

  test('the look-up then says someone else changed the Shift', async () => {
    letTheLookupThrough();
    await expect(changedDialog()).toBeVisible();
  });
});

test.describe.serial("when looking up the other person's version after a refused delete is slow", () => {
  let letTheLookupThrough: () => void;

  test.beforeAll(async () => {
    const { shift, week } = await openNewShift();
    letTheLookupThrough = await holdBack(rotaLookupOf(week));
    await askToDeleteWhileSomeoneElseSaves(shift, { notes: 'Theirs' });
  });

  test('the confirmation stays open with Delete off after the refusal', async () => {
    const refusal = refused('DELETE');
    await confirmDeleteButton().click();
    await refusal;
    await expect(confirmDeleteButton()).toBeDisabled();
  });

  test('the look-up then says someone else changed the Shift', async () => {
    letTheLookupThrough();
    await expect(changedDialog()).toBeVisible();
  });
});

async function failTheNextRotaLookupOf(week: string) {
  let isLookupLost = true;
  await page.route(
    (url) => url.pathname.endsWith(`/rotas/${week}`),
    (route) => {
      if (isLookupLost && route.request().method() === 'GET') {
        isLookupLost = false;
        return route.abort();
      }
      return route.continue();
    },
  );
}

test.describe.serial("when looking up the other person's version fails after a refused save", () => {
  let opened: OpenedShift;

  test.beforeAll(async () => {
    opened = await openNewShift();
    await failTheNextRotaLookupOf(opened.week);
    await typeNotesWhileSomeoneElseSaves(opened.shift, { notes: 'Theirs' });
  });

  test('Save still says someone else changed the Shift', async () => {
    await saveButton().click();
    await expect(page.getByText('Someone else changed this Shift while you had it open.')).toBeVisible();
  });

  test('discarding the change shows the Rota refreshed with their version', async () => {
    await editDialog().getByRole('button', { name: 'Cancel' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Discard changes' }).click();
    await expect(opened.cell).toHaveText('12:00–16:00Theirs');
  });
});

async function loseTheNextSaveAnswer() {
  let isAnswerLost = false;
  await page.route(
    (url) => url.pathname.includes('/shifts/'),
    async (route) => {
      if (!isAnswerLost && route.request().method() === 'PATCH') {
        isAnswerLost = true;
        await route.fetch();
        await route.abort();
        return;
      }
      await route.continue();
    },
  );
  return () => isAnswerLost;
}

test.describe.serial('when the answer to a save that went through is lost', () => {
  let opened: OpenedShift;
  let wasAnswerLost: () => boolean;

  test.beforeAll(async () => {
    opened = await openNewShift();
    await editDialog().getByLabel('Notes (optional)').fill('Mine');
    wasAnswerLost = await loseTheNextSaveAnswer();
  });

  test('Save comes back on so the Owner can retry', async () => {
    await saveButton().click();
    await expect.poll(() => wasAnswerLost()).toBe(true);
    await expect(saveButton()).toBeEnabled();
  });

  test('saving again closes Edit Shift as saved', async () => {
    await saveButton().click();
    await expect(editDialog()).toBeHidden();
    await expect(page.getByRole('alertdialog')).toBeHidden();
    await expect(opened.cell).toHaveText('12:00–16:00Mine');
  });
});

test.describe.serial('when the chosen Role is archived before the Owner saves', () => {
  test.beforeAll(async () => {
    const temporary = await addRole(owner, { venueId, name: 'Temporary' });
    await openNewShift({ otherRoleIds: [temporary.id] });
    await editDialog().getByLabel('Role', { exact: true }).selectOption({ label: 'Temporary' });
    await archiveRole(owner, { venueId, roleId: temporary.id });
  });

  test("Save says it couldn't find something, not that the Shift was deleted", async () => {
    await saveButton().click();
    await expect(page.getByText("We couldn't find what you were looking for.")).toBeVisible();
    await expect.soft(page.getByText('This Shift has already been deleted')).toHaveCount(0);
    await expect.soft(editDialog()).toBeVisible();
  });
});
