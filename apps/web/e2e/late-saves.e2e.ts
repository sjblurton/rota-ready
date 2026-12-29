import { addDays, formatLocalDate, plan } from '@rota-ready/shared';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { openJourneyPage, phoneOptions, pickDate, pickTime, screenshotStep } from './journey-page';
import {
  addDepartment,
  addRole,
  addShift,
  addStaffMember,
  createVenue,
  goToWeek,
  logIn,
  publishWeek,
  putVenueOnPlan,
  signUpOwner,
  thisWeekShownTo,
  type Owner,
} from './seed';

const venueName = 'The Heron';
const staffName = 'Nia Reed';
const timeZone = 'Europe/London';

async function holdSaves(page: Page, path: string) {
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

const wayOut = (form: Locator, name: string) => form.getByRole('button', { name, exact: true });

async function expectNoteHeldOnPhone(page: Page) {
  const form = page.getByRole('dialog', { name: 'Note', exact: true });
  await expect(wayOut(form, 'Back')).toBeDisabled();
  await page.keyboard.press('Escape');
  await expect(form).toHaveAttribute('data-state', 'open');
}

async function expectNoteHeldOnComputer(page: Page) {
  await expect(page.getByRole('button', { name: 'Cancel' })).toBeDisabled();
  const section = page.getByRole('button', { name: /^Note/ });
  await section.click();
  await expect(section).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByRole('button', { name: `Close ${staffName}` })).toBeDisabled();
}

async function openPersonOnPhone(page: Page) {
  const people = page.getByRole('list', { name: 'Staff' });
  await people.getByRole('button', { name: /^Nia / }).click();
}

async function openDepartmentsOnPhone(page: Page) {
  const settings = page.getByRole('list', { name: 'Settings' });
  await settings.getByRole('button', { name: /^Departments/ }).click();
}

const devices = [
  {
    device: 'phone',
    options: phoneOptions,
    close: 'Back',
    openPerson: openPersonOnPhone,
    openDepartments: openDepartmentsOnPhone,
    expectNoteHeld: expectNoteHeldOnPhone,
  },
  {
    device: 'computer',
    options: () => undefined,
    close: 'Close',
    openPerson: (page: Page) => page.getByRole('button', { name: `Edit ${staffName}`, exact: true }).click(),
    openDepartments: () => Promise.resolve(),
    expectNoteHeld: expectNoteHeldOnComputer,
  },
];

