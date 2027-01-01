import { expect, test, type Page, type Request } from '@playwright/test';
import { addDays, formatLocalDate } from '@rota-ready/shared';
import { openJourneyPage, phoneOptions, screenshotCloseUp, screenshotStep } from './journey-page';
import {
  addRole,
  addShift,
  addStaffMember,
  archiveStaffMember,
  changeShift,
  createVenue,
  deleteShift,
  logIn,
  publishWeek,
  signUpOwner,
  type Owner,
} from './seed';

const timeZone = 'Europe/London';
let page: Page;
let owner: Owner;
let venueId: string;
let roleId: string;
let samId: string;
let joId: string;
let thisWeek: string;

test.beforeAll(async ({ browser, baseURL }) => {
  owner = await signUpOwner(baseURL);
  venueId = (await createVenue(owner, { name: 'The Rose & Crown', timeZone })).id;
  roleId = (await addRole(owner, { venueId, name: 'Floor' })).id;
  samId = (await addStaffMember(owner, venueId, { name: 'Sam Jones', roleId })).id;
  joId = (await addStaffMember(owner, venueId, { name: 'Jo Patel', roleId })).id;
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

test.describe.serial('when someone else changes the Draft before the Owner Publishes', () => {
  let weekStart: string;
  let tuesday: string;
  let wednesday: string;
  let thursday: string;
  let friday: string;

  test.beforeAll(async () => {
    weekStart = addDays(thisWeek, 7);
    tuesday = addDays(weekStart, 1);
    wednesday = addDays(weekStart, 2);
    thursday = addDays(weekStart, 3);
    friday = addDays(weekStart, 4);
    const venue = { id: venueId, timeZone };
    const sam = await addShift(owner, venue, shiftOn({ staffMemberId: samId, date: weekStart }));
    const jo = await addShift(owner, venue, shiftOn({ staffMemberId: joId, date: tuesday }));
    const kim = await addStaffMember(owner, venueId, { name: 'Kim Lee', roleId });
    const kimsShift = await addShift(owner, venue, shiftOn({ staffMemberId: kim.id, date: friday }));
    await openWeek(weekStart);
    const anHourLater = new Date(Date.parse(sam.endsAt) + 60 * 60 * 1000).toISOString();
    await changeShift(owner, { venueId, shift: sam, changes: { endsAt: anHourLater } });
    await deleteShift(owner, { venueId, shift: jo });
    await deleteShift(owner, { venueId, shift: kimsShift });
    await archiveStaffMember(owner, { venueId, staffMemberId: kim.id });
    await addShift(owner, venue, shiftOn({ staffMemberId: joId, date: wednesday }));
    const alex = await addStaffMember(owner, venueId, { name: 'Alex Reed', roleId });
    await addShift(owner, venue, shiftOn({ staffMemberId: alex.id, date: thursday }));
    await page.getByRole('button', { name: 'Publish', exact: true }).click();
  });

  test('Publish says the Rota has changed', async ({ browserName }, testInfo) => {
    await page
      .getByRole('alertdialog', { name: /^Publish the Week of/ })
      .getByRole('button', { name: 'Publish' })
      .click();
    await expect(page.getByRole('alertdialog', { name: 'This Rota has changed' })).toContainText(
      'Nothing was published.',
    );
    await screenshotCloseUp(page.getByRole('alertdialog', { name: 'This Rota has changed' }), {
      name: 'rota-changed',
      browserName,
      testInfo,
    });
  });

  test('it shows the Shift they changed', async () => {
    const day = formatLocalDate(weekStart);
    await expect(page.getByRole('alertdialog', { name: 'This Rota has changed' })).toContainText(
      `Changed: Sam Jones. When: ${day}, 12:00–17:00 (was ${day}, 12:00–16:00)`,
    );
  });

  test('it shows the Shift they deleted', async () => {
    await expect(page.getByRole('alertdialog', { name: 'This Rota has changed' })).toContainText(
      `Deleted: Jo Patel, ${formatLocalDate(tuesday)}, 12:00–16:00`,
    );
  });

  test('it names a Staff Member archived since', async () => {
    await expect(page.getByRole('alertdialog', { name: 'This Rota has changed' })).toContainText(
      `Deleted: Kim Lee, ${formatLocalDate(friday)}, 12:00–16:00`,
    );
  });

  test('it shows the Shift they added', async () => {
    await expect(page.getByRole('alertdialog', { name: 'This Rota has changed' })).toContainText(
      `Added: Jo Patel, ${formatLocalDate(wednesday)}, 12:00–16:00`,
    );
  });

  test('it names a Staff Member added since', async () => {
    await expect(page.getByRole('alertdialog', { name: 'This Rota has changed' })).toContainText(
      `Added: Alex Reed, ${formatLocalDate(thursday)}, 12:00–16:00`,
    );
  });

  test('the grid behind has their row', async () => {
    await expect(page.locator('table').getByText('Alex Reed')).toBeVisible();
  });

  test('OK closes the message', async () => {
    await page.getByRole('alertdialog', { name: 'This Rota has changed' }).getByRole('button', { name: 'OK' }).click();
    await expect(page.getByRole('alertdialog', { name: 'This Rota has changed' })).toBeHidden();
  });

  test('the Publish dialog closes with it', async () => {
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
  });

  test("focus is on the Rota's Publish button", async () => {
    await expect(page.getByRole('button', { name: 'Publish', exact: true })).toBeFocused();
  });

  test('Publish opens the Publish dialog again', async () => {
    await page.getByRole('button', { name: 'Publish', exact: true }).click();
    await expect(page.getByRole('alertdialog', { name: /^Publish the Week of/ })).toBeVisible();
  });

  test('Publish then Publishes', async () => {
    await page
      .getByRole('alertdialog', { name: /^Publish the Week of/ })
      .getByRole('button', { name: 'Publish' })
      .click();
    await expect(page.getByRole('alertdialog')).toContainText("Rota Ready hasn't messaged anyone");
  });
});

test.describe.serial('when the Staff Members fail to load again after the Rota has changed', () => {
  const staffList = `**/api/venues/*/staff-members`;

  test.beforeAll(async () => {
    const weekStart = addDays(thisWeek, 35);
    const sam = await addShift(owner, { id: venueId, timeZone }, shiftOn({ staffMemberId: samId, date: weekStart }));
    await openWeek(weekStart);
    await changeShift(owner, { venueId, shift: sam, changes: { notes: 'Bring the float' } });
    await page.route(staffList, (route) => route.abort('connectionrefused'));
    await page.getByRole('button', { name: 'Publish', exact: true }).click();
  });

  test.afterAll(async () => {
    await page.unroute(staffList);
  });

  test('Publish still lists what changed', async () => {
    await page
      .getByRole('alertdialog', { name: /^Publish the Week of/ })
      .getByRole('button', { name: 'Publish' })
      .click();
    await expect(page.getByRole('alertdialog', { name: 'This Rota has changed' })).toContainText('Changed: Sam Jones');
  });

  test('OK leaves the Rota with nothing over it', async () => {
    await page.getByRole('alertdialog', { name: 'This Rota has changed' }).getByRole('button', { name: 'OK' }).click();
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
  });

  test('Publish opens the Publish dialog again', async () => {
    await page.getByRole('button', { name: 'Publish', exact: true }).click();
    await expect(page.getByRole('alertdialog', { name: /^Publish the Week of/ })).toBeVisible();
  });

  test('Publish then Publishes', async () => {
    await page
      .getByRole('alertdialog', { name: /^Publish the Week of/ })
      .getByRole('button', { name: 'Publish' })
      .click();
    await expect(page.getByRole('alertdialog')).toContainText("Rota Ready hasn't messaged anyone");
  });
});

test.describe.serial('when the Rota fails to load again after it has changed', () => {
  let rota: string;

  test.beforeAll(async () => {
    const weekStart = addDays(thisWeek, 49);
    rota = `**/api/venues/*/departments/*/rotas/${weekStart}`;
    const sam = await addShift(owner, { id: venueId, timeZone }, shiftOn({ staffMemberId: samId, date: weekStart }));
    await openWeek(weekStart);
    await page.getByRole('button', { name: 'Publish', exact: true }).click();
    const publish = page.getByRole('alertdialog', { name: /^Publish the Week of/ }).getByRole('button', {
      name: 'Publish',
    });
    await expect(publish).toBeEnabled();
    await changeShift(owner, { venueId, shift: sam, changes: { notes: 'Count the till' } });
    await page.route(rota, (route) => route.abort('connectionrefused'));
  });

  test.afterAll(async () => {
    await page.unroute(rota);
  });

  test('the Publish dialog closes', async () => {
    await page
      .getByRole('alertdialog', { name: /^Publish the Week of/ })
      .getByRole('button', { name: 'Publish' })
      .click();
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
  });
});

test.describe.serial('when the Owner double-clicks Publish', () => {
  let publishesSent = 0;
  function countPublish(request: Request) {
    if (request.method() === 'POST' && request.url().endsWith('/publish')) {
      publishesSent += 1;
    }
  }

  test.beforeAll(async () => {
    const weekStart = addDays(thisWeek, 42);
    await addShift(owner, { id: venueId, timeZone }, shiftOn({ staffMemberId: samId, date: weekStart }));
    await openWeek(weekStart);
    await page.getByRole('button', { name: 'Publish', exact: true }).click();
    page.on('request', countPublish);
  });

  test.afterAll(() => {
    page.off('request', countPublish);
  });

  test('the Staff Links box shows', async () => {
    await page
      .getByRole('alertdialog', { name: /^Publish the Week of/ })
      .getByRole('button', { name: 'Publish' })
      .dblclick();
    await expect(page.getByRole('alertdialog')).toContainText("Rota Ready hasn't messaged anyone");
  });

  test('one Publish is sent', () => {
    expect(publishesSent).toBe(1);
  });

  test('nothing says it was already Published', async () => {
    await expect(page.getByText("This Week's Rota is already Published.")).toHaveCount(0, { timeout: 1 });
  });
});

test.describe.serial('when someone else Publishes before the Owner does', () => {
  test.beforeAll(async () => {
    const weekStart = addDays(thisWeek, 14);
    await addShift(owner, { id: venueId, timeZone }, shiftOn({ staffMemberId: samId, date: weekStart }));
    await openWeek(weekStart);
    await page.getByRole('button', { name: 'Publish', exact: true }).click();
    await expect(
      page.getByRole('alertdialog', { name: /^Publish the Week of/ }).getByRole('button', { name: 'Publish' }),
    ).toBeEnabled();
    await publishWeek(owner, { venueId, weekStart });
  });

  test('Publish says nothing was sent', async () => {
    await page
      .getByRole('alertdialog', { name: /^Publish the Week of/ })
      .getByRole('button', { name: 'Publish' })
      .click();
    await expect(page.getByText("This Week's Rota is already Published. Nothing was sent this time.")).toBeVisible();
  });
});

test.describe.serial('when someone else deletes every Shift before the Owner Publishes', () => {
  test.beforeAll(async () => {
    const weekStart = addDays(thisWeek, 28);
    const sam = await addShift(owner, { id: venueId, timeZone }, shiftOn({ staffMemberId: samId, date: weekStart }));
    await openWeek(weekStart);
    await page.getByRole('button', { name: 'Publish', exact: true }).click();
    await expect(
      page.getByRole('alertdialog', { name: /^Publish the Week of/ }).getByRole('button', { name: 'Publish' }),
    ).toBeEnabled();
    await deleteShift(owner, { venueId, shift: sam });
  });

  test('Publish says the Week has no Shifts', async () => {
    await page
      .getByRole('alertdialog', { name: /^Publish the Week of/ })
      .getByRole('button', { name: 'Publish' })
      .click();
    await expect(page.getByText('This Week has no Shifts. Add a Shift before you Publish.').first()).toBeVisible();
  });

  test('the Publish dialog closes', async () => {
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
  });

  test('Publish is off in the empty Week', async () => {
    await expect(page.getByRole('button', { name: 'Publish', exact: true })).toBeDisabled();
  });
});

test.describe.serial('when the Owner is on a phone', () => {
  let phone: Page;

  test.beforeAll(async ({ browser }) => {
    const weekStart = addDays(thisWeek, 21);
    const sam = await addShift(owner, { id: venueId, timeZone }, shiftOn({ staffMemberId: samId, date: weekStart }));
    phone = await openJourneyPage(browser, phoneOptions(browser));
    await logIn(phone, owner, 'The Rose & Crown');
    await phone.goto(`/venues/${venueId}/rota/${weekStart}`);
    await expect(phone.getByRole('button', { name: 'Publish', exact: true })).toBeEnabled();
    await changeShift(owner, { venueId, shift: sam, changes: { notes: 'Bring the keys' } });
    await phone.getByRole('button', { name: 'Publish', exact: true }).click();
  });

  test.afterAll(async () => {
    await phone.close();
  });

  test('Publish says the note they added', async ({ browserName }, testInfo) => {
    const publish = phone.getByRole('alertdialog', { name: 'Publish this Rota?' });
    await publish.getByRole('button', { name: 'Publish' }).click();
    const changed = phone.getByRole('alertdialog', { name: 'This Rota has changed' });
    await expect(changed).toContainText('Notes: Bring the keys (was no notes)');
    await screenshotCloseUp(changed, { name: 'rota-changed-phone', browserName, testInfo });
  });
});

type ShiftOnArguments = { staffMemberId: string; date: string };

function shiftOn({ staffMemberId, date }: ShiftOnArguments) {
  return { staffMemberId, date, startTime: '12:00', endTime: '16:00' };
}

async function openWeek(weekStart: string) {
  await page.goto(`/venues/${venueId}/rota/${weekStart}`);
  await expect(page.getByRole('button', { name: 'Publish', exact: true })).toBeEnabled();
}
