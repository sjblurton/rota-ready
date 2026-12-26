import { addDays, formatLocalDate } from '@rota-ready/shared';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { expectTime, openJourneyPage, phoneOptions, pickDate, pickTime, screenshotStep } from './journey-page';
import {
  addDepartment,
  addRole,
  addShift,
  addStaffMember,
  createVenue,
  logIn,
  signUpOwner,
  thisWeekShownTo,
  type Owner,
} from './seed';

const venueName = 'The Heron';
const staffName = 'Nia Reed';
const timeZone = 'Europe/London';
const morning = { startTime: '09:00', endTime: '12:00' };
const overlapMessage = 'This Staff Member already has a Shift at that time.';

type PersonForm = {
  section: string;
  row: RegExp;
  fill: (form: Locator) => Promise<unknown>;
  again: (form: Locator) => Promise<unknown>;
  saved: string | RegExp;
  kept: (form: Locator) => Promise<unknown>;
};

const personForms: PersonForm[] = [
  {
    section: 'Details',
    row: /^Details/,
    fill: (form) => form.getByLabel('Name', { exact: true }).fill('Nia R Reed'),
    again: (form) => form.getByLabel('Name', { exact: true }).fill('Nia Reed-Ash'),
    saved: 'Nia R Reed',
    kept: (form) => expect(form.getByLabel('Name', { exact: true })).toHaveValue('Nia Reed-Ash'),
  },
  {
    section: 'Roles',
    row: /^Roles/,
    fill: (form) => form.getByRole('checkbox', { name: 'Barback' }).check(),
    again: (form) => form.getByRole('checkbox', { name: 'Barback' }).check(),
    saved: /\(usual\), Barback/,
    kept: (form) => expect(form.getByRole('checkbox', { name: 'Barback' })).toBeChecked(),
  },
  {
    section: 'Hours',
    row: /^Hours/,
    fill: (form) => form.getByLabel('Target Hours (optional)').fill('20'),
    again: (form) => form.getByLabel('Target Hours (optional)').fill('30'),
    saved: /20 target/,
    kept: (form) => expect(form.getByLabel('Target Hours (optional)')).toHaveValue('30'),
  },
  {
    section: 'Note',
    row: /^Note/,
    fill: (form) => form.getByLabel(/^Note/).fill('Keys to the cellar'),
    again: (form) => form.getByLabel(/^Note/).fill('Prefers mornings'),
    saved: 'Keys to the cellar',
    kept: (form) => expect(form.getByLabel(/^Note/)).toHaveValue('Prefers mornings'),
  },
];

type UnavailableForm = {
  list: RegExp;
  add: string;
  fill: (form: Locator, date: string) => Promise<unknown>;
  again: (form: Locator) => Promise<unknown>;
  saved: string;
  kept: (form: Locator) => Promise<unknown>;
};

const unavailableForms: UnavailableForm[] = [
  {
    list: /^On dates/,
    add: 'Add dates',
    fill: async (form, date) => {
      await pickDate(form.getByRole('button', { name: /^First date/ }), date);
      await form.getByLabel('Note (optional)').fill('Holiday');
    },
    again: (form) => form.getByLabel('Note (optional)').fill('Dentist'),
    saved: 'Holiday',
    kept: (form) => expect(form.getByLabel('Note (optional)')).toHaveValue('Dentist'),
  },
  {
    list: /^Every week/,
    add: 'Add every week',
    fill: (form) => form.getByLabel('Days').selectOption('Monday'),
    again: (form) => form.getByLabel('Days').selectOption('Friday'),
    saved: 'Mondays',
    kept: (form) => expect(form.getByLabel('Days')).toHaveValue('friday'),
  },
];

type SettingsForm = {
  name: string;
  row: RegExp;
  open: (page: Page) => Promise<unknown>;
  reopen: (page: Page) => Promise<unknown>;
  form: string;
  label: string;
  save: string;
  typed: string;
  retyped: string;
};

const settingsLine = (page: Page, name: RegExp) =>
  page.getByRole('list', { name: 'Settings' }).getByRole('button', { name });
const inDialog = (page: Page, name: RegExp) => page.getByRole('dialog').getByRole('button', { name });

const settingsForms: SettingsForm[] = [
  {
    name: 'Venue name',
    row: /^Venue name/,
    open: () => Promise.resolve(),
    reopen: (page) => settingsLine(page, /^Venue name/).click(),
    form: 'Venue name',
    label: 'Venue name',
    save: 'Save',
    typed: 'The Egret',
    retyped: 'The Bittern',
  },
  {
    name: "a Department's page",
    row: /^Departments/,
    open: (page) => inDialog(page, /^Kitchen/).click(),
    reopen: (page) => inDialog(page, /^Kitchen/).click(),
    form: 'Kitchen',
    label: 'Name',
    save: 'Save',
    typed: 'Pastry',
    retyped: 'Grill',
  },
  {
    name: 'Add a Department',
    row: /^Departments/,
    open: (page) => inDialog(page, /^Add a Department/).click(),
    reopen: (page) => inDialog(page, /^Add a Department/).click(),
    form: 'Add a Department',
    label: 'Name of the new Department',
    save: 'Add Department',
    typed: 'Cellar',
    retyped: 'Garden',
  },
];

