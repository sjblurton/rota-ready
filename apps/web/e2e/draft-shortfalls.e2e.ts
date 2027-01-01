import { expect, test, type Page } from '@playwright/test';
import { addDays, formatLocalDate, plan } from '@rota-ready/shared';
import {
  STUB_FAIL_ONCE_AFTER_ONE_SHIFT,
  STUB_HOLD_AFTER_ONE_SHIFT,
  STUB_PROPOSE_FIRST_SHIFT_TWICE,
} from './anthropic-stub';
import { openJourneyPage, screenshotCloseUp, screenshotStep } from './journey-page';
import { resizeWindow } from './resize-window';
import {
  addRole,
  addShiftNeed,
  addStaffMember,
  createVenue,
  logIn,
  putVenueOnPlan,
  setStaffMemberHours,
  signUpOwner,
  thisWeekShownTo,
  type Owner,
} from './seed';

let page: Page;
let owner: Owner;
let venueId: string;
let firstWeek: string;

test.beforeAll(async ({ browser, baseURL }) => {
  owner = await signUpOwner(baseURL);
  const venueName = 'The Short Arms';
  venueId = (await createVenue(owner, { name: venueName, timeZone: 'Europe/London' })).id;
  await putVenueOnPlan(venueId, plan.preview);
  const floor = await addRole(owner, { venueId, name: 'Floor' });
  await addStaffMember(owner, venueId, { name: 'Sam Jones', roleId: floor.id });
  const zoe = await addStaffMember(owner, venueId, { name: 'Zoe Hart', roleId: floor.id });
  const fourHours = { targetHours: null, maximumHours: 4 };
  await setStaffMemberHours(owner, { venueId, staffMemberId: zoe.id, hours: fourHours });
  const friday = { roleId: floor.id, weekday: 5, startTime: '18:00', endTime: '23:00', headcount: 2 } as const;
  await addShiftNeed(owner, venueId, friday);
  const saturday = { roleId: floor.id, weekday: 6, startTime: '12:00', endTime: null, headcount: 1 } as const;
  await addShiftNeed(owner, venueId, saturday);
  page = await openJourneyPage(browser);
  await logIn(page, owner, venueName);
  firstWeek = addDays(await thisWeekShownTo(page, venueId), 14);
});

test.afterEach(async ({ browserName }, testInfo) => {
  await screenshotStep(page, { browserName, testInfo });
});

test.afterAll(async () => {
  await page.close();
  await owner.api.dispose();
});

test.describe.serial('when a finished draft leaves Shift Needs short', () => {
  test.beforeAll(async () => {
    await openPanelOn(firstWeek);
  });

  test('Draft names each one by Role, day and times', async ({ browserName }, testInfo) => {
    await page
      .getByRole('region', { name: 'Draft with AI' })
      .getByRole('button', { name: 'Draft', exact: true })
      .click();
    await expect(
      page
        .getByRole('region', { name: 'Draft with AI' })
        .getByRole('list', { name: 'Shift Needs still short' })
        .locator('summary'),
    ).toHaveText(shortIn(firstWeek));
    await screenshotCloseUp(page.getByRole('region', { name: 'Draft with AI' }), {
      name: 'computer',
      browserName,
      testInfo,
    });
  });

  test('Enter on one says what stops each person with the Role', async ({ browserName }, testInfo) => {
    await page
      .getByRole('region', { name: 'Draft with AI' })
      .getByRole('list', { name: 'Shift Needs still short' })
      .locator('summary')
      .first()
      .press('Enter');
    await expect(
      page.getByRole('region', { name: 'Draft with AI' }).locator('details').first().getByRole('listitem'),
    ).toHaveText(['Sam Jones: could take it', 'Zoe Hart: would be 1h over their Maximum Hours']);
    await screenshotCloseUp(page.getByRole('region', { name: 'Draft with AI' }), {
      name: 'reasons',
      browserName,
      testInfo,
    });
  });

  test('announces the outcome with the count, without naming them', async () => {
    await expect(page.getByRole('region', { name: 'Draft with AI' }).locator('[aria-live="polite"]')).toHaveText(
      'Finished: 3 Shifts added, 2 Shift Needs not met',
    );
  });
});