for (const { device, options, close, openPerson, openDepartments, expectNoteHeld } of devices) {
  test.describe.serial(`A form that is saving, on a ${device}`, () => {
    let page: Page;
    let owner: Owner;
    let venueId: string;
    let week: string;

    const dialog = (name: string) => page.getByRole('dialog', { name, exact: true });
    const question = () => page.getByRole('alertdialog');

    async function openStaff() {
      await page.goto(`/venues/${venueId}/rota/${week}`);
      await page.getByRole('tab', { name: 'Staff' }).click();
    }

    async function openSettings() {
      await page.goto(`/venues/${venueId}/rota/${week}`);
      await page.getByRole('tab', { name: 'Settings' }).click();
    }

    test.beforeAll(async ({ browser, baseURL }) => {
      owner = await signUpOwner(baseURL);
      venueId = (await createVenue(owner, { name: venueName, timeZone })).id;
      await addDepartment(owner, venueId, { name: 'Kitchen', currentDepartmentName: 'Bar' });
      const role = await addRole(owner, { venueId, name: 'Bartender' });
      const staffMember = await addStaffMember(owner, venueId, { name: staffName, roleId: role.id });
      page = await openJourneyPage(browser, options(browser));
      await logIn(page, owner, venueName);
      week = addDays(await thisWeekShownTo(page, venueId), 7);
      await addShift(
        owner,
        { id: venueId, timeZone },
        { staffMemberId: staffMember.id, date: week, startTime: '10:00', endTime: '15:00' },
      );
    });

    test.afterEach(async ({ browserName }, testInfo) => {
      await screenshotStep(page, { browserName, testInfo, viewportOnly: true });
      await page.unrouteAll({ behavior: 'ignoreErrors' });
    });

    test.afterAll(async () => {
      await page.close();
      await owner.api.dispose();
    });

    test('keeps Edit Shift open until the save answers', async () => {
      await page.goto(`/venues/${venueId}/rota/${addDays(week, -7)}`);
      await goToWeek(page, { link: 'Next Week', weekStart: week });
      const shift = new RegExp(`^Edit ${staffName}'s Shift on ${formatLocalDate(week)}`);
      await page.getByRole('button', { name: shift }).click();
      const form = dialog('Edit Shift');
      await pickTime(form, 'End', '16:00');
      const release = await holdSaves(page, '/shifts');
      await form.getByRole('button', { name: 'Save changes' }).click();
      await expect(form.getByRole('button', { name: 'Save changes' })).toBeDisabled();
      await expect(wayOut(form, close)).toBeDisabled();
      await page.keyboard.press('Escape');
      await expect(form).toHaveAttribute('data-state', 'open');
      await page.mouse.click(5, 5);
      await expect(form).toHaveAttribute('data-state', 'open');
      await page.goBack();
      await expect(form).toHaveAttribute('data-state', 'open');
      await page.goBack();
      await expect(form).toHaveAttribute('data-state', 'open');
      await expect(page).toHaveURL(new RegExp(week));
      await expect(question()).toHaveCount(0);
      release();
      await expect(form).toBeHidden();
    });

    test('keeps Add a Department open while it saves, then shows why it was refused', async () => {
      await openSettings();
      await openDepartments(page);
      await page.getByRole('button', { name: 'Add a Department' }).click();
      const form = dialog('Add a Department');
      await form.getByLabel('Name of the new Department').fill('Kitchen');
      const release = await holdSaves(page, '/departments');
      await form.getByRole('button', { name: 'Add Department' }).click();
      await expect(wayOut(form, close)).toBeDisabled();
      await page.keyboard.press('Escape');
      await expect(form).toHaveAttribute('data-state', 'open');
      release();
      await expect(form.getByText('This Venue already has a Department with that name.')).toBeVisible();
      await expect(form.getByLabel('Name of the new Department')).toHaveValue('Kitchen');
      await wayOut(form, close).click();
      await expect(form).toBeHidden();
    });

    test('keeps a Note from being left while it saves', async () => {
      await openStaff();
      await openPerson(page);
      await page.getByRole('button', { name: /^Note/ }).click();
      const note = page.getByRole('textbox', { name: /^Note/ });
      const save = page.getByRole('button', { name: /^Save( note)?$/ });
      await note.fill('Keys to the cellar');
      const release = await holdSaves(page, '/note');
      await save.click();
      await expect(save).toBeDisabled();
      await expectNoteHeld(page);
      release();
      await expect(note).toBeHidden();
    });

    test('frees the form when a save never answers', async () => {
      await page.clock.install();
      await openSettings();
      await openDepartments(page);
      await page.getByRole('button', { name: 'Add a Department' }).click();
      const form = dialog('Add a Department');
      await form.getByLabel('Name of the new Department').fill('Cellar');
      await holdSaves(page, '/departments');
      await form.getByRole('button', { name: 'Add Department' }).click();
      await expect(wayOut(form, close)).toBeDisabled();
      await page.clock.fastForward('01:31');
      await expect(wayOut(form, close)).toBeEnabled();
      await expect(form.getByLabel('Name of the new Department')).toHaveValue('Cellar');
      await expect(form.getByRole('button', { name: 'Add Department' })).toBeEnabled();
    });
  });
}

