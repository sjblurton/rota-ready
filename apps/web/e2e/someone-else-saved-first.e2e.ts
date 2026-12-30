import { expect, test, type Page } from '@playwright/test';
import { addDays, formatLocalDate } from '@rota-ready/shared';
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

test.describe.serial('when someone else changes the Shift before the Owner saves', () => {
  let opened: OpenedShift;

  test.beforeAll(async () => {
    opened = await openNewShift();
    await page.getByLabel('Notes (optional)').fill('Mine');
    const anHourLater = new Date(Date.parse(opened.shift.endsAt) + 60 * 60 * 1000).toISOString();
    await changeShift(owner, { venueId, shift: opened.shift, changes: { endsAt: anHourLater, notes: 'Theirs' } });
  });

  test('Save says someone else changed the Shift', async () => {
    await page.getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByRole('alertdialog', { name: 'Someone else changed this Shift' })).toBeVisible();
  });

  test('the dialog shows the times they changed', async () => {
    await expect(page.getByRole('alertdialog')).toContainText(
      `When: ${opened.day}, 12:00–17:00 (was ${opened.day}, 12:00–16:00)`,
    );
  });

  test('the dialog shows the notes they changed', async () => {
    await expect(page.getByRole('alertdialog')).toContainText('Notes: Theirs (was no notes)');
  });

  test("the dialog says the Owner's change wasn't saved", async () => {
    await expect(page.getByRole('alertdialog')).toContainText("Your change wasn't saved.");
  });

  test('OK is the only button', async () => {
    await expect(page.getByRole('alertdialog').getByRole('button')).toHaveText(['OK']);
  });

  test('OK closes the changed dialog', async () => {
    await page.getByRole('alertdialog').getByRole('button', { name: 'OK' }).click();
    await expect(page.getByRole('alertdialog')).toBeHidden();
  });

  test('Edit Shift closes too', async () => {
    await expect(page.getByRole('dialog')).toBeHidden();
  });

  test('the Rota shows their version', async () => {
    await expect(opened.cell).toHaveText('12:00–17:00Theirs');
  });

  test('pressing the Shift opens it again', async () => {
    await opened.shiftButton('12:00–17:00').click();
    await expect(page.getByRole('dialog', { name: 'Edit Shift' })).toBeVisible();
  });

  test('saving a new note closes Edit Shift', async () => {
    const dialog = page.getByRole('dialog', { name: 'Edit Shift' });
    await dialog.getByLabel('Notes (optional)').fill('Mine again');
    await dialog.getByRole('button', { name: 'Save changes' }).click();
    await expect(dialog).toBeHidden();
  });

  test('the Rota shows the new note', async () => {
    await expect(opened.cell).toHaveText('12:00–17:00Mine again');
  });
});

test.describe.serial('when someone else changes the Shift before the Owner confirms Delete', () => {
  let opened: OpenedShift;

  test.beforeAll(async () => {
    opened = await openNewShift({ notes: 'First' });
    await page.getByRole('button', { name: 'Delete Shift' }).click();
    await changeShift(owner, { venueId, shift: opened.shift, changes: { notes: 'Changed again' } });
  });

  test('Delete says someone else changed the Shift', async () => {
    await page.getByRole('alertdialog').getByRole('button', { name: 'Delete', exact: true }).click();
    await expect(page.getByRole('alertdialog', { name: 'Someone else changed this Shift' })).toBeVisible();
  });

  test('the dialog shows the notes they changed', async () => {
    await expect(page.getByRole('alertdialog')).toContainText('Notes: Changed again (was First)');
  });

  test("the dialog says the Shift wasn't deleted", async () => {
    await expect(page.getByRole('alertdialog')).toContainText("The Shift wasn't deleted.");
  });

  test('OK is the only button', async () => {
    await expect(page.getByRole('alertdialog').getByRole('button')).toHaveText(['OK']);
  });

  test('OK closes the changed dialog', async () => {
    await page.getByRole('alertdialog').getByRole('button', { name: 'OK' }).click();
    await expect(page.getByRole('alertdialog')).toBeHidden();
  });

  test('Edit Shift closes too', async () => {
    await expect(page.getByRole('dialog')).toBeHidden();
  });

  test('the Shift is kept with their change', async () => {
    await expect(opened.cell).toHaveText('12:00–16:00Changed again');
  });

  test('focus is back on the Shift', async () => {
    await expect(opened.shiftButton('12:00–16:00')).toBeFocused();
  });

  test('pressing the Shift opens it again', async () => {
    await opened.shiftButton('12:00–16:00').click();
    await expect(page.getByRole('dialog', { name: 'Edit Shift' })).toBeVisible();
  });

  test('Delete Shift asks first', async () => {
    await page.getByRole('dialog', { name: 'Edit Shift' }).getByRole('button', { name: 'Delete Shift' }).click();
    await expect(page.getByRole('alertdialog')).toBeVisible();
  });

  test('confirming now closes the question', async () => {
    await page.getByRole('alertdialog').getByRole('button', { name: 'Delete', exact: true }).click();
    await expect(page.getByRole('alertdialog')).toBeHidden();
  });

  test('Edit Shift closes after the delete', async () => {
    await expect(page.getByRole('dialog')).toBeHidden();
  });

  test('the Shift is gone from the Rota', async () => {
    await expect(opened.cell).toHaveText('');
  });
});

