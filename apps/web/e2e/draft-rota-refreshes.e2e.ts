import { expect, test, type Page } from '@playwright/test';
import { addDays, formatLocalDate, plan } from '@rota-ready/shared';
import {
  releaseHeldStub,
  STUB_DRAFT_SHIFT,
  STUB_HOLD_AFTER_ONE_SHIFT,
  STUB_HOLD_UNTIL_RELEASED,
} from './anthropic-stub';
import { fastForwardOnceApiIsIdle, openJourneyPage, phoneOptions, pickTime, screenshotStep } from './journey-page';
import {
  addRole,
  addShift,
  addShiftNeed,
  addStaffMember,
  changeShift,
  createVenue,
  deleteShift,
  logIn,
  publishWeek,
  putVenueOnPlan,
  signUpOwner,
  thisWeekShownTo,
  type Owner,
} from './seed';

const venueName = 'The Rose & Crown';
const timeZone = 'Europe/London';
const DRAFTED_TIMES = `${STUB_DRAFT_SHIFT.startTime}–${STUB_DRAFT_SHIFT.endTime}`;
const REFRESH_DUE_MS = 31_000;
const STALE_DUE_MS = 3000;

let page: Page;
let otherPage: Page;
let owner: Owner;
let venueId: string;
let floorRoleId: string;
let samId: string;
let joId: string;
let thisWeek: string;

test.beforeAll(async ({ browser, baseURL }) => {
  owner = await signUpOwner(baseURL);
  venueId = (await createVenue(owner, { name: venueName, timeZone })).id;
  floorRoleId = (await addRole(owner, { venueId, name: 'Floor' })).id;
  samId = (await addStaffMember(owner, venueId, { name: 'Sam Jones', roleId: floorRoleId })).id;
  joId = (await addStaffMember(owner, venueId, { name: 'Jo Patel', roleId: floorRoleId })).id;
  page = await openJourneyPage(browser);
  await logIn(page, owner, venueName);
  otherPage = await openJourneyPage(browser);
  await logIn(otherPage, owner, venueName);
  thisWeek = await thisWeekShownTo(page, venueId);
});

test.afterEach(async ({ browserName }, testInfo) => {
  await screenshotStep(page, { browserName, testInfo });
});

test.afterAll(async () => {
  await page.close();
  await otherPage.close();
  await owner.api.dispose();
});

test.describe.serial('when someone else moves a Shift the Owner is typing in', () => {
  let weekStart: string;

  test.beforeAll(async () => {
    weekStart = addDays(thisWeek, 7);
    await addSamsShift(weekStart);
    await openWeekIn(page, weekStart);
    await openWeekIn(otherPage, weekStart);
    await page
      .getByRole('button', { name: `Edit Sam Jones's Shift on ${formatLocalDate(weekStart)}, 12:00–16:00` })
      .click();
    await page.getByLabel('Notes (optional)').fill('Mine');
    await otherPage
      .getByRole('button', { name: `Edit Sam Jones's Shift on ${formatLocalDate(weekStart)}, 12:00–16:00` })
      .click();
    const theirs = otherPage.getByRole('dialog', { name: 'Edit Shift' });
    await theirs.getByLabel('Staff Member').selectOption({ label: 'Jo Patel' });
    await theirs.getByRole('button', { name: 'Save changes' }).click();
    await expect(theirs).toBeHidden();
  });

  test('a refresh leaves Edit Shift open with what was typed', async () => {
    await letARefreshFallDue(page);
    await expect(page.getByRole('dialog', { name: 'Edit Shift' }).getByLabel('Notes (optional)')).toHaveValue('Mine');
  });

  test('the Shift in the box is still the one that was opened', async () => {
    await expect(page.getByRole('dialog', { name: 'Edit Shift' }).getByLabel('Staff Member')).toHaveValue(samId);
  });

  test('Save says someone else moved it', async () => {
    await page.getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByRole('alertdialog', { name: 'Someone else changed this Shift' })).toContainText('Jo Patel');
  });

  test('OK shows the Shift where they put it', async () => {
    await page.getByRole('alertdialog').getByRole('button', { name: 'OK' }).click();
    await expect(page.getByRole('table').getByRole('row', { name: /Jo Patel/ })).toContainText('12:00–16:00');
  });
});

