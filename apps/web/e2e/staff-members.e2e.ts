import { expect, test, type Locator, type Page } from '@playwright/test';
import { addDays, daysBetween, formatLocalDate, type Venue } from '@rota-ready/shared';
import {
  fastForwardOnceApiIsIdle,
  openJourneyPage,
  screenshotCloseUp,
  screenshotStep,
  mostToastsShownWhileTimePasses,
} from './journey-page';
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
  weekHeadingName,
} from './seed';

const venueName = 'The Rose & Crown';
const rotaWeekUrl = /\/rota\/\d{4}-\d{2}-\d{2}$/;
const staffMembers = [
  { name: 'Sam Jones', role: 'Kitchen', email: 'sam@example.com', phone: '07700 900123' },
  { name: 'Jo Bloggs', role: 'Floor', email: 'jo@example.com', phone: '07700 900456' },
  { name: 'Alex Smith', role: 'Bar', email: 'alex@example.com', phone: '' },
];

async function textLeftInPlainEnglish(root: Locator): Promise<string[]> {
  return root.evaluate((element) => {
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    const texts: string[] = [];
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const text = node.textContent?.trim();
      if (text) {
        texts.push(text);
      }
    }
    return texts.filter((text) => !/^\[.*\]$/s.test(text));
  });
}