test.describe.serial('when someone else deletes the Shift before the Owner saves', () => {
  let opened: OpenedShift;

  test.beforeAll(async () => {
    opened = await openNewShift();
    await deleteShift(owner, { venueId, shift: opened.shift });
  });

  test('Save says it was already deleted', async () => {
    await page.getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByText('This Shift has already been deleted. It is gone from the Rota.')).toBeVisible();
  });

  test('Edit Shift closes', async () => {
    await expect(page.getByRole('dialog')).toBeHidden();
  });

  test('the Shift is gone from the Rota', async () => {
    await expect(opened.cell).toHaveText('');
  });
});

test.describe.serial('when the Owner leaves the changed dialog with Escape', () => {
  let opened: OpenedShift;

  test.beforeAll(async () => {
    opened = await openNewShift();
    await page.getByLabel('Notes (optional)').fill('Mine');
    await changeShift(owner, { venueId, shift: opened.shift, changes: { notes: 'Theirs' } });
  });

  test('Save shows the changed dialog', async () => {
    await page.getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByRole('alertdialog', { name: 'Someone else changed this Shift' })).toBeVisible();
  });

  test('Escape closes the changed dialog', async () => {
    await page.keyboard.press('Escape');
    await expect(page.getByRole('alertdialog')).toBeHidden();
  });

  test('Edit Shift closes too', async () => {
    await expect(page.getByRole('dialog', { name: 'Edit Shift' })).toBeHidden();
  });

  test('the Rota shows their version', async () => {
    await expect(opened.cell).toHaveText('12:00–16:00Theirs');
  });
});

test.describe.serial('when a save that will be refused is slow', () => {
  let opened: OpenedShift;
  let letTheSaveThrough: () => void;

  test.beforeAll(async () => {
    opened = await openNewShift();
    letTheSaveThrough = await holdBack(({ method, pathname }) => method === 'PATCH' && pathname.includes('/shifts/'));
    await page.getByLabel('Notes (optional)').fill('Mine');
    await changeShift(owner, { venueId, shift: opened.shift, changes: { notes: 'Theirs' } });
  });

  test('Save turns Cancel off while it is on its way', async () => {
    const dialog = page.getByRole('dialog', { name: 'Edit Shift' });
    await dialog.getByRole('button', { name: 'Save changes' }).click();
    await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeDisabled();
  });

  test('Escape keeps Edit Shift open', async () => {
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name: 'Edit Shift' })).toHaveAttribute('data-state', 'open');
  });

  test('Cancel is still off after Escape', async () => {
    await expect(
      page.getByRole('dialog', { name: 'Edit Shift' }).getByRole('button', { name: 'Cancel' }),
    ).toBeDisabled();
  });

  test('the refusal then says they saved it while it was open', async () => {
    letTheSaveThrough();
    await expect(page.getByRole('alertdialog')).toContainText(
      'They saved it while you had it open. This is what is different now.',
    );
  });

  test("the dialog says the change wasn't saved", async () => {
    await expect(page.getByRole('alertdialog')).toContainText("Your change wasn't saved.");
  });

  test('OK closes Edit Shift', async () => {
    await page.getByRole('alertdialog').getByRole('button', { name: 'OK' }).click();
    await expect(page.getByRole('dialog', { name: 'Edit Shift' })).toBeHidden();
  });

  test('the Rota shows their version', async () => {
    await expect(opened.cell).toHaveText('12:00–16:00Theirs');
  });
});

test.describe.serial("when looking up the other person's version after a refused save is slow", () => {
  let letTheLookupThrough: () => void;

  test.beforeAll(async () => {
    const { shift, week } = await openNewShift();
    letTheLookupThrough = await holdBack(
      ({ method, pathname }) => method === 'GET' && pathname.endsWith(`/rotas/${week}`),
    );
    await page.getByLabel('Notes (optional)').fill('Mine');
    await changeShift(owner, { venueId, shift, changes: { notes: 'Theirs' } });
  });

  test('Save stays off after the refusal', async () => {
    const save = page.getByRole('button', { name: 'Save changes' });
    const refusal = page.waitForResponse(
      (response) => response.request().method() === 'PATCH' && response.status() === 409,
    );
    await save.click();
    await refusal;
    await expect(save).toBeDisabled();
  });

  test('the look-up then says someone else changed the Shift', async () => {
    letTheLookupThrough();
    await expect(page.getByRole('alertdialog', { name: 'Someone else changed this Shift' })).toBeVisible();
  });
});