const computerForms = [
  {
    name: "a day's Opening Hours",
    path: '/opening-hours',
    open: (page: Page) => page.getByRole('button', { name: /^Edit Monday's Opening Hours/ }).click(),
    fill: () => Promise.resolve(),
  },
  {
    name: 'a Shift Need',
    path: '/shift-needs',
    open: (page: Page) => page.getByRole('button', { name: 'Add a Shift Need on Friday' }).click(),
    fill: async (form: Locator) => {
      await pickTime(form, 'Start', '18:00');
      await pickTime(form, 'End', '22:00');
    },
  },
  {
    name: 'a Special Day',
    path: '/special-days',
    open: (page: Page) => page.getByRole('button', { name: 'Add Special Day' }).click(),
    fill: async (form: Locator, date: string) => {
      await pickDate(form.getByLabel('Date'), date);
    },
  },
];

test.describe('Cancel in a computer dialog that is saving', () => {
  let page: Page;
  let owner: Owner;
  let venueId: string;
  let date: string;

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    venueId = (await createVenue(owner, { name: venueName, timeZone })).id;
    await putVenueOnPlan(venueId, plan.preview);
    await addRole(owner, { venueId, name: 'Bartender' });
    page = await openJourneyPage(browser);
    await logIn(page, owner, venueName);
    date = addDays(await thisWeekShownTo(page, venueId), 30);
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo, viewportOnly: true });
    await page.unrouteAll({ behavior: 'ignoreErrors' });
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  for (const { name, path, open, fill } of computerForms) {
    test(`is off while ${name} saves`, async () => {
      await page.goto(`/venues/${venueId}/rota/${date}`);
      await page.getByRole('tab', { name: 'Settings' }).click();
      await open(page);
      const form = page.getByRole('dialog');
      await fill(form, date);
      const release = await holdSaves(page, path);
      await form.getByRole('button', { name: 'Save', exact: true }).click();
      await expect(form.getByRole('button', { name: 'Cancel' })).toBeDisabled();
      await page.keyboard.press('Escape');
      await expect(form).toHaveAttribute('data-state', 'open');
      release();
      await expect(form).toBeHidden();
    });
  }
});

async function chooseRole(page: Page, form: Locator, role: string) {
  await form.getByRole('combobox', { name: 'Role', exact: true }).click();
  await page.getByRole('option', { name: role, exact: true }).click();
}

