import { expect, test, type Locator, type Page } from '@playwright/test';
import { addDays, daysBetween, formatLocalDate, type Venue } from '@rota-ready/shared';
import { openJourneyPage, screenshotStep } from './journey-page';
import {
  addShift,
  addStaffMember,
  createVenue,
  logIn,
  roleNamed,
  signUpOwner,
  thisWeekShownTo,
  staffMemberNamed,
  type Owner,
} from './seed';

const venueName = 'The Rose & Crown';
const rotaWeekUrl = /\/rota\/\d{4}-\d{2}-\d{2}$/;
const staffMembers = [
  { name: 'Sam Jones', role: 'Kitchen', email: 'sam@example.com', phone: '07700 900123' },
  { name: 'Jo Bloggs', role: 'Floor', email: 'jo@example.com', phone: '07700 900456' },
  { name: 'Alex Smith', role: 'Bar', email: 'alex@example.com', phone: '' },
];

test.describe.serial('Staff Members', () => {
  let page: Page;
  let owner: Owner;
  let venue: Venue;
  let nextWeek: string;

  function staffTable() {
    return page.getByRole('table', { name: 'Staff' });
  }

  function weekHeading(weekStart: string) {
    return page.getByRole('heading', {
      name: `Week of ${formatLocalDate(weekStart, { withYear: true })}`,
    });
  }

  async function openRota(weekStart: string) {
    if (!rotaWeekUrl.test(page.url())) {
      await page.getByRole('tab', { name: 'Rota' }).click();
      await page.waitForURL(rotaWeekUrl);
    }
    const shownWeek = page.url().slice(-10);
    const weeksAway = daysBetween(shownWeek, weekStart) / 7;
    const link = weeksAway > 0 ? 'Next Week' : 'Previous Week';
    for (let step = 1; step <= Math.abs(weeksAway); step++) {
      await page.getByRole('link', { name: link }).click();
      await expect(weekHeading(addDays(shownWeek, 7 * Math.sign(weeksAway) * step))).toBeVisible();
    }
    await expect(weekHeading(weekStart)).toBeVisible();
  }

  function toast() {
    return page.locator('[data-sonner-toast]');
  }

  async function dismissToasts() {
    await page.clock.fastForward(10_000);
    await expect(toast()).toHaveCount(0);
  }

  function rotaGrid() {
    return page.getByRole('table', { name: 'Rota' });
  }

  function rotaCell(staffMemberName: string, day: string, weekStart: string) {
    return rotaGrid()
      .getByRole('row', { name: staffMemberName })
      .getByRole('cell')
      .nth(1 + daysBetween(weekStart, day));
  }

  function editShiftButton(staffMemberName: string, day: string, times = '09:00–17:00') {
    return page.getByRole('button', {
      name: `Edit ${staffMemberName}'s Shift on ${formatLocalDate(day)}, ${times}`,
    });
  }

  function staffRows() {
    return staffTable().getByRole('row').filter({ has: page.getByRole('cell') });
  }

  function staffForm(submitLabel: string) {
    return page.locator('form').filter({ has: page.getByRole('button', { name: submitLabel }) });
  }

  async function chooseRole(form: Locator, name: string) {
    await form.getByRole('combobox', { name: 'Role', exact: true }).click();
    await page.getByPlaceholder('Find or add a Role').fill(name);
    await page
      .getByRole('option', { name, exact: true })
      .or(page.getByRole('option', { name: `Add "${name}"` }))
      .click();
    await expect(form.getByRole('combobox', { name: 'Role', exact: true })).toHaveText(name);
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    venue = await createVenue(owner, { name: venueName, timeZone: 'Europe/London' });
    page = await openJourneyPage(browser);
    await logIn(page, owner, venueName);
    nextWeek = addDays(await thisWeekShownTo(page, venue.id), 21);
    await page.goto(`/venues/${venue.id}`);
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, browserName, testInfo);
  });

  test('opens the Staff page with no Staff Members yet', async () => {
    await page.getByRole('tab', { name: 'Staff' }).click();
    await expect(page.getByText('No Staff Members yet. Add the first one below.')).toBeVisible();
  });

  test('rejects a Staff Member with no email address', async () => {
    const addForm = staffForm('Add staff member');
    await addForm.getByLabel('Name').fill('Alex Smith');
    await chooseRole(addForm, 'Bar');
    await addForm.getByRole('button', { name: 'Add staff member' }).click();
    await expect(addForm.getByLabel('Email')).toHaveAccessibleDescription(
      'This field is required.',
    );
  });

  test('adds three Staff Members with Enter, returning focus to Name, and lists them by name', async () => {
    const addForm = staffForm('Add staff member');
    for (const { name, role, email, phone } of staffMembers) {
      await addForm.getByLabel('Name').fill(name);
      await chooseRole(addForm, role);
      await addForm.getByLabel('Phone').fill(phone);
      await addForm.getByLabel('Email').fill(email);
      await addForm.getByLabel('Email').press('Enter');
      await expect(staffTable().getByText(name)).toBeVisible();
      await expect(addForm.getByLabel('Name')).toHaveValue('');
      await expect(addForm.getByLabel('Name')).toBeFocused();
    }
    await expect(staffRows()).toHaveCount(3);
    await expect(staffRows().first()).toContainText('Alex Smith');
  });

  test("offers to add a Role the Venue doesn't have, but not one it has in another case", async () => {
    const addForm = staffForm('Add staff member');
    await addForm.getByRole('combobox', { name: 'Role', exact: true }).click();
    const search = page.getByPlaceholder('Find or add a Role');
    await search.fill('kitchen');
    await expect(page.getByRole('option')).toHaveText(['Kitchen']);
    await search.fill('Pastry');
    await expect(page.getByRole('option')).toHaveText(['Add "Pastry"']);
    await search.press('Escape');
    await expect(addForm.getByRole('combobox', { name: 'Role', exact: true })).toHaveText('Choose a Role');
  });

  test('rejects a Staff Member whose email another Staff Member already uses', async () => {
    const addForm = staffForm('Add staff member');
    await addForm.getByLabel('Name').fill('Jo Again');
    await chooseRole(addForm, 'Bar');
    await addForm.getByLabel('Email').fill('JO@example.com');
    await addForm.getByRole('button', { name: 'Add staff member' }).click();
    await expect(addForm.getByLabel('Email')).toHaveAccessibleDescription(
      'Another Staff Member already uses this email.',
    );
  });

  test('edits a Staff Member', async () => {
    await page.getByRole('button', { name: 'Edit Sam Jones' }).click();
    const editForm = staffForm('Save changes');
    await chooseRole(editForm, 'Floor');
    await editForm.getByRole('button', { name: 'Save changes' }).click();
    await expect(
      staffRows().filter({ hasText: 'Sam Jones' }),
    ).toContainText('Floor');
  });

  test('asks for confirmation before archiving a Staff Member', async () => {
    await page.getByRole('button', { name: 'Archive Jo Bloggs' }).click();
    await expect(page.getByRole('alertdialog')).toContainText('Archive Jo Bloggs?');
  });

  test('shows an announced toast and keeps the dialog open when archiving fails before reaching the API', async () => {
    await page.route('**/archive', (route) => route.abort('internetdisconnected'));
    await page.getByRole('alertdialog').getByRole('button', { name: 'Archive' }).click();
    await expect(toast()).toHaveText('Something went wrong. Please try again.');
    await expect(page.getByRole('alertdialog')).toBeVisible();
    expect(
      await toast().evaluate((element) => element.closest('[aria-hidden="true"], [inert]') === null),
    ).toBe(true);
    await page.unroute('**/archive');
    await dismissToasts();
  });

  test('archives a Staff Member and hides them from the list', async () => {
    await page.getByRole('alertdialog').getByRole('button', { name: 'Archive' }).click();
    await expect(page.getByRole('alertdialog')).toBeHidden();
    await expect(staffRows()).toHaveCount(2);
    await expect(staffTable()).not.toContainText('Jo Bloggs');
  });

  test('keeps the archived Staff Member hidden after a reload', async () => {
    await page.reload();
    await expect(staffRows()).toHaveText([/Alex Smith/, /Sam Jones/]);
  });

  test('shows a translated message with Try again in place of the Staff page when it fails to load', async () => {
    await page.route('**/api/venues/*/staff-members', (route) =>
      route.abort('internetdisconnected'),
    );
    await page.reload();
    await expect(page.getByRole('tabpanel').getByRole('alert')).toHaveText(
      'Something went wrong. Please try again.',
    );
    await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
  });

  test("keeps the Venue's heading and tabs above the Staff page's error", async () => {
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(venueName);
    await expect(page.getByRole('tab', { name: 'Staff' })).toBeVisible();
  });

  test('loads the Staff page with Try again once the API recovers', async () => {
    await page.unroute('**/api/venues/*/staff-members');
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(staffRows()).toHaveText([/Alex Smith/, /Sam Jones/]);
  });

  test.describe('when Alex has an upcoming Shift', () => {
    test.beforeAll(async () => {
      const alex = await staffMemberNamed(owner, venue.id, 'Alex Smith');
      await addShift(owner, venue, { staffMemberId: alex.id, date: nextWeek, startTime: '09:00', endTime: '17:00' });
    });

    test('refuses to archive a Staff Member with an upcoming Shift, and says why', async () => {
      await page.getByRole('tab', { name: 'Staff' }).click();
      await page.getByRole('button', { name: 'Archive Alex Smith' }).click();
      await page.getByRole('alertdialog').getByRole('button', { name: 'Archive' }).click();
      await expect(toast()).toHaveText(
        'They still have upcoming Shifts. Delete those Shifts from the Rota first, then archive them.',
      );
      await page.keyboard.press('Escape');
      await expect(page.getByRole('alertdialog')).toBeHidden();
      await expect(staffRows()).toHaveText([/Alex Smith/, /Sam Jones/]);
      await dismissToasts();
    });

    test('archives the Staff Member once their upcoming Shift is deleted from the Rota', async () => {
      await openRota(nextWeek);
      await editShiftButton('Alex Smith', nextWeek).click();
      await page.getByRole('dialog').getByRole('button', { name: 'Delete Shift' }).click();
      await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click();
      await expect(rotaCell('Alex Smith', nextWeek, nextWeek)).toHaveText('');
      await page.getByRole('tab', { name: 'Staff' }).click();
      await page.getByRole('button', { name: 'Archive Alex Smith' }).click();
      await page.getByRole('alertdialog').getByRole('button', { name: 'Archive' }).click();
      await expect(page.getByRole('alertdialog')).toBeHidden();
      await expect(staffRows()).toHaveText([/Sam Jones/]);
    });
  });

  test('explains the Staff Member limit in place of the add form once the Venue has 15 Staff Members', async () => {
    const bar = await roleNamed(owner, venue.id, 'Bar');
    for (let number = 2; number <= 14; number++) {
      const name = `Staff Member ${String(number).padStart(2, '0')}`;
      await addStaffMember(owner, venue.id, { name, roleId: bar.id, email: `staff-${number}@example.com` });
    }
    await page.reload();
    await expect(staffRows()).toHaveCount(14);
    const addForm = staffForm('Add staff member');
    await addForm.getByLabel('Name').fill('Staff Member 15');
    await chooseRole(addForm, 'Bar');
    await addForm.getByLabel('Email').fill('staff-15@example.com');
    await addForm.getByLabel('Email').press('Enter');
    await expect(staffTable().getByText('Staff Member 15')).toBeVisible();
    await expect(staffRows()).toHaveCount(15);
    await expect(
      page.getByRole('heading', { name: "This Venue's Plan allows up to 15 Staff Members" }),
    ).toBeVisible();
    await expect(
      page.getByText(
        'You have 15 Staff Members. Archive someone who has left to add someone new. Pro, coming soon, removes the limit.',
      ),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: 'Add staff member' })).toHaveCount(0);
  });

  test('offers the add form again once a Staff Member is archived', async () => {
    await page.getByRole('button', { name: 'Archive Staff Member 15' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Archive' }).click();
    await expect(staffRows()).toHaveCount(14);
    await expect(page.getByRole('button', { name: 'Add staff member' })).toBeVisible();
    await expect(
      page.getByRole('heading', { name: "This Venue's Plan allows up to 15 Staff Members" }),
    ).toHaveCount(0);
  });
});