async function expectStillOpen(form: Locator) {
  await expect(form).toHaveAttribute('data-state', 'open');
}

test.describe.serial('A save that answers after its form was closed and opened again, on a phone', () => {
  let page: Page;
  let owner: Owner;
  let venueId: string;
  let week: string;
  let staffMemberId: string;

  const dialog = (name: string) => page.getByRole('dialog', { name, exact: true });
  const day = (offset: number) => formatLocalDate(addDays(week, offset));
  const shownBehind = (name: string | RegExp) => page.getByRole('button', { name, includeHidden: true });

  async function holdSaves(path: string) {
    const { promise: released, resolve: release }: PromiseWithResolvers<void> = Promise.withResolvers();
    await page.route(
      (url) => url.pathname.includes(path),
      async (route) => {
        if (route.request().method() !== 'GET') {
          await released;
        }
        await route.continue();
      },
    );
    return release;
  }

  async function saveHeld(form: Locator, { path, save }: { path: string; save: string }) {
    const release = await holdSaves(path);
    await form.getByRole('button', { name: save, exact: true }).click();
    await expect(form.getByRole('button', { name: save, exact: true })).toBeDisabled();
    return release;
  }

  async function saveThenCloseBeforeTheAnswer(form: Locator, { path, save }: { path: string; save: string }) {
    const release = await saveHeld(form, { path, save });
    await page.keyboard.press('Escape');
    await expect(form).toBeHidden();
    return release;
  }

  async function saveThenDiscardBeforeTheAnswer(form: Locator, { path, save }: { path: string; save: string }) {
    const release = await saveHeld(form, { path, save });
    await discard(form);
    return release;
  }

  async function discard(form: Locator) {
    await page.keyboard.press('Escape');
    await page.getByRole('alertdialog').getByRole('button', { name: 'Discard changes' }).click();
    await expect(form).toBeHidden();
  }

  async function addShiftOn(offset: number, times = morning) {
    await addShift(owner, { id: venueId, timeZone }, { staffMemberId, date: addDays(week, offset), ...times });
  }

  async function openRota() {
    await page.goto(`/venues/${venueId}/rota/${week}`);
  }

  async function openPersonPage(row: RegExp) {
    await page.goto(`/venues/${venueId}/staff`);
    await page.getByRole('list', { name: 'Staff' }).getByRole('button', { name: /^Nia / }).click();
    await page.getByRole('dialog').getByRole('button', { name: row }).click();
  }

  async function openSettingsPage(row: RegExp) {
    await openRota();
    await page.getByRole('tab', { name: 'Settings' }).click();
    await page.getByRole('list', { name: 'Settings' }).getByRole('button', { name: row }).click();
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    venueId = (await createVenue(owner, { name: venueName, timeZone })).id;
    await addDepartment(owner, venueId, { name: 'Kitchen', currentDepartmentName: 'Bar' });
    const role = await addRole(owner, { venueId, name: 'Bartender' });
    await addRole(owner, { venueId, name: 'Barback' });
    staffMemberId = (await addStaffMember(owner, venueId, { name: staffName, roleId: role.id })).id;
    page = await openJourneyPage(browser, phoneOptions(browser));
    await logIn(page, owner, venueName);
    week = addDays(await thisWeekShownTo(page, venueId), 7);
    await addShiftOn(0, { startTime: '10:00', endTime: '15:00' });
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo, viewportOnly: true });
    await page.unrouteAll({ behavior: 'ignoreErrors' });
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test('keeps Edit Shift open with what was typed', async () => {
    await openRota();
    const open = () => shownBehind(new RegExp(`^Edit ${staffName}'s Shift on ${day(0)}`)).click();
    const form = dialog('Edit Shift');
    await open();
    await pickTime(form, 'End', '16:00');
    const release = await saveThenCloseBeforeTheAnswer(form, { path: '/shifts', save: 'Save changes' });
    await open();
    await form.getByLabel('Notes (optional)').fill('Cellar first');
    release();
    await expect(shownBehind(new RegExp(`10:00–16:00`))).toBeVisible();
    await expectStillOpen(form);
    await expect(form.getByLabel('Notes (optional)')).toHaveValue('Cellar first');
    await discard(form);
  });

  test('keeps Add a Shift open with what was picked', async () => {
    await openRota();
    const open = () => shownBehind(`Add Shift for ${staffName}, ${day(1)}`).click();
    const form = dialog('Add a Shift');
    await open();
    await pickTime(form, 'Start', '09:00');
    await pickTime(form, 'End', '12:00');
    const release = await saveThenCloseBeforeTheAnswer(form, { path: '/shifts', save: 'Add Shift' });
    await open();
    await pickTime(form, 'Start', '17:00');
    release();
    const added = new RegExp(`^Edit ${staffName}'s Shift on ${day(1)}, 09:00–12:00`);
    await expect(shownBehind(added)).toBeVisible();
    await expectStillOpen(form);
    await expectTime(form, 'Start', '17:00');
    await discard(form);
  });

  test('says why Add a Shift was refused after it was closed', async () => {
    await openRota();
    await shownBehind(`Add Shift for ${staffName}, ${day(2)}`).click();
    const form = dialog('Add a Shift');
    await pickTime(form, 'Start', '09:00');
    await pickTime(form, 'End', '12:00');
    const release = await saveThenCloseBeforeTheAnswer(form, { path: '/shifts', save: 'Add Shift' });
    await addShiftOn(2);
    release();
    await expect(page.getByText(overlapMessage)).toBeVisible();
  });

  test('says why Edit Shift was refused after it was closed', async () => {
    await addShiftOn(3, { startTime: '17:00', endTime: '20:00' });
    await openRota();
    await shownBehind(new RegExp(`^Edit ${staffName}'s Shift on ${day(3)}, 17:00`)).click();
    const form = dialog('Edit Shift');
    await pickTime(form, 'Start', '10:00');
    const release = await saveThenCloseBeforeTheAnswer(form, { path: '/shifts', save: 'Save changes' });
    await addShiftOn(3, { startTime: '09:00', endTime: '12:00' });
    release();
    await expect(page.getByText(overlapMessage)).toBeVisible();
  });

  test('keeps New Role open with what was typed', async () => {
    await openRota();
    await shownBehind(new RegExp(`^Edit ${staffName}'s Shift on ${day(0)}`)).click();
    const shiftForm = dialog('Edit Shift');
    const role = page.getByLabel('Role', { exact: true });
    const form = page.getByRole('dialog', { name: /^New Role/ });
    await role.selectOption('New Role…');
    await form.getByLabel('Name', { exact: true }).fill('Runner');
    const release = await saveThenCloseBeforeTheAnswer(form, { path: '/rows', save: 'Add Role' });
    await role.selectOption('New Role…');
    await form.getByLabel('Name', { exact: true }).fill('Porter');
    const answered = page.waitForResponse((response) => response.url().includes('/rows'));
    release();
    await answered;
    await expect(page.locator('option', { hasText: 'Runner' })).toHaveCount(1);
    await expectStillOpen(form);
    await expect(form.getByLabel('Name', { exact: true })).toHaveValue('Porter');
    await page.keyboard.press('Escape');
    await expect(form).toBeHidden();
    await expect(shiftForm).toBeVisible();
  });

  for (const { section, row, fill, again, saved, kept } of personForms) {
    test(`keeps a person's ${section} open with what was typed`, async () => {
      await openPersonPage(row);
      const form = dialog(section);
      await fill(form);
      const release = await saveThenDiscardBeforeTheAnswer(form, { path: '/staff-members/', save: 'Save' });
      await page.getByRole('dialog').getByRole('button', { name: row }).click();
      await again(form);
      release();
      await expect(page.getByText(saved).first()).toBeAttached();
      await expectStillOpen(form);
      await kept(form);
      await discard(form);
    });
  }

  for (const { list, add, fill, again, saved, kept } of unavailableForms) {
    test(`keeps ${add} open with what was typed`, async () => {
      await openPersonPage(/^Unavailable/);
      await page.getByRole('dialog').getByRole('button', { name: list }).click();
      const open = () => page.getByRole('button', { name: add, exact: true }).click();
      const form = dialog(add);
      await open();
      await fill(form, addDays(week, 14));
      const release = await saveThenDiscardBeforeTheAnswer(form, { path: '/unavailable-', save: 'Save' });
      await open();
      await again(form);
      const answered = page.waitForResponse((response) => response.request().method() === 'POST');
      release();
      await answered;
      await expect(page.getByText(saved).first()).toBeAttached();
      await expectStillOpen(form);
      await kept(form);
      await discard(form);
    });
  }

  for (const { name, row, open, reopen, form: formName, label, save, typed, retyped } of settingsForms) {
    test(`keeps ${name} open with what was typed`, async () => {
      await openSettingsPage(row);
      const form = dialog(formName);
      await open(page);
      await form.getByLabel(label, { exact: true }).fill(typed);
      const release = await saveThenCloseBeforeTheAnswer(form, { path: '/venues/', save });
      await reopen(page);
      await form.getByLabel(label, { exact: true }).fill(retyped);
      release();
      await expect(page.getByText(typed).first()).toBeAttached();
      await expectStillOpen(form);
      await expect(form.getByLabel(label, { exact: true })).toHaveValue(retyped);
      await page.keyboard.press('Escape');
      await expect(form).toBeHidden();
    });
  }
});
