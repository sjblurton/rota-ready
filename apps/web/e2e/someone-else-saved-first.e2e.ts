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
  await page.unrouteAll({ behavior: 'ignoreErrors' });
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
  await page.goto(`/venues/${venueId}/rota/${week}`);
  const shiftButton = (times: string) =>
    page.getByRole('button', { name: `Edit Sam Jones's Shift on ${formatLocalDate(friday)}, ${times}` });
  const cell = page
    .getByRole('table', { name: 'Rota' })
    .getByRole('row', { name: 'Sam Jones' })
    .getByRole('cell')
    .nth(5);
  await shiftButton('12:00–16:00').click();
  return { day: formatLocalDate(friday), shift, shiftButton, cell };
}

async function saveAfterSomeoneElse(shift: Shift, theirChanges: { endsAt?: string; notes: string }) {
  await editDialog().getByLabel('Notes (optional)').fill('Mine');
  await changeShift(owner, { venueId, shift, changes: theirChanges });
  await saveButton().click();
}

async function deleteAfterSomeoneElse(shift: Shift, theirChanges: { notes: string }) {
  await editDialog().getByRole('button', { name: 'Delete Shift' }).click();
  await changeShift(owner, { venueId, shift, changes: theirChanges });
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete', exact: true }).click();
}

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
const isRotaLookup = (method: string, pathname: string) => method === 'GET' && /\/rotas\/[\d-]+$/.test(pathname);

const refused = (method: string) =>
  page.waitForResponse((response) => response.request().method() === method && response.status() === 409);

test.describe('when someone else changed the Shift before the Owner saves', () => {
  let day: string;

  test.beforeEach(async () => {
    const opened = await openNewShift();
    day = opened.day;
    await saveAfterSomeoneElse(opened.shift, { endsAt: anHourLater(opened.shift.endsAt), notes: 'Theirs' });
  });

  test("says what changed, and that the Owner's change wasn't saved", async () => {
    await expect(changedDialog()).toBeVisible();
    await expect.soft(changedDialog()).toContainText(`When: ${day}, 12:00–17:00 (was ${day}, 12:00–16:00)`);
    await expect.soft(changedDialog()).toContainText('Notes: Theirs (was no notes)');
    await expect.soft(changedDialog()).toContainText("Your change wasn't saved.");
    await expect.soft(changedDialog().getByRole('button')).toHaveText(['OK']);
  });
});

test.describe('when the Owner chooses OK after a refused save', () => {
  let cell: Awaited<ReturnType<typeof openNewShift>>['cell'];

  test.beforeEach(async () => {
    const opened = await openNewShift();
    cell = opened.cell;
    await saveAfterSomeoneElse(opened.shift, { endsAt: anHourLater(opened.shift.endsAt), notes: 'Theirs' });
    await changedDialog().getByRole('button', { name: 'OK' }).click();
  });

  test("closes both dialogs and shows the other person's version", async () => {
    await expect(page.getByRole('alertdialog')).toBeHidden();
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(cell).toHaveText('12:00–17:00Theirs');
  });
});

test.describe('when the Owner opens the Shift again after a refused save and redoes the change', () => {
  let cell: Awaited<ReturnType<typeof openNewShift>>['cell'];

  test.beforeEach(async () => {
    const opened = await openNewShift();
    cell = opened.cell;
    await saveAfterSomeoneElse(opened.shift, { endsAt: anHourLater(opened.shift.endsAt), notes: 'Theirs' });
    await changedDialog().getByRole('button', { name: 'OK' }).click();
    await opened.shiftButton('12:00–17:00').click();
    await editDialog().getByLabel('Notes (optional)').fill('Mine again');
    await saveButton().click();
  });

  test('saves the change', async () => {
    await expect(editDialog()).toBeHidden();
    await expect(cell).toHaveText('12:00–17:00Mine again');
  });
});

test.describe('when someone else changed the Shift before the Owner confirms Delete', () => {
  test.beforeEach(async () => {
    const { shift } = await openNewShift({ notes: 'First' });
    await deleteAfterSomeoneElse(shift, { notes: 'Changed again' });
  });

  test("says what changed, and that the Shift wasn't deleted", async () => {
    await expect(changedDialog()).toBeVisible();
    await expect.soft(changedDialog()).toContainText('Notes: Changed again (was First)');
    await expect.soft(changedDialog()).toContainText("The Shift wasn't deleted.");
    await expect.soft(changedDialog().getByRole('button')).toHaveText(['OK']);
  });
});