type StaffMemberDay = { staffMemberName: string; day: string };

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
      name: weekHeadingName(weekStart),
    });
  }

  async function openRota(weekStart: string) {
    if (!rotaWeekUrl.test(page.url())) {
      await page.getByRole('tab', { name: 'Rota' }).click();
      await page.waitForURL(rotaWeekUrl);
    }
    const shownWeek = page.url().slice(-10);
    const weeksAway = daysBetween({ from: shownWeek, to: weekStart }) / 7;
    const link = weeksAway > 0 ? 'Next Week' : 'Previous Week';
    for (let step = 1; step <= Math.abs(weeksAway); step++) {
      await page.getByRole('link', { name: link }).click();
      const direction = Math.sign(weeksAway);
      await expect(weekHeading(addDays(shownWeek, 7 * direction * step))).toBeVisible();
    }
    await expect(weekHeading(weekStart)).toBeVisible();
  }

  function toast() {
    return page.locator('[data-sonner-toast]');
  }

  async function dismissToasts() {
    await fastForwardOnceApiIsIdle(page, 10_000);
    await expect(toast()).toHaveCount(0);
  }

  function rotaGrid() {
    return page.getByRole('table', { name: 'Rota' });
  }

  function rotaCell({ staffMemberName, day }: StaffMemberDay, weekStart: string) {
    return rotaGrid()
      .getByRole('row', { name: staffMemberName })
      .getByRole('cell')
      .nth(1 + daysBetween({ from: weekStart, to: day }));
  }

  function editShiftButton({ staffMemberName, day }: StaffMemberDay, times = '09:00–17:00') {
    return page.getByRole('button', {
      name: `Edit ${staffMemberName}'s Shift on ${formatLocalDate(day)}, ${times}`,
    });
  }

  function staffRows() {
    return staffTable()
      .getByRole('row')
      .filter({ has: page.getByRole('cell') });
  }

  function staffRow(name: string) {
    return staffRows().filter({ hasText: name });
  }

  function openRow() {
    return staffTable().locator('section');
  }

  function sectionTrigger(title: 'Details' | 'Roles') {
    return openRow().getByRole('button', { name: new RegExp(`^${title}`) });
  }

  async function roleId(name: string) {
    return (await roleNamed(owner, { venueId: venue.id, name })).id;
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

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo });
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test('opens the Staff page with no Staff Members yet', async () => {
    await page.getByRole('tab', { name: 'Staff' }).click();
    await expect(page.getByText('No Staff Members yet. Add the first one below.')).toBeVisible();
  });

  test('opens the Rota before there are any Staff Members, then returns to the Staff page', async () => {
    await page.getByRole('tab', { name: 'Rota' }).click();
    await expect(page).toHaveURL(rotaWeekUrl);
    await page.getByRole('tab', { name: 'Staff' }).click();
  });

  test('rejects a wrongly typed email address', async () => {
    const newStaffForm = staffForm('Add staff member');
    await newStaffForm.getByLabel('Name').fill('Alex Smith');
    await chooseRole(newStaffForm, 'Bar');
    await newStaffForm.getByLabel('Email').fill('alex-at-example');
    await newStaffForm.getByRole('button', { name: 'Add staff member' }).click();
    await expect(newStaffForm.getByLabel('Email')).toHaveAccessibleDescription('Enter a valid email address.');
    await newStaffForm.getByLabel('Name').clear();
    await newStaffForm.getByLabel('Email').clear();
  });

  test('adds three Staff Members with Enter, returning focus to Name, and lists them by name', async () => {
    const newStaffForm = staffForm('Add staff member');
    for (const { name, role, email, phone } of staffMembers) {
      await newStaffForm.getByLabel('Name').fill(name);
      await chooseRole(newStaffForm, role);
      await newStaffForm.getByLabel('Phone').fill(phone);
      await newStaffForm.getByLabel('Email').fill(email);
      await newStaffForm.getByLabel('Email').press('Enter');
      await expect(staffTable().getByText(name)).toBeVisible();
      await expect(newStaffForm.getByLabel('Name')).toHaveValue('');
      await expect(newStaffForm.getByLabel('Name')).toBeFocused();
    }
    await expect(staffRows()).toHaveCount(3);
    await expect(staffRows().first()).toContainText('Alex Smith');
  });

  test('lists all three on the Rota without a reload', async () => {
    await page.getByRole('tab', { name: 'Rota' }).click();
    await page.waitForURL(rotaWeekUrl);
    for (const { name } of staffMembers) {
      await expect(page.getByRole('table', { name: 'Rota' }).getByRole('row', { name })).toBeVisible();
    }
    await page.getByRole('tab', { name: 'Staff' }).click();
  });

  test("offers to add a Role the Venue doesn't have, but not one it has in another case", async () => {
    const newStaffForm = staffForm('Add staff member');
    await newStaffForm.getByRole('combobox', { name: 'Role', exact: true }).click();
    const search = page.getByPlaceholder('Find or add a Role');
    await search.fill('kitchen');
    await expect(page.getByRole('option')).toHaveText(['Kitchen']);
    await search.fill('Pastry');
    await expect(page.getByRole('option')).toHaveText(['Add "Pastry"']);
    await search.press('Escape');
    await expect(newStaffForm.getByRole('combobox', { name: 'Role', exact: true })).toHaveText('Choose a Role');
  });

  test('rejects a Staff Member whose email another Staff Member already uses', async () => {
    const newStaffForm = staffForm('Add staff member');
    await newStaffForm.getByLabel('Name').fill('Jo Again');
    await chooseRole(newStaffForm, 'Bar');
    await newStaffForm.getByLabel('Email').fill('JO@example.com');
    await newStaffForm.getByRole('button', { name: 'Add staff member' }).click();
    await expect(newStaffForm.getByLabel('Email')).toHaveAccessibleDescription(
      'Another Staff Member already uses this email.',
    );
  });

  test("shows each Staff Member's usual Role as a badge in the Roles column", async () => {
    await expect(staffRow('Sam Jones').getByRole('cell').nth(1)).toHaveText('Kitchen (usual)');
  });

  test('opens Details from the Name cell with Name focused', async () => {
    await staffRow('Sam Jones')
      .getByRole('button', { name: "Sam Jones sam@example.com, edit Sam Jones's details", exact: true })
      .click();
    await expect(sectionTrigger('Details')).toHaveAttribute('aria-expanded', 'true');
    await expect(sectionTrigger('Roles')).toHaveAttribute('aria-expanded', 'false');
    await expect(openRow().getByLabel('Name')).toBeFocused();
  });

  test('saves the details on their own and shows them in the Details header', async () => {
    await openRow().getByLabel('Phone (optional)').fill('07700 900999');
    await openRow().getByRole('button', { name: 'Save details' }).click();
    await expect(sectionTrigger('Details')).toHaveAttribute('aria-expanded', 'false');
    await expect(sectionTrigger('Details')).toContainText('sam@example.com · 07700 900999');
    await expect(sectionTrigger('Details')).toBeFocused();
  });

  test('closes the row and returns focus to its Edit button', async () => {
    await openRow().getByRole('button', { name: 'Close Sam Jones' }).click();
    await expect(openRow()).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Edit Sam Jones', exact: true })).toBeFocused();
  });

  test("opens Roles from the Roles cell, with the Venue's Roles as checkboxes and a hint about cover", async () => {
    await staffRow('Sam Jones').getByRole('button', { name: "Kitchen, edit Sam Jones's Roles", exact: true }).click();
    await expect(sectionTrigger('Roles')).toHaveAttribute('aria-expanded', 'true');
    await expect(sectionTrigger('Details')).toHaveAttribute('aria-expanded', 'false');
    await expect(openRow().getByRole('checkbox')).toHaveCount(3);
    await expect(openRow().getByRole('checkbox', { name: 'Kitchen' })).toBeChecked();
    await expect(openRow().getByRole('checkbox', { name: 'Bar' })).toBeFocused();
    await expect(openRow().getByRole('checkbox', { name: 'Bar' })).toHaveAccessibleDescription(
      'Add any Role they cover, like Head Chef for your Sous Chef.',
    );
  });

  test('asks for at least one Role when every Role is unticked', async () => {
    await openRow().getByRole('checkbox', { name: 'Kitchen' }).click();
    await openRow().getByRole('button', { name: 'Save Roles' }).click();
    await expect(openRow().getByRole('checkbox', { name: 'Kitchen' })).toHaveAccessibleDescription(
      'Add any Role they cover, like Head Chef for your Sous Chef. Tick at least one Role.',
    );
  });

  test('gives Sam a second Role, keeping Kitchen as the usual Role', async () => {
    await openRow().getByRole('checkbox', { name: 'Kitchen' }).click();
    await openRow().getByRole('checkbox', { name: 'Floor' }).click();
    await expect(openRow().getByLabel('Usual Role')).toHaveValue(await roleId('Kitchen'));
    await openRow().getByRole('button', { name: 'Save Roles' }).click();
    await expect(sectionTrigger('Roles')).toHaveAttribute('aria-expanded', 'false');
    await expect(sectionTrigger('Roles')).toContainText('Kitchen (usual) Floor');
  });

  test("shows both of Sam's Roles in the table, usual Role first", async ({ browserName }, testInfo) => {
    await openRow().getByRole('button', { name: 'Close Sam Jones' }).click();
    await expect(staffRow('Sam Jones').getByRole('cell').nth(1)).toHaveText('Kitchen (usual) Floor');
    await expect(staffRow('Sam Jones').getByRole('cell').nth(1).getByRole('button')).toHaveAccessibleName(
      "Kitchen, Floor, edit Sam Jones's Roles",
    );
    await screenshotCloseUp(staffTable(), { name: 'staff-table', browserName, testInfo });
  });

  test("keeps Sam's Roles after a reload", async () => {
    await page.reload();
    await expect(staffRow('Sam Jones').getByRole('cell').nth(1)).toHaveText('Kitchen (usual) Floor');
  });

  test("lists Sam's Roles for a new Shift, usual Role at the top, then the Department's other Role to give them", async () => {
    await openRota(nextWeek);
    await expect(page.getByLabel('Add a row')).toHaveCount(0);
    await page.getByRole('button', { name: `Add Shift for Sam Jones, ${formatLocalDate(nextWeek)}` }).click();
    const dialog = page.getByRole('dialog', { name: 'Add a Shift' });
    const role = dialog.getByLabel('Role', { exact: true });
    await expect(role.getByRole('option')).toHaveText(['Kitchen (usual)', 'Floor', 'Bar', 'New Role…']);
    await expect(role.locator('optgroup[label="Give Sam Jones a Role"]').getByRole('option')).toHaveText(['Bar']);
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await page.getByRole('tab', { name: 'Staff' }).click();
  });

  test('opens, saves and closes a section with the keyboard alone', async () => {
    await page.getByRole('button', { name: 'Edit Jo Bloggs', exact: true }).focus();
    await page.keyboard.press('Enter');
    await expect(openRow().getByLabel('Name')).toBeFocused();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    await expect(openRow().getByLabel('Phone (optional)')).toBeFocused();
    await page.keyboard.press('ControlOrMeta+a');
    await page.keyboard.type('07700 900111');
    await page.keyboard.press('Enter');
    await expect(sectionTrigger('Details')).toContainText('jo@example.com · 07700 900111');
    await expect(sectionTrigger('Details')).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Enter');
    await expect(openRow()).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Edit Jo Bloggs', exact: true })).toBeFocused();
  });

  test('asks for confirmation before archiving a Staff Member', async () => {
    await page.getByRole('button', { name: 'Archive Jo Bloggs' }).click();
    await expect(page.getByRole('alertdialog')).toContainText('Archive Jo Bloggs?');
  });

  test('shows the announced down banner, not a toast, and keeps the dialog open when archiving fails before reaching the API', async () => {
    const downBanner = page.getByRole('alert').filter({ hasText: "Can't reach Rota Ready. Trying again…" });
    await page.route('**/archive', (route) => route.abort('internetdisconnected'));
    await page.getByRole('alertdialog').getByRole('button', { name: 'Archive' }).click();
    await expect(downBanner).toBeVisible();
    await expect(page.getByRole('alertdialog')).toBeVisible();
    expect(await downBanner.evaluate((element) => element.closest('[aria-hidden="true"], [inert]') === null)).toBe(
      true,
    );
    expect(await mostToastsShownWhileTimePasses(page, 1000)).toBe(0);
    await page.unroute('**/archive');
    await page.clock.fastForward(5000);
    await expect(toast().filter({ hasText: 'Back online' })).toBeVisible({ timeout: 15_000 });
    await dismissToasts();
  });

  test('archives a Staff Member and hides them from the list', async () => {
    const archived = page.waitForResponse('**/archive');
    await page.getByRole('alertdialog').getByRole('button', { name: 'Archive' }).click();
    await archived;
    await expect(page.getByRole('alertdialog')).toBeHidden();
    await expect(staffRows()).toHaveCount(2);
    await expect(staffTable()).not.toContainText('Jo Bloggs');
  });

  test('keeps the archived Staff Member hidden after a reload', async () => {
    await page.reload();
    await expect(staffRows()).toHaveText([/Alex Smith/, /Sam Jones/]);
  });

  test('shows a translated message with Try again in place of the Staff page when it fails to load', async ({
    browserName,
  }, testInfo) => {
    await page.route('**/api/venues/*/staff-members', (route) =>
      route.fulfill({ status: 500, json: { code: 'internal_error' } }),
    );
    await page.reload();
    const message = page.getByRole('tabpanel').getByRole('alert');
    await expect(message.getByRole('heading', { level: 2 })).toHaveText("This page didn't load");
    await expect(message).toContainText('Something went wrong on our side. Please try again.');
    await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
    await screenshotCloseUp(page.getByRole('main'), { name: 'page-load-error-in-tabs', browserName, testInfo });
  });

  test("keeps the Venue's heading and tabs above the Staff page's error", async () => {
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(venueName);
    await expect(page.getByRole('tab', { name: 'Staff' })).toBeVisible();
  });

  test('moves focus to the message when Try again fails too', async () => {
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(page.getByRole('heading', { name: "This page didn't load" })).toBeFocused();
  });

  async function startASlowTryAgain() {
    const held = Promise.withResolvers<undefined>();
    await page.route(
      '**/api/venues/*/staff-members',
      async (route) => {
        await held.promise;
        await route.fallback();
      },
      { times: 1 },
    );
    await page.getByRole('button', { name: 'Try again' }).click();
    return async function answerIt() {
      const answered = page.waitForResponse('**/api/venues/*/staff-members');
      held.resolve(undefined);
      await (await answered).finished();
      await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    };
  }

  test('leaves focus on another control the user moved to while Try again was still running', async () => {
    const answerIt = await startASlowTryAgain();
    await page.getByRole('tab', { name: 'Rota' }).focus();
    await answerIt();
    await expect(page.getByRole('heading', { name: "This page didn't load" })).toBeVisible();
    await expect(page.getByRole('tab', { name: 'Rota' })).toBeFocused();
  });

  test('leaves focus on Settings when it is clicked while Try again is still running', async () => {
    const answerIt = await startASlowTryAgain();
    await page.getByRole('tab', { name: 'Settings' }).click();
    await expect(page.getByRole('tab', { name: 'Settings' })).toHaveAttribute('aria-selected', 'true');
    await answerIt();
    await expect(page.getByRole('tab', { name: 'Settings' })).toBeFocused();
    await page.getByRole('tab', { name: 'Staff' }).click();
    await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
  });

  test('loads the Staff page with Try again once the API recovers, and moves focus to it', async () => {
    await page.unroute('**/api/venues/*/staff-members');
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(staffRows()).toHaveText([/Alex Smith/, /Sam Jones/]);
    await expect(page.getByRole('main')).toBeFocused();
  });

  test.describe('when Alex has an upcoming Shift', () => {
    test.beforeAll(async () => {
      const alex = await staffMemberNamed(owner, { venueId: venue.id, name: 'Alex Smith' });
      await addShift(owner, venue, { staffMemberId: alex.id, date: nextWeek, startTime: '09:00', endTime: '17:00' });
    });

    test('refuses to archive a Staff Member with an upcoming Shift, and says why', async () => {
      await page.getByRole('tab', { name: 'Staff' }).click();
      await page.getByRole('button', { name: 'Archive Alex Smith' }).click();
      await page.getByRole('alertdialog').getByRole('button', { name: 'Archive' }).click();
      await expect(page.getByRole('alertdialog').getByRole('alert')).toHaveText(
        'They still have upcoming Shifts. Delete those Shifts from the Rota first, then archive them.',
      );
      await expect(toast()).toHaveCount(0);
      await expect(page.getByRole('alertdialog').getByRole('button', { name: 'Archive' })).toBeEnabled();
      await page.keyboard.press('Escape');
      await expect(page.getByRole('alertdialog')).toBeHidden();
      await expect(page.getByRole('button', { name: 'Archive Alex Smith' })).toBeFocused();
      await expect(staffRows()).toHaveText([/Alex Smith/, /Sam Jones/]);
    });

    test('says on a lasting toast with Try again that an Archive closed while it ran was refused', async ({
      browserName,
    }, testInfo) => {
      const held = Promise.withResolvers<undefined>();
      await page.route('**/archive', async (route) => {
        await held.promise;
        await route.continue();
      });
      await page.getByRole('button', { name: 'Archive Alex Smith' }).click();
      const confirmation = page.getByRole('alertdialog');
      await confirmation.getByRole('button', { name: 'Archive' }).click();
      await expect(confirmation.getByRole('button', { name: 'Archive' })).toBeDisabled();
      await screenshotCloseUp(confirmation, { name: 'confirm-running', browserName, testInfo });
      await confirmation.getByRole('button', { name: 'Close' }).click();
      await expect(confirmation).toBeHidden();
      held.resolve(undefined);
      const notDone = page
        .locator('[data-sonner-toast][data-removed="false"]')
        .filter({ hasText: 'Not done: Archive Alex Smith?' });
      await expect(notDone).toContainText('They still have upcoming Shifts.');
      await page.clock.fastForward(60_000);
      await expect(notDone).toBeVisible();
      await screenshotCloseUp(notDone, { name: 'not-done-toast', browserName, testInfo });
      await page.unroute('**/archive');
      const retried = page.waitForResponse('**/archive');
      await notDone.getByRole('button', { name: 'Try again' }).click();
      expect((await retried).status()).toBe(409);
      await expect(notDone).toHaveCount(1);
      await notDone.getByRole('button', { name: 'Close' }).click();
      await expect(toast()).toHaveCount(0);
    });

    test('keeps Confirm busy, and sends nothing twice, when a running Archive is asked for again', async () => {
      const held = Promise.withResolvers<undefined>();
      let sent = 0;
      await page.route('**/archive', async (route) => {
        sent += 1;
        await held.promise;
        await route.continue();
      });
      const archiveAlex = page.getByRole('button', { name: 'Archive Alex Smith' });
      const confirmation = page.getByRole('alertdialog');
      await archiveAlex.click();
      await confirmation.getByRole('button', { name: 'Archive' }).click();
      await confirmation.getByRole('button', { name: 'Close' }).click();
      await expect(confirmation).toBeHidden();
      await archiveAlex.click();
      await expect(confirmation.getByRole('button', { name: 'Archive' })).toBeDisabled();
      await expect(confirmation.getByRole('button', { name: 'Close' })).toBeVisible();
      held.resolve(undefined);
      await expect(confirmation.getByRole('alert')).toContainText('They still have upcoming Shifts.');
      await expect(toast()).toHaveCount(0);
      expect(sent).toBe(1);
      await page.unroute('**/archive');
      await page.keyboard.press('Escape');
      await expect(confirmation).toBeHidden();
    });

    test('closes only the Not done toast whose Close is clicked', async () => {
      const failNext: (() => void)[] = [];
      await page.route('**/archive', async (route) => {
        const held = Promise.withResolvers<undefined>();
        failNext.push(() => held.resolve(undefined));
        await held.promise;
        await route.fulfill({ status: 500, json: { code: 'internal_error' } });
      });
      const confirmation = page.getByRole('alertdialog');
      for (const name of ['Alex Smith', 'Sam Jones']) {
        await page.getByRole('button', { name: `Archive ${name}` }).click();
        await confirmation.getByRole('button', { name: 'Archive' }).click();
        await confirmation.getByRole('button', { name: 'Close' }).click();
        await expect(confirmation).toBeHidden();
      }
      await expect.poll(() => failNext.length).toBe(2);
      failNext[0]?.();
      await expect(toast()).toHaveCount(1);
      failNext[1]?.();
      await expect(toast()).toHaveCount(2);
      const alexNotDone = toast().filter({ hasText: 'Not done: Archive Alex Smith?' });
      const samNotDone = toast().filter({ hasText: 'Not done: Archive Sam Jones?' });
      await samNotDone.getByRole('button', { name: 'Close' }).click();
      await expect(samNotDone).toHaveCount(0);
      await expect(alexNotDone).toBeVisible();
      await alexNotDone.getByRole('button', { name: 'Close' }).click();
      await expect(toast()).toHaveCount(0);
      await page.unroute('**/archive');
    });

    test('archives the Staff Member once their upcoming Shift is deleted from the Rota', async () => {
      await openRota(nextWeek);
      await editShiftButton({ staffMemberName: 'Alex Smith', day: nextWeek }).click();
      await page.getByRole('dialog').getByRole('button', { name: 'Delete Shift' }).click();
      await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click();
      await expect(rotaCell({ staffMemberName: 'Alex Smith', day: nextWeek }, nextWeek)).toHaveText('');
      await page.getByRole('tab', { name: 'Staff' }).click();
      await page.getByRole('button', { name: 'Archive Alex Smith' }).click();
      await page.getByRole('alertdialog').getByRole('button', { name: 'Archive' }).click();
      await expect(page.getByRole('alertdialog')).toBeHidden();
      await expect(staffRows()).toHaveText([/Sam Jones/]);
    });
  });

  test('explains the Staff Member limit in place of the add form once the Venue has 15 Staff Members', async () => {
    const bar = await roleNamed(owner, { venueId: venue.id, name: 'Bar' });
    for (let number = 2; number <= 14; number++) {
      const name = `Staff Member ${String(number).padStart(2, '0')}`;
      await addStaffMember(owner, venue.id, { name, roleId: bar.id, email: `staff-${number}@example.com` });
    }
    await page.reload();
    await expect(staffRows()).toHaveCount(14);
    const newStaffForm = staffForm('Add staff member');
    await newStaffForm.getByLabel('Name').fill('Staff Member 15');
    await chooseRole(newStaffForm, 'Bar');
    await newStaffForm.getByLabel('Email').fill('staff-15@example.com');
    await newStaffForm.getByLabel('Email').press('Enter');
    await expect(staffTable().getByText('Staff Member 15', { exact: true })).toBeVisible();
    await expect(staffRows()).toHaveCount(15);
    await expect(page.getByRole('heading', { name: "This Venue's Plan allows up to 15 Staff Members" })).toBeVisible();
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
    await expect(page.getByRole('heading', { name: "This Venue's Plan allows up to 15 Staff Members" })).toHaveCount(0);
  });

  test("shows an opened row as pseudo-text with ?lng=pseudo, apart from Sam's details and the Role names", async () => {
    await page.goto(`/venues/${venue.id}/staff?lng=pseudo`);
    const table = page.getByRole('table');
    await table.getByRole('row').filter({ hasText: 'Sam Jones' }).getByRole('cell').nth(1).getByRole('button').click();
    const opened = table.locator('section');
    await expect(opened.getByRole('checkbox')).toHaveCount(3);
    const enteredByTheOwner = new Set(['Sam Jones', 'Bar', 'Floor', 'Kitchen']);
    expect(await textLeftInPlainEnglish(table.getByRole('row').first())).toEqual([]);
    expect((await textLeftInPlainEnglish(opened)).filter((text) => !enteredByTheOwner.has(text))).toEqual([]);
  });
});
