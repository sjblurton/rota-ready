import { expect, test, type Page, type Route } from '@playwright/test';
import { addDays, formatLocalDate, rotaSchema } from '@rota-ready/shared';
import { STUB_HOLD_AFTER_ONE_SHIFT } from './anthropic-stub';
import { openJourneyPage, phoneOptions, screenshotCloseUp, screenshotStep } from './journey-page';
import {
  addDepartment,
  addRole,
  addRoleToDepartment,
  addShift,
  addShiftNeed,
  addStaffMember,
  archiveStaffMember,
  askForCoverAsStaffMember,
  changeShift,
  deleteShift,
  createVenue,
  firstDepartmentPath,
  logIn,
  publishWeek,
  putVenueOnPlan,
  signUpOwner,
  staffLinkOf,
  thisWeekShownTo,
  type Owner,
} from './seed';

const venueName = 'The Clean Slate';
const timeZone = 'Europe/London';

let page: Page;
let owner: Owner;
let venueId: string;
let samId: string;
let departmentPath: string;
let plannedWeek: string;

test.beforeAll(async ({ browser, baseURL }) => {
  owner = await signUpOwner(baseURL);
  venueId = (await createVenue(owner, { name: venueName, timeZone })).id;
  await putVenueOnPlan(venueId, 'preview');
  const floorRoleId = (await addRole(owner, { venueId, name: 'Floor' })).id;
  samId = (await addStaffMember(owner, venueId, { name: 'Sam Jones', roleId: floorRoleId })).id;
  const need = { roleId: floorRoleId, weekday: 1, startTime: '09:00', endTime: '17:00', headcount: 1 };
  await addShiftNeed(owner, venueId, need);
  departmentPath = await firstDepartmentPath(owner, venueId);
  page = await openJourneyPage(browser);
  await logIn(page, owner, venueName);
  plannedWeek = addDays(await thisWeekShownTo(page, venueId), 14);
});

test.afterEach(async ({ browserName }, testInfo) => {
  await screenshotStep(page, { browserName, testInfo });
});

test.afterAll(async () => {
  await page.close();
  await owner.api.dispose();
});