test.describe('Add someone to the Rota while it saves, on a phone', () => {
  let page: Page;
  let owner: Owner;
  let venueId: string;
  let roleId: string;
  let week: string;

  const addSomeone = () => page.getByRole('dialog', { name: 'Add someone to the Rota', exact: true });
  const newStaffMember = () => page.getByRole('dialog', { name: 'Add a new Staff Member', exact: true });
  const rota = () => page.getByRole('table', { name: 'Rota' });

  async function openAddSomeone(weeksAhead: number) {
    await page.goto(`/venues/${venueId}/rota/${addDays(week, 7 * weeksAhead)}`);
    await page.getByRole('button', { name: 'More' }).click();
    await page.getByRole('button', { name: 'Add someone to the Rota' }).click();
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    venueId = (await createVenue(owner, { name: venueName, timeZone })).id;
    roleId = (await addRole(owner, { venueId, name: 'Bartender' })).id;
    await addStaffMember(owner, venueId, { name: staffName, roleId });
    page = await openJourneyPage(browser, phoneOptions(browser));
    await logIn(page, owner, venueName);
    week = await thisWeekShownTo(page, venueId);
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo, viewportOnly: true });
    await page.unrouteAll({ behavior: 'ignoreErrors' });
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test('keeps a new Staff Member open until they are on the Rota', async () => {
    await openAddSomeone(1);
    await addSomeone().getByRole('button', { name: 'Add a new Staff Member' }).click();
    const form = newStaffMember();
    await form.getByLabel('Name').fill('Jo Bloggs');
    await chooseRole(page, form, 'Bartender');
    const release = await holdSaves(page, '/rows');
    const rowSent = page.waitForRequest((request) => request.url().endsWith('/rows') && request.method() === 'POST');
    await form.getByRole('button', { name: 'Add staff member' }).click();
    await rowSent;
    await expect(wayOut(form, 'Back')).toBeDisabled();
    await expect(form.getByRole('button', { name: 'Add staff member' })).toBeDisabled();
    await page.keyboard.press('Escape');
    await expect(form).toHaveAttribute('data-state', 'open');
    release();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(rota()).toContainText('Jo Bloggs');
  });

  test('keeps a new Staff Member from being started while someone is being added', async () => {
    await page.goto(`/venues/${venueId}/rota/${addDays(week, 14)}`);
    await page.getByRole('button', { name: new RegExp(`^${staffName}`) }).click();
    await page.getByRole('button', { name: 'Remove from this Week' }).click();
    await openAddSomeone(2);
    const form = addSomeone();
    await form.getByLabel('Staff Member').selectOption({ label: staffName });
    const release = await holdSaves(page, '/rows');
    await form.getByRole('button', { name: 'Add to the Rota' }).click();
    await expect(wayOut(form, 'Back')).toBeDisabled();
    await expect(form.getByRole('button', { name: 'Add a new Staff Member' })).toBeDisabled();
    await page.keyboard.press('Escape');
    await expect(form).toHaveAttribute('data-state', 'open');
    release();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(rota()).toContainText(staffName);
  });

  test('stays held when the Rota reloads with the new row before the save answers', async () => {
    const published = addDays(week, 21);
    const sam = await addStaffMember(owner, venueId, { name: 'Sam Poole', roleId });
    await addShift(
      owner,
      { id: venueId, timeZone },
      { staffMemberId: sam.id, date: published, startTime: '10:00', endTime: '15:00' },
    );
    await publishWeek(owner, { venueId, weekStart: published });
    await page.clock.install();
    await page.goto(`/venues/${venueId}/rota/${published}`);
    await page.getByRole('button', { name: new RegExp(`^${staffName}`) }).click();
    await page.getByRole('button', { name: 'Remove from this Week' }).click();
    await openAddSomeone(3);
    const form = addSomeone();
    await form.getByLabel('Staff Member').selectOption({ label: staffName });
    const { promise: released, resolve: release }: PromiseWithResolvers<void> = Promise.withResolvers();
    const { promise: stored, resolve: onStored }: PromiseWithResolvers<void> = Promise.withResolvers();
    await page.route(/\/rows$/, async (route) => {
      const response = await route.fetch();
      onStored();
      await released;
      await route.fulfill({ response });
    });
    await form.getByRole('button', { name: 'Add to the Rota' }).click();
    await stored;
    const reloaded = page.waitForResponse((response) => response.url().endsWith(`/rotas/${published}`));
    await page.clock.fastForward('00:31');
    await reloaded;
    await expect(page.getByRole('table', { name: 'Rota', includeHidden: true })).toContainText(staffName);
    await expect(wayOut(form, 'Back')).toBeDisabled();
    await page.keyboard.press('Escape');
    await expect(form).toHaveAttribute('data-state', 'open');
    release();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });
});

test.describe('A new Staff Member being added to the Rota, on a computer', () => {
  let page: Page;
  let owner: Owner;
  let venueId: string;

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    venueId = (await createVenue(owner, { name: venueName, timeZone })).id;
    await addRole(owner, { venueId, name: 'Bartender' });
    page = await openJourneyPage(browser);
    await logIn(page, owner, venueName);
    await thisWeekShownTo(page, venueId);
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test('stays open until they are on the Rota', async ({ browserName }, testInfo) => {
    await page.getByRole('button', { name: 'Add a new Staff Member' }).click();
    const form = page.getByRole('dialog', { name: 'Add a new Staff Member', exact: true });
    await form.getByLabel('Name').fill('Jo Bloggs');
    await chooseRole(page, form, 'Bartender');
    const release = await holdSaves(page, '/rows');
    const rowSent = page.waitForRequest((request) => request.url().endsWith('/rows') && request.method() === 'POST');
    await form.getByRole('button', { name: 'Add staff member' }).click();
    await rowSent;
    await expect(wayOut(form, 'Cancel')).toBeDisabled();
    await expect(wayOut(form, 'Close')).toBeDisabled();
    await page.keyboard.press('Escape');
    await expect(form).toHaveAttribute('data-state', 'open');
    await screenshotStep(page, { browserName, testInfo, viewportOnly: true });
    release();
    await expect(form).toBeHidden();
    await expect(page.getByRole('table', { name: 'Rota' })).toContainText('Jo Bloggs');
  });
});