test.describe.serial('when the Owner stops a draft', () => {
  const weeksOn = 7;

  test.beforeAll(async () => {
    await openPanelOn(addDays(firstWeek, weeksOn));
    await page.getByLabel('Instructions for this Week (optional)').fill(STUB_HOLD_AFTER_ONE_SHIFT);
    await page
      .getByRole('region', { name: 'Draft with AI' })
      .getByRole('button', { name: 'Draft', exact: true })
      .click();
    await expect(page.getByRole('region', { name: 'Draft with AI' }).getByText('1 Shift added')).toBeVisible();
  });

  test('Stop names the Shift Needs still short', async () => {
    await page.getByRole('region', { name: 'Draft with AI' }).getByRole('button', { name: 'Stop' }).click();
    await expect(
      page
        .getByRole('region', { name: 'Draft with AI' })
        .getByRole('list', { name: 'Shift Needs still short' })
        .locator('summary'),
    ).toHaveText(shortIn(addDays(firstWeek, weeksOn)));
  });

  test('announces the stop with the count', async () => {
    await expect(page.getByRole('region', { name: 'Draft with AI' }).locator('[aria-live="polite"]')).toHaveText(
      'Stopped: 1 Shift added, 2 Shift Needs not met',
    );
  });
});

test.describe.serial('when a draft fails partway', () => {
  const weeksOn = 14;

  test.beforeAll(async () => {
    await openPanelOn(addDays(firstWeek, weeksOn));
    await page
      .getByLabel('Instructions for this Week (optional)')
      .fill(`${STUB_FAIL_ONCE_AFTER_ONE_SHIFT} ${crypto.randomUUID()}`);
  });

  test('Draft names the Shift Needs still short', async () => {
    await page
      .getByRole('region', { name: 'Draft with AI' })
      .getByRole('button', { name: 'Draft', exact: true })
      .click();
    await expect(
      page
        .getByRole('region', { name: 'Draft with AI' })
        .getByRole('list', { name: 'Shift Needs still short' })
        .locator('summary'),
    ).toHaveText(shortIn(addDays(firstWeek, weeksOn)));
  });

  test('announces the failure with the count', async () => {
    await expect(page.getByRole('region', { name: 'Draft with AI' }).locator('[aria-live="polite"]')).toHaveText(
      /went wrong.* 1 Shift added, 2 Shift Needs not met$/,
    );
  });
});

test.describe.serial('when the connection drops before any event arrives', () => {
  const weeksOn = 21;

  test.beforeAll(async () => {
    await page.route('**/draft', (route) =>
      route.request().method() === 'POST'
        ? route.fulfill({ status: 200, contentType: 'text/event-stream', body: '' })
        : route.continue(),
    );
    await openPanelOn(addDays(firstWeek, weeksOn));
  });

  test.afterAll(async () => {
    await page.unroute('**/draft');
  });

  test('Draft names the Shift Needs the server still finds short', async () => {
    await page
      .getByRole('region', { name: 'Draft with AI' })
      .getByRole('button', { name: 'Draft', exact: true })
      .click();
    await expect(
      page
        .getByRole('region', { name: 'Draft with AI' })
        .getByRole('list', { name: 'Shift Needs still short' })
        .locator('summary'),
    ).toHaveText(shortIn(addDays(firstWeek, weeksOn)));
  });
});

test.describe.serial('when the Shift Needs cannot be fetched after a draft', () => {
  test.beforeAll(async () => {
    await page.route('**/shift-need-shortfalls', (route) => route.abort());
    await openPanelOn(addDays(firstWeek, 28));
  });

  test.afterAll(async () => {
    await page.unroute('**/shift-need-shortfalls');
  });

  test('Draft says they could not be checked', async () => {
    await page
      .getByRole('region', { name: 'Draft with AI' })
      .getByRole('button', { name: 'Draft', exact: true })
      .click();
    await expect(page.getByRole('region', { name: 'Draft with AI' }).locator('[aria-live="polite"]')).toHaveText(
      "Finished: 3 Shifts added, your Shift Needs couldn't be checked",
    );
  });
});