test.describe.serial("when looking up the other person's version after a refused delete is slow", () => {
  let letTheLookupThrough: () => void;

  test.beforeAll(async () => {
    const { shift, week } = await openNewShift();
    letTheLookupThrough = await holdBack(
      ({ method, pathname }) => method === 'GET' && pathname.endsWith(`/rotas/${week}`),
    );
    await page.getByRole('button', { name: 'Delete Shift' }).click();
    await changeShift(owner, { venueId, shift, changes: { notes: 'Theirs' } });
  });

  test('Delete stays off after the refusal', async () => {
    const confirm = page.getByRole('alertdialog').getByRole('button', { name: 'Delete', exact: true });
    const refusal = page.waitForResponse(
      (response) => response.request().method() === 'DELETE' && response.status() === 409,
    );
    await confirm.click();
    await refusal;
    await expect(confirm).toBeDisabled();
  });

  test('the look-up then says someone else changed the Shift', async () => {
    letTheLookupThrough();
    await expect(page.getByRole('alertdialog', { name: 'Someone else changed this Shift' })).toBeVisible();
  });
});

test.describe.serial("when looking up the other person's version fails after a refused save", () => {
  let opened: OpenedShift;

  test.beforeAll(async () => {
    opened = await openNewShift();
    await failTheNextRotaLookupOf(opened.week);
    await page.getByLabel('Notes (optional)').fill('Mine');
    await changeShift(owner, { venueId, shift: opened.shift, changes: { notes: 'Theirs' } });
  });

  test('Save still says someone else changed the Shift', async () => {
    await page.getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByText('Someone else changed this Shift while you had it open.')).toBeVisible();
  });

  test('Cancel asks about the unsaved change', async () => {
    await page.getByRole('dialog', { name: 'Edit Shift' }).getByRole('button', { name: 'Cancel' }).click();
    await expect(page.getByRole('alertdialog')).toBeVisible();
  });

  test('discarding it shows the Rota refreshed with their version', async () => {
    await page.getByRole('alertdialog').getByRole('button', { name: 'Discard changes' }).click();
    await expect(opened.cell).toHaveText('12:00–16:00Theirs');
  });
});

test.describe.serial('when the answer to a save that went through is lost', () => {
  let opened: OpenedShift;
  let wasAnswerLost: () => boolean;

  test.beforeAll(async () => {
    opened = await openNewShift();
    await page.getByLabel('Notes (optional)').fill('Mine');
    wasAnswerLost = await loseTheNextSaveAnswer();
  });

  test('Save comes back on so the Owner can retry', async () => {
    const save = page.getByRole('button', { name: 'Save changes' });
    await save.click();
    await expect.poll(() => wasAnswerLost()).toBe(true);
    await expect(save).toBeEnabled();
  });

  test('saving again closes Edit Shift', async () => {
    const dialog = page.getByRole('dialog', { name: 'Edit Shift' });
    await dialog.getByRole('button', { name: 'Save changes' }).click();
    await expect(dialog).toBeHidden();
  });

  test('nothing says someone else changed the Shift', async () => {
    await expect(page.getByRole('alertdialog')).toBeHidden();
    await expect(page.getByText('Someone else changed this Shift')).toHaveCount(0);
  });

  test('the Rota shows the saved note', async () => {
    await expect(opened.cell).toHaveText('12:00–16:00Mine');
  });
});

test.describe.serial('when the chosen Role is archived before the Owner saves', () => {
  test.beforeAll(async () => {
    const temporary = await addRole(owner, { venueId, name: 'Temporary' });
    await openNewShift({ otherRoleIds: [temporary.id] });
    await page.getByLabel('Role', { exact: true }).selectOption({ label: 'Temporary' });
    await archiveRole(owner, { venueId, roleId: temporary.id });
  });

  test("Save says it couldn't find something", async () => {
    await page.getByRole('dialog', { name: 'Edit Shift' }).getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByText("We couldn't find what you were looking for.")).toBeVisible();
  });

  test('it does not say the Shift was deleted', async () => {
    await expect(page.getByText('This Shift has already been deleted')).toHaveCount(0);
  });

  test('Edit Shift stays open', async () => {
    await expect(page.getByRole('dialog', { name: 'Edit Shift' })).toBeVisible();
  });
});

type OpenedShift = Awaited<ReturnType<typeof openNewShift>>;

let weeksUsed = 0;

type OpenNewShiftArguments = { notes?: string; otherRoleIds?: string[] };

async function openNewShift({ notes = '', otherRoleIds = [] }: OpenNewShiftArguments = {}) {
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

async function holdBack(isHeld: ({ method, pathname }: { method: string; pathname: string }) => boolean) {
  const held = Promise.withResolvers<unknown>();
  await page.route(
    () => true,
    async (route) => {
      if (isHeld({ method: route.request().method(), pathname: new URL(route.request().url()).pathname })) {
        await held.promise;
      }
      await route.continue();
    },
  );
  return () => held.resolve(undefined);
}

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