test.describe.serial('when the Week has drafted Shifts and one of the Owner’s', () => {
  test.beforeAll(async () => {
    await openDraftedWeek(plannedWeek);
  });

  test('Draft with AI offers to clear the drafted Shifts', async ({ browserName }, testInfo) => {
    await page.getByRole('button', { name: 'Draft with AI' }).click();
    await expect(page.getByRole('button', { name: 'Clear Shifts drafted by AI' })).toBeVisible();
    await screenshotCloseUp(page.getByRole('region', { name: 'Draft with AI' }), {
      name: 'can-clear',
      browserName,
      testInfo,
    });
  });

  test('Clear asks with the counts', async ({ browserName }, testInfo) => {
    await page.getByRole('button', { name: 'Clear Shifts drafted by AI' }).click();
    await expect(page.getByRole('alertdialog')).toContainText('Remove 3 Shifts drafted by AI?');
    await expect(page.getByRole('alertdialog')).toContainText('Your other Shift stays.');
    await screenshotCloseUp(page.getByRole('alertdialog'), { name: 'question', browserName, testInfo });
  });

  test('Cancel keeps the drafted Shifts', async () => {
    await page.getByRole('alertdialog').getByRole('button', { name: 'Cancel' }).click();
    await expect(page.getByRole('table').getByText('Drafted by AI', { exact: true })).toHaveCount(3);
  });

  test('Remove Shifts takes the drafted Shifts off the Rota', async ({ browserName }, testInfo) => {
    await page.getByRole('button', { name: 'Clear Shifts drafted by AI' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Remove Shifts' }).click();
    await expect(page.getByRole('table').getByText('Drafted by AI', { exact: true })).toHaveCount(0);
    await expect(page.getByRole('table').getByRole('button', { name: /^Edit Sam Jones's Shift on / })).toHaveCount(1);
    await expect(
      page
        .getByRole('region', { name: 'Draft with AI' })
        .getByRole('paragraph')
        .filter({ hasText: 'Removed 3 Shifts drafted by AI' }),
    ).toBeVisible();
    await expect(
      page.getByRole('region', { name: 'Draft with AI' }).getByLabel('Instructions for this Week (optional)'),
    ).toBeFocused();
    await screenshotCloseUp(page.getByRole('region', { name: 'Draft with AI' }), {
      name: 'removed',
      browserName,
      testInfo,
    });
  });
});

test.describe.serial('when a drafted Shift is edited while the question is open', () => {
  let week: string;

  test.beforeAll(async () => {
    week = addDays(plannedWeek, 7);
    await openDraftedWeek(week);
    await page.getByRole('button', { name: 'Draft with AI' }).click();
    await page.getByRole('button', { name: 'Clear Shifts drafted by AI' }).click();
    await expect(page.getByRole('alertdialog')).toContainText('Remove 3 Shifts drafted by AI?');
    const response = await owner.api.get(`${departmentPath}/rotas/${week}`);
    const first = rotaSchema.parse(await response.json()).shifts.find(({ drafted }) => drafted);
    if (!first) {
      throw new Error('The draft added no Shift');
    }
    await changeShift(owner, { venueId, shift: first, changes: { notes: 'Keep me' } });
  });

  test('Remove Shifts says nothing was removed', async ({ browserName }, testInfo) => {
    await page.getByRole('alertdialog').getByRole('button', { name: 'Remove Shifts' }).click();
    const changed = page.getByRole('alertdialog', { name: 'This Rota has changed' });
    await expect(changed).toContainText('Nothing was removed.');
    await screenshotCloseUp(changed, { name: 'rota-changed-clear', browserName, testInfo });
  });

  test('it shows the edit', async () => {
    await expect(page.getByRole('alertdialog', { name: 'This Rota has changed' })).toContainText(
      'Notes: Keep me (was no notes)',
    );
  });

  test('OK keeps every Shift', async () => {
    await page.getByRole('alertdialog').getByRole('button', { name: 'OK' }).click();
    await expect(page.getByRole('table').getByRole('button', { name: /^Edit Sam Jones's Shift on / })).toHaveCount(4);
  });

  test('focus is on Clear Shifts drafted by AI', async () => {
    await expect(page.getByRole('button', { name: 'Clear Shifts drafted by AI' })).toBeFocused();
  });

  test('Clear asks again without the edited Shift', async () => {
    await page.getByRole('button', { name: 'Clear Shifts drafted by AI' }).click();
    await expect(page.getByRole('alertdialog')).toContainText('Remove 2 Shifts drafted by AI?');
  });

  test('Remove Shifts then keeps the edited Shift', async () => {
    await page.getByRole('alertdialog').getByRole('button', { name: 'Remove Shifts' }).click();
    await expect(page.getByRole('table').getByRole('button', { name: /^Edit Sam Jones's Shift on / })).toHaveCount(2);
    await expect(page.getByRole('table').getByText('Keep me')).toBeVisible();
  });
});

test.describe.serial('when the Owner clears a draft made in the panel', () => {
  test.beforeAll(async () => {
    await page.goto(`/venues/${venueId}/rota/${addDays(plannedWeek, 28)}`);
    await page.getByRole('button', { name: 'Draft with AI' }).click();
    await page
      .getByRole('region', { name: 'Draft with AI' })
      .getByRole('button', { name: 'Draft', exact: true })
      .click();
    await expect(
      page
        .getByRole('region', { name: 'Draft with AI' })
        .getByRole('paragraph')
        .filter({ hasText: 'Finished: 3 Shifts added' }),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Clear Shifts drafted by AI' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Remove Shifts' }).click();
    await expect(page.getByRole('table').getByText('Drafted by AI', { exact: true })).toHaveCount(0);
    await page.getByRole('button', { name: 'Draft with AI' }).click();
    await expect(page.getByRole('region', { name: 'Draft with AI' })).toHaveCount(0);
  });

  test('the reopened panel says nothing about the cleared draft', async () => {
    await page.getByRole('button', { name: 'Draft with AI' }).click();
    await expect(page.getByRole('region', { name: 'Draft with AI' }).getByText('drafts left this month')).toBeVisible();
    await expect(page.getByRole('region', { name: 'Draft with AI' }).getByText(/Finished/)).toHaveCount(0);
  });

  test('the reopened panel shows no reply from the cleared draft', async () => {
    await expect(page.getByRole('region', { name: 'Draft with AI' }).getByRole('status')).toHaveText('');
  });
});

test.describe.serial('when the Owner clears a stopped draft', () => {
  test.beforeAll(async () => {
    await page.goto(`/venues/${venueId}/rota/${addDays(plannedWeek, 35)}`);
    await page.getByRole('button', { name: 'Draft with AI' }).click();
    const panel = page.getByRole('region', { name: 'Draft with AI' });
    await panel.getByLabel('Instructions for this Week (optional)').fill(STUB_HOLD_AFTER_ONE_SHIFT);
    await panel.getByRole('button', { name: 'Draft', exact: true }).click();
    await expect(panel.getByRole('paragraph').filter({ hasText: '1 Shift added' })).toBeVisible();
    await panel.getByRole('button', { name: 'Stop' }).click();
    await page.getByRole('button', { name: 'Clear Shifts drafted by AI' }).click();
  });

  test('Remove Shift leaves Retry', async () => {
    await page.getByRole('alertdialog').getByRole('button', { name: 'Remove Shift' }).click();
    const panel = page.getByRole('region', { name: 'Draft with AI' });
    await expect(panel.getByRole('paragraph').filter({ hasText: 'Removed 1 Shift' })).toBeVisible();
    await expect(panel.getByRole('paragraph').filter({ hasText: 'Stopped' })).toHaveCount(0);
    await expect(panel.getByRole('button', { name: 'Retry' })).toBeVisible();
  });
});

test.describe.serial('when every drafted Shift is deleted while the question is open', () => {
  test.beforeAll(async () => {
    const week = addDays(plannedWeek, 42);
    await page.goto(`/venues/${venueId}/rota/${week}`);
    await page.getByRole('button', { name: 'Draft with AI' }).click();
    const panel = page.getByRole('region', { name: 'Draft with AI' });
    await panel.getByRole('button', { name: 'Draft', exact: true }).click();
    await expect(panel.getByRole('paragraph').filter({ hasText: 'Finished: 3 Shifts added' })).toBeVisible();
    await page.getByRole('button', { name: 'Clear Shifts drafted by AI' }).click();
    const response = await owner.api.get(`${departmentPath}/rotas/${week}`);
    const { shifts } = rotaSchema.parse(await response.json());
    for (const shift of shifts) {
      await deleteShift(owner, { venueId, shift });
    }
  });

  test('Remove Shifts leaves what the draft said', async () => {
    await page.getByRole('alertdialog').getByRole('button', { name: 'Remove Shifts' }).click();
    const panel = page.getByRole('region', { name: 'Draft with AI' });
    await expect(panel.getByRole('paragraph').filter({ hasText: 'No Shifts removed' })).toBeVisible();
    await expect(panel.getByRole('paragraph').filter({ hasText: 'Finished: 3 Shifts added' })).toBeVisible();
  });
});

test.describe.serial('when the Owner drafts again while a clear is still being sent', () => {
  let held: Route;

  test.beforeAll(async () => {
    await openDraftedWeek(addDays(plannedWeek, 49));
    await page.getByRole('button', { name: 'Draft with AI' }).click();
    await page.route('**/drafted-shifts', (route) => {
      held = route;
    });
    await page.getByRole('button', { name: 'Clear Shifts drafted by AI' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Remove Shifts' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Close' }).click();
    const panel = page.getByRole('region', { name: 'Draft with AI' });
    await panel.getByRole('button', { name: 'Draft', exact: true }).click();
    await expect(panel.getByRole('paragraph').filter({ hasText: 'Finished: 0 Shifts added' })).toBeVisible();
  });

  test.afterAll(async () => {
    await page.unroute('**/drafted-shifts');
  });

  test('the late clear leaves what the new draft said', async () => {
    await held.continue();
    await expect(page.getByRole('table').getByText('Drafted by AI', { exact: true })).toHaveCount(0);
    const panel = page.getByRole('region', { name: 'Draft with AI' });
    await expect(panel.getByRole('paragraph').filter({ hasText: 'Finished: 0 Shifts added' })).toBeVisible();
    await expect(panel.getByRole('paragraph').filter({ hasText: 'Removed' })).toHaveCount(0);
  });
});

test.describe.serial('when the question is closed while the clear is being sent', () => {
  let held: Route;

  test.beforeAll(async () => {
    await openDraftedWeek(addDays(plannedWeek, 56));
    await page.getByRole('button', { name: 'Draft with AI' }).click();
    await page.route('**/drafted-shifts', (route) => {
      held = route;
    });
    await page.getByRole('button', { name: 'Clear Shifts drafted by AI' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Remove Shifts' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Close' }).click();
    await expect(page.getByRole('button', { name: 'Clear Shifts drafted by AI' })).toBeFocused();
  });

  test.afterAll(async () => {
    await page.unroute('**/drafted-shifts');
  });

  test('the answer moves focus to the instructions box', async () => {
    await held.continue();
    await expect(page.getByRole('button', { name: 'Clear Shifts drafted by AI' })).toHaveCount(0);
    await expect(
      page.getByRole('region', { name: 'Draft with AI' }).getByLabel('Instructions for this Week (optional)'),
    ).toBeFocused();
  });
});

test.describe.serial('when the Owner is on a phone', () => {
  let computerPage: Page;

  test.beforeAll(async ({ browser }) => {
    computerPage = page;
    await openDraftedWeek(addDays(plannedWeek, 14));
    page = await openJourneyPage(browser, phoneOptions(browser));
    await logIn(page, owner, venueName);
    await page.goto(`/venues/${venueId}/rota/${addDays(plannedWeek, 14)}`);
    await page.getByRole('region', { name: 'Rota actions' }).getByRole('button', { name: 'More' }).click();
    await page.getByRole('dialog', { name: 'More' }).getByRole('button', { name: 'Draft with AI' }).click();
  });

  test.afterAll(async () => {
    await page.close();
    page = computerPage;
  });

  test('Clear asks with the counts on a phone', async ({ browserName }, testInfo) => {
    await screenshotCloseUp(page.getByRole('dialog', { name: 'Draft with AI' }), {
      name: 'phone-can-clear',
      browserName,
      testInfo,
    });
    await page.getByRole('button', { name: 'Clear Shifts drafted by AI' }).click();
    await expect(page.getByRole('alertdialog')).toContainText('Remove 3 Shifts drafted by AI?');
    await screenshotCloseUp(page.getByRole('alertdialog'), { name: 'phone-question', browserName, testInfo });
  });

  test('Remove Shifts says how many went', async ({ browserName }, testInfo) => {
    await page.getByRole('alertdialog').getByRole('button', { name: 'Remove Shifts' }).click();
    await expect(
      page
        .getByRole('dialog', { name: 'Draft with AI' })
        .getByRole('paragraph')
        .filter({ hasText: 'Removed 3 Shifts drafted by AI' }),
    ).toBeVisible();
    await screenshotCloseUp(page.getByRole('dialog', { name: 'Draft with AI' }), {
      name: 'phone-removed',
      browserName,
      testInfo,
    });
  });
});

test.describe.serial('when someone else archives a Staff Member while the Clear box is open', () => {
  let week: string;
  let second: Page;

  test.beforeAll(async ({ browser }) => {
    week = addDays(plannedWeek, 63);
    const venue = { id: venueId, timeZone };
    await addDepartment(owner, venueId, { name: 'Bar', currentDepartmentName: 'Kitchen' });
    await openDraftedWeek(week);
    const runnerId = (await addRole(owner, { venueId, name: 'Runner' })).id;
    const kimId = (await addStaffMember(owner, venueId, { name: 'Kim Lee', roleId: runnerId })).id;
    const kim = await addShift(owner, venue, {
      staffMemberId: kimId,
      date: addDays(week, 5),
      startTime: '12:00',
      endTime: '16:00',
    });
    second = await openJourneyPage(browser);
    await second.clock.install();
    await logIn(second, owner, venueName);
    await second.goto(`/venues/${venueId}/rota/${week}`);
    await second.getByRole('button', { name: 'Draft with AI' }).click();
    await second.getByRole('button', { name: 'Clear Shifts drafted by AI' }).click();
    const response = await owner.api.get(`${departmentPath}/rotas/${week}`);
    const first = rotaSchema.parse(await response.json()).shifts.find(({ drafted }) => drafted);
    if (!first) {
      throw new Error('The draft added no Shift');
    }
    await changeShift(owner, { venueId, shift: first, changes: { notes: 'Keep me' } });
    await deleteShift(owner, { venueId, shift: kim });
    await archiveStaffMember(owner, { venueId, staffMemberId: kimId });
    const bar = await addRoleToDepartment(owner, { venueId, name: 'Bartender', departmentName: 'Bar' });
    const patId = (await addStaffMember(owner, venueId, { name: 'Pat New', roleId: bar.id })).id;
    const pat = await addShift(owner, venue, {
      staffMemberId: patId,
      date: addDays(week, 2),
      startTime: '12:00',
      endTime: '16:00',
      departmentName: 'Bar',
    });
    await publishWeek(owner, { venueId, weekStart: week, departmentName: 'Bar' });
    const staffLink = await staffLinkOf(owner, { venueId, staffMemberId: patId });
    await askForCoverAsStaffMember(owner, { staffLink, shiftId: pat.id });
    await second.clock.runFor('00:31');
    await expect(second.getByText('Pat New').first()).toBeAttached();
  });

  test.afterAll(async () => {
    await second.close();
  });

  test('Remove Shifts names the Staff Member archived since', async () => {
    await second.getByRole('alertdialog').getByRole('button', { name: 'Remove Shifts' }).click();
    await expect(second.getByRole('alertdialog', { name: 'This Rota has changed' })).toContainText(
      `Deleted: Kim Lee, ${formatLocalDate(addDays(week, 5))}, 12:00–16:00`,
    );
  });
});

async function openDraftedWeek(weekStart: string) {
  const drafted = await owner.api.post(`${departmentPath}/rotas/${weekStart}/draft`, { data: {} });
  expect(await drafted.text()).toContain('event: done');
  await addShift(
    owner,
    { id: venueId, timeZone },
    { staffMemberId: samId, date: addDays(weekStart, 4), startTime: '12:00', endTime: '18:00' },
  );
  await page.goto(`/venues/${venueId}/rota/${weekStart}`);
}