test.describe.serial('when a draft skips a Shift and leaves Shift Needs short', () => {
  const weeksOn = 35;

  test.beforeAll(async () => {
    await openPanelOn(addDays(firstWeek, weeksOn));
    await page
      .getByLabel('Instructions for this Week (optional)')
      .fill(`${STUB_PROPOSE_FIRST_SHIFT_TWICE} ${crypto.randomUUID()}`);
  });

  test('Draft names the Shift Needs still short', async () => {
    await page
      .getByRole('region', { name: 'Draft with AI' })
      .getByRole('button', { name: 'Draft', exact: true })
      .click();
    await expect(
      page
        .getByRole('region', { name: 'Draft with AI' })
        .getByRole('list', { name: 'Shift Needs still short' })
        .locator('summary'),
    ).toHaveText(shortIn(addDays(firstWeek, weeksOn)));
  });

  test('shows the Skipped list collapsed', async () => {
    await expect(
      page.getByRole('region', { name: 'Draft with AI' }).locator('details', { hasText: '1 skipped' }),
    ).not.toHaveAttribute('open');
  });

  test('puts the Skipped list under the Shift Needs', async () => {
    const listBox = await page
      .getByRole('region', { name: 'Draft with AI' })
      .getByRole('list', { name: 'Shift Needs still short' })
      .locator('summary')
      .last()
      .boundingBox();
    const toggleBox = await page
      .getByRole('region', { name: 'Draft with AI' })
      .locator('summary', { hasText: '1 skipped' })
      .boundingBox();
    expect(toggleBox?.y).toBeGreaterThan(listBox?.y ?? Infinity);
  });

  test('Enter on the Skipped toggle opens it', async () => {
    await page
      .getByRole('region', { name: 'Draft with AI' })
      .locator('summary', { hasText: '1 skipped' })
      .press('Enter');
    await expect(
      page.getByRole('region', { name: 'Draft with AI' }).locator('details', { hasText: '1 skipped' }),
    ).toHaveAttribute('open');
  });
});

test.describe.serial('when the Owner drafts on a phone', () => {
  const weeksOn = 42;

  test.beforeAll(async () => {
    await resizeWindow(page, { width: 360, height: 740 });
    await page.goto(`/venues/${venueId}/rota/${addDays(firstWeek, weeksOn)}`);
    await page.getByRole('main').getByRole('button', { name: 'Draft with AI' }).click();
  });

  test('Draft names each Shift Need short in the dialog', async ({ browserName }, testInfo) => {
    const dialog = page.getByRole('dialog', { name: 'Draft with AI' });
    await dialog.getByRole('button', { name: 'Draft', exact: true }).click();
    const list = dialog.getByRole('list', { name: 'Shift Needs still short' });
    await expect(list.locator('summary')).toHaveText(shortIn(addDays(firstWeek, weeksOn)));
    await screenshotCloseUp(dialog, { name: 'phone', browserName, testInfo });
  });

  test('tapping one shows what stops each person', async ({ browserName }, testInfo) => {
    const dialog = page.getByRole('dialog', { name: 'Draft with AI' });
    await dialog.getByRole('list', { name: 'Shift Needs still short' }).locator('summary').first().click();
    await expect(dialog.locator('details').first().getByRole('listitem')).toHaveText([
      'Sam Jones: could take it',
      'Zoe Hart: would be 1h over their Maximum Hours',
    ]);
    await screenshotCloseUp(dialog, { name: 'phone-reasons', browserName, testInfo });
  });
});

function shortIn(week: string) {
  return [
    `Floor, ${formatLocalDate(addDays(week, 4))}, 18:00–23:00: 2 short`,
    `Floor, ${formatLocalDate(addDays(week, 5))}, 12:00–close: 1 short`,
  ];
}

async function openPanelOn(week: string) {
  await page.goto(`/venues/${venueId}/rota/${week}`);
  await page.getByRole('button', { name: 'Draft with AI' }).click();
}