test.describe('when the Owner chooses OK after a refused delete', () => {
  let opened: Awaited<ReturnType<typeof openNewShift>>;

  test.beforeEach(async () => {
    opened = await openNewShift();
    await deleteAfterSomeoneElse(opened.shift, { notes: 'Theirs' });
    await changedDialog().getByRole('button', { name: 'OK' }).click();
  });

  test('closes both dialogs, keeps the Shift and puts focus back on it', async () => {
    await expect(page.getByRole('alertdialog')).toBeHidden();
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect.soft(opened.cell).toHaveText('12:00–16:00Theirs');
    await expect.soft(opened.shiftButton('12:00–16:00')).toBeFocused();
  });
});

test.describe('when the Owner opens the Shift again after a refused delete and deletes it', () => {
  let cell: Awaited<ReturnType<typeof openNewShift>>['cell'];

  test.beforeEach(async () => {
    const opened = await openNewShift();
    cell = opened.cell;
    await deleteAfterSomeoneElse(opened.shift, { notes: 'Theirs' });
    await changedDialog().getByRole('button', { name: 'OK' }).click();
    await opened.shiftButton('12:00–16:00').click();
    await editDialog().getByRole('button', { name: 'Delete Shift' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Delete', exact: true }).click();
  });

  test('deletes the Shift', async () => {
    await expect(page.getByRole('alertdialog')).toBeHidden();
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(cell).toHaveText('');
  });
});

test.describe('when someone else deleted the Shift before the Owner saves', () => {
  let cell: Awaited<ReturnType<typeof openNewShift>>['cell'];

  test.beforeEach(async () => {
    const opened = await openNewShift();
    cell = opened.cell;
    await deleteShift(owner, { venueId, shift: opened.shift });
    await saveButton().click();
  });

  test('says it was already deleted, closes the dialog and clears the Rota', async () => {
    await expect(page.getByText('This Shift has already been deleted. It is gone from the Rota.')).toBeVisible();
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(cell).toHaveText('');
  });
});

test.describe('when the Owner presses Escape on the changed dialog', () => {
  let cell: Awaited<ReturnType<typeof openNewShift>>['cell'];

  test.beforeEach(async () => {
    const opened = await openNewShift();
    cell = opened.cell;
    await saveAfterSomeoneElse(opened.shift, { notes: 'Theirs' });
    await expect(changedDialog()).toBeVisible();
    await page.keyboard.press('Escape');
  });

  test('does the same as OK', async () => {
    await expect(page.getByRole('alertdialog')).toBeHidden();
    await expect(editDialog()).toBeHidden();
    await expect(cell).toHaveText('12:00–16:00Theirs');
  });
});

test.describe('when the Owner presses Escape while a save that will be refused is on its way', () => {
  test.beforeEach(async () => {
    const { shift } = await openNewShift();
    await holdBack(isShiftSave);
    await saveAfterSomeoneElse(shift, { notes: 'Theirs' });
    await expect(editDialog().getByRole('button', { name: 'Cancel' })).toBeDisabled();
    await page.keyboard.press('Escape');
  });

  test('keeps Edit Shift open, with Cancel off', async () => {
    await expect.soft(editDialog().getByRole('button', { name: 'Cancel' })).toBeDisabled();
    await expect.soft(editDialog()).toHaveAttribute('data-state', 'open');
  });
});

test.describe('when the refusal comes back after the Owner pressed Escape', () => {
  test.beforeEach(async () => {
    const { shift } = await openNewShift();
    const release = await holdBack(isShiftSave);
    await saveAfterSomeoneElse(shift, { notes: 'Theirs' });
    await page.keyboard.press('Escape');
    release();
  });

  test('says someone else saved it while it was open', async () => {
    await expect(page.getByRole('alertdialog')).toContainText(
      "They saved it while you had it open. This is what is different now. Your change wasn't saved.",
    );
  });
});

test.describe('when the Owner chooses OK on a refusal that came back late', () => {
  let cell: Awaited<ReturnType<typeof openNewShift>>['cell'];

  test.beforeEach(async () => {
    const opened = await openNewShift();
    cell = opened.cell;
    const release = await holdBack(isShiftSave);
    await saveAfterSomeoneElse(opened.shift, { notes: 'Theirs' });
    await page.keyboard.press('Escape');
    release();
    await page.getByRole('alertdialog').getByRole('button', { name: 'OK' }).click();
  });

  test("closes Edit Shift and shows the other person's version", async () => {
    await expect(editDialog()).toBeHidden();
    await expect(cell).toHaveText('12:00–16:00Theirs');
  });
});

test.describe("when a refused save is still looking up the other person's version", () => {
  test.beforeEach(async () => {
    const { shift } = await openNewShift();
    await holdBack(isRotaLookup);
    const refusal = refused('PATCH');
    await saveAfterSomeoneElse(shift, { notes: 'Theirs' });
    await refusal;
  });

  test('keeps Save changes off', async () => {
    await expect(saveButton()).toBeDisabled();
  });
});

test.describe('when the look-up after a refused save answers', () => {
  test.beforeEach(async () => {
    const { shift } = await openNewShift();
    const release = await holdBack(isRotaLookup);
    const refusal = refused('PATCH');
    await saveAfterSomeoneElse(shift, { notes: 'Theirs' });
    await refusal;
    release();
  });

  test('says someone else changed the Shift', async () => {
    await expect(changedDialog()).toBeVisible();
  });
});

test.describe("when a refused delete is still looking up the other person's version", () => {
  test.beforeEach(async () => {
    const { shift } = await openNewShift();
    await holdBack(isRotaLookup);
    const refusal = refused('DELETE');
    await deleteAfterSomeoneElse(shift, { notes: 'Theirs' });
    await refusal;
  });

  test('keeps the confirmation open with Delete off', async () => {
    await expect(page.getByRole('alertdialog').getByRole('button', { name: 'Delete', exact: true })).toBeDisabled();
  });
});

test.describe('when the look-up after a refused delete answers', () => {
  test.beforeEach(async () => {
    const { shift } = await openNewShift();
    const release = await holdBack(isRotaLookup);
    const refusal = refused('DELETE');
    await deleteAfterSomeoneElse(shift, { notes: 'Theirs' });
    await refusal;
    release();
  });

  test('says someone else changed the Shift', async () => {
    await expect(changedDialog()).toBeVisible();
  });
});

async function failTheNextRotaLookup() {
  let isLookupLost = true;
  await page.route(
    (url) => /\/rotas\/[\d-]+$/.test(url.pathname),
    (route) => {
      if (isLookupLost && route.request().method() === 'GET') {
        isLookupLost = false;
        return route.abort();
      }
      return route.continue();
    },
  );
}

test.describe('when looking up the new version fails after a refused save', () => {
  test.beforeEach(async () => {
    const { shift } = await openNewShift();
    await failTheNextRotaLookup();
    await saveAfterSomeoneElse(shift, { notes: 'Theirs' });
  });

  test('still says someone else changed the Shift', async () => {
    await expect(page.getByText('Someone else changed this Shift while you had it open.')).toBeVisible();
  });
});

test.describe('when the Owner discards their change after that failed look-up', () => {
  let cell: Awaited<ReturnType<typeof openNewShift>>['cell'];

  test.beforeEach(async () => {
    const opened = await openNewShift();
    cell = opened.cell;
    await failTheNextRotaLookup();
    await saveAfterSomeoneElse(opened.shift, { notes: 'Theirs' });
    await expect(page.getByText('Someone else changed this Shift while you had it open.')).toBeVisible();
    await editDialog().getByRole('button', { name: 'Cancel' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Discard changes' }).click();
  });

  test('has refreshed the Rota with their version', async () => {
    await expect(cell).toHaveText('12:00–16:00Theirs');
  });
});

test.describe('when a retry finds the first save already went through', () => {
  let cell: Awaited<ReturnType<typeof openNewShift>>['cell'];

  test.beforeEach(async () => {
    cell = (await openNewShift()).cell;
    await editDialog().getByLabel('Notes (optional)').fill('Mine');
    let isResponseLost = true;
    await page.route(
      (url) => url.pathname.includes('/shifts/'),
      async (route) => {
        if (isResponseLost && route.request().method() === 'PATCH') {
          isResponseLost = false;
          await route.fetch();
          await route.abort();
          return;
        }
        await route.continue();
      },
    );
    await saveButton().click();
    await expect.poll(() => isResponseLost).toBe(false);
    await expect(saveButton()).toBeEnabled();
    await saveButton().click();
  });

  test('closes Edit Shift as saved', async () => {
    await expect(editDialog()).toBeHidden();
    await expect(page.getByRole('alertdialog')).toBeHidden();
    await expect(cell).toHaveText('12:00–16:00Mine');
  });
});

test.describe('when the chosen Role was archived before the Owner saves', () => {
  test.beforeEach(async () => {
    const temporary = await addRole(owner, { venueId, name: 'Temporary' });
    await openNewShift({ otherRoleIds: [temporary.id] });
    await editDialog().getByLabel('Role', { exact: true }).selectOption({ label: 'Temporary' });
    await archiveRole(owner, { venueId, roleId: temporary.id });
    await saveButton().click();
  });

  test("says it couldn't find something, not that the Shift was deleted", async () => {
    await expect(page.getByText("We couldn't find what you were looking for.")).toBeVisible();
    await expect.soft(page.getByText('This Shift has already been deleted')).toHaveCount(0);
    await expect.soft(editDialog()).toBeVisible();
  });
});