test.describe.serial('when both have a Shift open and the other person saves a note', () => {
  let weekStart: string;

  test.beforeAll(async () => {
    weekStart = addDays(thisWeek, 14);
    await addSamsShift(weekStart);
    await openWeekIn(page, weekStart);
    await openWeekIn(otherPage, weekStart);
    await page
      .getByRole('button', { name: `Edit Sam Jones's Shift on ${formatLocalDate(weekStart)}, 12:00–16:00` })
      .click();
    await otherPage
      .getByRole('button', { name: `Edit Sam Jones's Shift on ${formatLocalDate(weekStart)}, 12:00–16:00` })
      .click();
    const theirs = otherPage.getByRole('dialog', { name: 'Edit Shift' });
    await theirs.getByLabel('Notes (optional)').fill('Bring the float');
    await theirs.getByRole('button', { name: 'Save changes' }).click();
    await expect(theirs).toBeHidden();
  });

  test('the second person closes the Shift', async () => {
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('their Rota shows the note within 30 seconds', async () => {
    await fastForwardOnceApiIsIdle(page, REFRESH_DUE_MS);
    await expect(page.getByRole('table').getByRole('row', { name: /Sam Jones/ })).toContainText('Bring the float');
  });
});

test.describe.serial('when someone else adds Shifts to a Draft the Owner is looking at', () => {
  let weekStart: string;

  test.beforeAll(async () => {
    weekStart = addDays(thisWeek, 21);
    await openWeekIn(page, weekStart);
  });

  test('the Shift shows within 30 seconds', async () => {
    await addSamsShift(weekStart);
    await fastForwardOnceApiIsIdle(page, REFRESH_DUE_MS);
    await expect(page.getByRole('table').getByRole('row', { name: /Sam Jones/ })).toContainText('12:00–16:00');
  });

  test('another shows on returning to the tab', async () => {
    await addShift(owner, { id: venueId, timeZone }, shiftOn({ staffMemberId: joId, date: weekStart }));
    await fastForwardOnceApiIsIdle(page, STALE_DUE_MS);
    await returnToTheTab(page);
    await expect(page.getByRole('table').getByRole('row', { name: /Jo Patel/ })).toContainText('12:00–16:00');
  });

  test('a Shift for a new Staff Member shows with their row', async () => {
    const kim = await addStaffMember(owner, venueId, { name: 'Kim Lee', roleId: floorRoleId });
    await addShift(owner, { id: venueId, timeZone }, shiftOn({ staffMemberId: kim.id, date: weekStart }));
    await fastForwardOnceApiIsIdle(page, REFRESH_DUE_MS);
    await expect(page.getByRole('table').getByRole('row', { name: /Kim Lee/ })).toContainText('12:00–16:00');
  });
});

test.describe.serial('when someone else fills the day the Owner is adding a Shift to', () => {
  let weekStart: string;

  test.beforeAll(async () => {
    weekStart = addDays(thisWeek, 28);
    await addShift(owner, { id: venueId, timeZone }, shiftOn({ staffMemberId: joId, date: weekStart }));
    await openWeekIn(page, weekStart);
    await page
      .getByRole('button', { name: `Add Shift for Jo Patel, ${formatLocalDate(addDays(weekStart, 1))}` })
      .click();
    await pickTime(page.getByRole('dialog', { name: 'Add a Shift' }), 'Start', '18:00');
    await addShift(owner, { id: venueId, timeZone }, shiftOn({ staffMemberId: joId, date: addDays(weekStart, 1) }));
  });

  test('a refresh leaves the box open with the time picked', async () => {
    await letARefreshFallDue(page);
    await expect(page.getByRole('dialog', { name: 'Add a Shift' }).getByLabel('Start hour')).toHaveValue('18');
  });

  test('their Shift shows behind the box', async () => {
    await expect(page.locator(`[aria-label^="Edit Jo Patel's Shift"]`)).toHaveCount(2);
  });
});

test.describe.serial('when a refresh lands while Draft with AI is running', () => {
  let weekStart: string;

  test.beforeAll(async () => {
    weekStart = addDays(thisWeek, 35);
    await putVenueOnPlan(venueId, plan.preview);
    await addShiftNeed(owner, venueId, {
      roleId: floorRoleId,
      weekday: 1,
      startTime: '09:00',
      endTime: '17:00',
      headcount: 1,
    });
    await openWeekIn(page, weekStart);
    await page.getByRole('button', { name: 'Draft with AI' }).click();
    await page
      .getByRole('region', { name: 'Draft with AI' })
      .getByLabel('Instructions for this Week (optional)')
      .fill(STUB_HOLD_AFTER_ONE_SHIFT);
    await page
      .getByRole('region', { name: 'Draft with AI' })
      .getByRole('button', { name: 'Draft', exact: true })
      .click();
    await expect(page.getByRole('table').getByRole('button', { name: new RegExp(DRAFTED_TIMES) })).toHaveCount(1);
    await addShift(owner, { id: venueId, timeZone }, shiftOn({ staffMemberId: joId, date: addDays(weekStart, 5) }));
    await page.clock.fastForward(REFRESH_DUE_MS);
  });

  test("the other person's Shift shows", async () => {
    await expect(page.getByRole('table').getByRole('row', { name: /Jo Patel/ })).toContainText('12:00–16:00');
  });

  test('the drafted Shift shows once', async () => {
    await expect(page.getByRole('table').getByRole('button', { name: new RegExp(DRAFTED_TIMES) })).toHaveCount(1);
  });

  test('the count is of drafted Shifts only', async () => {
    await expect(page.getByRole('region', { name: 'Draft with AI' }).getByText('1 Shift added')).toBeVisible();
  });

  test('Stop still counts one', async () => {
    await page.getByRole('region', { name: 'Draft with AI' }).getByRole('button', { name: 'Stop' }).click();
    await expect(page.getByRole('region', { name: 'Draft with AI' }).locator('[aria-live="polite"]')).toContainText(
      '1 Shift added',
    );
  });
});

test.describe.serial('when a Draft with AI run ends after someone else moved the open Shift', () => {
  let weekStart: string;
  let release: string;

  test.beforeAll(async () => {
    weekStart = addDays(thisWeek, 42);
    release = crypto.randomUUID();
    await putVenueOnPlan(venueId, plan.preview);
    const saturday = addDays(weekStart, 5);
    await addShift(owner, { id: venueId, timeZone }, shiftOn({ staffMemberId: samId, date: saturday }));
    await openWeekIn(page, weekStart);
    await page.getByRole('button', { name: 'Draft with AI' }).click();
    const panel = page.getByRole('region', { name: 'Draft with AI' });
    await panel.getByLabel('Instructions for this Week (optional)').fill(`${STUB_HOLD_UNTIL_RELEASED} ${release}`);
    await panel.getByRole('button', { name: 'Draft', exact: true }).click();
    await expect(panel.getByText('1 Shift added')).toBeVisible();
    await page
      .getByRole('button', { name: `Edit Sam Jones's Shift on ${formatLocalDate(saturday)}, 12:00–16:00` })
      .click();
    await page.getByLabel('Notes (optional)').fill('Mine');
    await openWeekIn(otherPage, weekStart);
    await otherPage
      .getByRole('button', { name: `Edit Sam Jones's Shift on ${formatLocalDate(saturday)}, 12:00–16:00` })
      .click();
    const theirs = otherPage.getByRole('dialog', { name: 'Edit Shift' });
    await theirs.getByLabel('Staff Member').selectOption({ label: 'Jo Patel' });
    await theirs.getByRole('button', { name: 'Save changes' }).click();
    await expect(theirs).toBeHidden();
  });

  test('the run ends behind the open box', async () => {
    await releaseHeldStub(release);
    await expect(page.locator('[aria-live="polite"]').filter({ hasText: 'Finished' })).toHaveCount(1);
    await fastForwardOnceApiIsIdle(page, 0);
    await expect(page.getByRole('dialog', { name: 'Edit Shift' }).getByLabel('Notes (optional)')).toHaveValue('Mine');
  });

  test('the box keeps the Staff Member it opened with', async () => {
    await expect(page.getByRole('dialog', { name: 'Edit Shift' }).getByLabel('Staff Member')).toHaveValue(samId);
  });

  test('Delete Shift asks first', async () => {
    await page.getByRole('button', { name: 'Delete Shift' }).click();
    await expect(page.getByRole('alertdialog')).toBeVisible();
  });

  test('confirming Delete is refused for the Shift they moved', async () => {
    await page.getByRole('alertdialog').getByRole('button', { name: 'Delete', exact: true }).click();
    await expect(page.getByRole('alertdialog', { name: 'Someone else changed this Shift' })).toContainText('Jo Patel');
  });
});

test.describe.serial('when someone else moves the open Shift and Publishes the Week', () => {
  let weekStart: string;

  test.beforeAll(async () => {
    weekStart = addDays(thisWeek, 49);
    await addSamsShift(weekStart);
    await openWeekIn(page, weekStart);
    await openWeekIn(otherPage, weekStart);
    await page
      .getByRole('button', { name: `Edit Sam Jones's Shift on ${formatLocalDate(weekStart)}, 12:00–16:00` })
      .click();
    await page.getByLabel('Notes (optional)').fill('Mine');
    await otherPage
      .getByRole('button', { name: `Edit Sam Jones's Shift on ${formatLocalDate(weekStart)}, 12:00–16:00` })
      .click();
    const theirs = otherPage.getByRole('dialog', { name: 'Edit Shift' });
    await theirs.getByLabel('Staff Member').selectOption({ label: 'Jo Patel' });
    await theirs.getByRole('button', { name: 'Save changes' }).click();
    await expect(theirs).toBeHidden();
    await publishWeek(owner, { venueId, weekStart });
    await letARefreshFallDue(page);
  });

  test('the Rota behind the box says Published', async () => {
    await expect(page.getByRole('main', { includeHidden: true }).getByText('Published').first()).toBeAttached();
  });

  test('Edit Shift stays open with what was typed', async () => {
    await expect(page.getByRole('dialog', { name: 'Edit Shift' }).getByLabel('Notes (optional)')).toHaveValue('Mine');
  });

  test('the box keeps the Staff Member it opened with', async () => {
    await expect(page.getByRole('dialog', { name: 'Edit Shift' }).getByLabel('Staff Member')).toHaveValue(samId);
  });
});

test.describe.serial('when the Owner has a Shift open on a phone', () => {
  let phone: Page;
  let weekStart: string;

  test.beforeAll(async ({ browser }) => {
    weekStart = addDays(thisWeek, 56);
    await addSamsShift(weekStart);
    phone = await openJourneyPage(browser, phoneOptions(browser));
    await logIn(phone, owner, venueName);
    await phone.goto(`/venues/${venueId}/rota/${weekStart}`);
    await phone
      .getByRole('button', { name: `Edit Sam Jones's Shift on ${formatLocalDate(weekStart)}, 12:00–16:00` })
      .click();
    await openWeekIn(otherPage, weekStart);
    await otherPage
      .getByRole('button', { name: `Edit Sam Jones's Shift on ${formatLocalDate(weekStart)}, 12:00–16:00` })
      .click();
    const dialog = otherPage.getByRole('dialog', { name: 'Edit Shift' });
    await dialog.getByLabel('Staff Member').selectOption({ label: 'Jo Patel' });
    await dialog.getByRole('button', { name: 'Save changes' }).click();
    await expect(dialog).toBeHidden();
    const evening = { staffMemberId: joId, date: weekStart, startTime: '18:00', endTime: '22:00' };
    await addShift(owner, { id: venueId, timeZone }, evening);
  });

  test.afterAll(async () => {
    await phone.close();
  });

  test('a refresh shows the Shift they added since behind the box', async () => {
    await letARefreshFallDue(phone);
    await expect(phone.locator('[aria-label^="Edit Jo Patel"][aria-label$="18:00–22:00"]')).toHaveCount(1);
  });

  test('Edit Shift stays open with Sam Jones', async () => {
    await expect(phone.getByRole('dialog', { name: 'Edit Shift' }).getByLabel('Staff Member')).toHaveValue(samId);
  });

  test('Save says someone else moved it', async () => {
    await phone.getByRole('button', { name: 'Save changes' }).click();
    await expect(phone.getByRole('alertdialog', { name: 'Someone else changed this Shift' })).toContainText('Jo Patel');
  });
});

test.describe.serial('when someone else deletes the open Shift', () => {
  let weekStart: string;

  test.beforeAll(async () => {
    weekStart = addDays(thisWeek, 63);
    const shift = await addShift(owner, { id: venueId, timeZone }, shiftOn({ staffMemberId: samId, date: weekStart }));
    await openWeekIn(page, weekStart);
    await page
      .getByRole('button', { name: `Edit Sam Jones's Shift on ${formatLocalDate(weekStart)}, 12:00–16:00` })
      .click();
    await page.getByLabel('Notes (optional)').fill('Mine');
    await deleteShift(owner, { venueId, shift });
  });

  test('a refresh leaves Edit Shift open with what was typed', async () => {
    await letARefreshFallDue(page);
    await expect(page.getByRole('dialog', { name: 'Edit Shift' }).getByLabel('Notes (optional)')).toHaveValue('Mine');
  });

  test('Save says it was already deleted', async () => {
    await page.getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByText('This Shift has already been deleted. It is gone from the Rota.')).toBeVisible();
  });
});

test.describe.serial('when Discard changes brings back the Shift the Owner then opens', () => {
  let weekStart: string;

  test.beforeAll(async () => {
    weekStart = addDays(thisWeek, 70);
    const shift = await addShift(owner, { id: venueId, timeZone }, shiftOn({ staffMemberId: samId, date: weekStart }));
    await publishWeek(owner, { venueId, weekStart });
    await page.goto(`/venues/${venueId}/rota/${weekStart}`);
    const sams = page.getByRole('button', {
      name: `Edit Sam Jones's Shift on ${formatLocalDate(weekStart)}, 12:00–16:00`,
    });
    await sams.click();
    await page.getByRole('button', { name: 'Delete Shift' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Delete', exact: true }).click();
    await expect(page.getByRole('dialog', { name: 'Edit Shift' })).toBeHidden();
    await page.getByRole('button', { name: 'Discard changes' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Discard changes' }).click();
    await sams.click();
    await page.getByLabel('Notes (optional)').fill('Mine');
    await changeShift(owner, { venueId, shift, changes: { staffMemberId: joId } });
    await letARefreshFallDue(page);
  });

  test('a refresh leaves Edit Shift open with what was typed', async () => {
    await expect(page.getByRole('dialog', { name: 'Edit Shift' }).getByLabel('Notes (optional)')).toHaveValue('Mine');
  });

  test('the box keeps the Staff Member it opened with', async () => {
    await expect(page.getByRole('dialog', { name: 'Edit Shift' }).getByLabel('Staff Member')).toHaveValue(samId);
  });
});

type ShiftOnArguments = { staffMemberId: string; date: string };

function shiftOn({ staffMemberId, date }: ShiftOnArguments) {
  return { staffMemberId, date, startTime: '12:00', endTime: '16:00' };
}

async function addSamsShift(weekStart: string) {
  await addShift(owner, { id: venueId, timeZone }, shiftOn({ staffMemberId: samId, date: weekStart }));
}

async function openWeekIn(shown: Page, weekStart: string) {
  await shown.goto(`/venues/${venueId}/rota/${weekStart}`);
  await expect(shown.getByRole('button', { name: 'Publish', exact: true })).toBeVisible();
}

async function letARefreshFallDue(shown: Page) {
  await fastForwardOnceApiIsIdle(shown, REFRESH_DUE_MS);
  await returnToTheTab(shown);
  await fastForwardOnceApiIsIdle(shown, 0);
}

async function returnToTheTab(shown: Page) {
  await shown.evaluate(() => dispatchEvent(new Event('visibilitychange')));
}
