import { expect, test, type Page, type Request } from '@playwright/test';
import { addDays, formatLocalDate } from '@rota-ready/shared';
import { openJourneyPage, phoneOptions, screenshotCloseUp, screenshotStep } from './journey-page';
import {
  addRole,
  addShift,
  addStaffMember,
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
let samId: string;
let joId: string;
let thisWeek: string;

test.beforeAll(async ({ browser, baseURL }) => {
  owner = await signUpOwner(baseURL);
  venueId = (await createVenue(owner, { name: 'The Rose & Crown', timeZone })).id;
  const roleId = (await addRole(owner, { venueId, name: 'Floor' })).id;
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

test.describe.serial('when someone else changes the Published Rota before the Owner Sends Updates', () => {
  let weekStart: string;

  test.beforeAll(async () => {
    weekStart = addDays(thisWeek, 7);
    const { sam, jo } = await publishWithAnUnsentShift(weekStart);
    await openWeek(weekStart);
    const anHourLater = new Date(Date.parse(sam.endsAt) + 60 * 60 * 1000).toISOString();
    await changeShift(owner, { venueId, shift: sam, changes: { endsAt: anHourLater } });
    await deleteShift(owner, { venueId, shift: jo });
    await addShift(owner, { id: venueId, timeZone }, shiftOn({ staffMemberId: joId, date: addDays(weekStart, 3) }));
    await page.getByRole('button', { name: 'Send Updates', exact: true }).click();
  });

  test('Send Updates says the Rota has changed', async ({ browserName }, testInfo) => {
    await page
      .getByRole('alertdialog', { name: /^Send updates for the Week of/ })
      .getByRole('button', { name: 'Send Updates' })
      .click();
    await expect(page.getByRole('alertdialog', { name: 'This Rota has changed' })).toContainText('Nothing was sent.');
    await screenshotCloseUp(page.getByRole('alertdialog', { name: 'This Rota has changed' }), {
      name: 'rota-changed-send-updates',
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
      `Deleted: Jo Patel, ${formatLocalDate(addDays(weekStart, 1))}, 12:00–16:00`,
    );
  });

  test('it shows the Shift they added', async () => {
    await expect(page.getByRole('alertdialog', { name: 'This Rota has changed' })).toContainText(
      `Added: Jo Patel, ${formatLocalDate(addDays(weekStart, 3))}, 12:00–16:00`,
    );
  });

  test('OK closes the message', async () => {
    await page.getByRole('alertdialog', { name: 'This Rota has changed' }).getByRole('button', { name: 'OK' }).click();
    await expect(page.getByRole('alertdialog', { name: 'This Rota has changed' })).toBeHidden();
  });

  test('the Send Updates box closes with it', async () => {
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
  });

  test("focus is on the Rota's Send Updates button", async () => {
    await expect(page.getByRole('button', { name: 'Send Updates', exact: true })).toBeFocused();
  });

  test('Send Updates opens its box again', async () => {
    await page.getByRole('button', { name: 'Send Updates', exact: true }).click();
    await expect(page.getByRole('alertdialog', { name: /^Send updates for the Week of/ })).toBeVisible();
  });

  test('Send Updates then sends them', async () => {
    await page
      .getByRole('alertdialog', { name: /^Send updates for the Week of/ })
      .getByRole('button', { name: 'Send Updates' })
      .click();
    await expect(page.getByRole('alertdialog')).toContainText("Rota Ready hasn't messaged anyone");
  });
});

test.describe.serial('when the Rota fails to load again after it has changed', () => {
  let rota: string;

  test.beforeAll(async () => {
    const weekStart = addDays(thisWeek, 14);
    rota = `**/api/venues/*/departments/*/rotas/${weekStart}`;
    const { sam } = await publishWithAnUnsentShift(weekStart);
    await openWeek(weekStart);
    await page.getByRole('button', { name: 'Send Updates', exact: true }).click();
    await changeShift(owner, { venueId, shift: sam, changes: { notes: 'Count the till' } });
    await page.route(rota, (route) => route.abort('connectionrefused'));
  });

  test.afterAll(async () => {
    await page.unroute(rota);
  });

  test('Send Updates says to check the Rota', async () => {
    await page
      .getByRole('alertdialog', { name: /^Send updates for the Week of/ })
      .getByRole('button', { name: 'Send Updates' })
      .click();
    await expect(
      page.getByText('This Rota has changed, so nothing was sent. Check it and Send Updates again.'),
    ).toBeVisible();
  });

  test('the Send Updates box closes', async () => {
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
  });
});

test.describe.serial('when the Owner double-clicks Send Updates', () => {
  let sent = 0;
  let weekStart: string;

  test.beforeAll(async () => {
    weekStart = addDays(thisWeek, 21);
    await publishWithAnUnsentShift(weekStart);
    await openWeek(weekStart);
    await page.getByRole('button', { name: 'Send Updates', exact: true }).click();
    page.on('request', countSend);
  });

  test.afterAll(() => {
    page.off('request', countSend);
  });

  test('what changed for each person shows', async () => {
    await page
      .getByRole('alertdialog', { name: /^Send updates for the Week of/ })
      .getByRole('button', { name: 'Send Updates' })
      .dblclick();
    await expect(page.getByRole('alertdialog').getByRole('listitem').filter({ hasText: 'Sam Jones' })).toContainText(
      `${formatLocalDate(addDays(weekStart, 2))}, 12:00–16:00: new`,
    );
  });

  test('the updates are sent once', () => {
    expect(sent).toBe(1);
  });

  function countSend(request: Request) {
    if (request.method() === 'POST' && request.url().endsWith('/send-updates')) {
      sent += 1;
    }
  }
});

test.describe.serial('when the Owner is on a phone', () => {
  let phone: Page;

  test.beforeAll(async ({ browser }) => {
    const weekStart = addDays(thisWeek, 28);
    const { sam } = await publishWithAnUnsentShift(weekStart);
    phone = await openJourneyPage(browser, phoneOptions(browser));
    await logIn(phone, owner, 'The Rose & Crown');
    await phone.goto(`/venues/${venueId}/rota/${weekStart}`);
    await expect(phone.getByRole('button', { name: 'Send Updates', exact: true })).toBeEnabled();
    await changeShift(owner, { venueId, shift: sam, changes: { notes: 'Bring the keys' } });
    await phone.getByRole('button', { name: 'Send Updates', exact: true }).click();
  });

  test.afterAll(async () => {
    await phone.close();
  });

  test('Send Updates says the note they added', async ({ browserName }, testInfo) => {
    await phone
      .getByRole('alertdialog', { name: 'Send updates for this Rota?' })
      .getByRole('button', { name: 'Send Updates' })
      .click();
    const changed = phone.getByRole('alertdialog', { name: 'This Rota has changed' });
    await expect(changed).toContainText('Notes: Bring the keys (was no notes)');
    await screenshotCloseUp(changed, { name: 'rota-changed-send-updates-phone', browserName, testInfo });
  });
});

function shiftOn({ staffMemberId, date }: ShiftOnArguments) {
  return { staffMemberId, date, startTime: '12:00', endTime: '16:00' };
}

type ShiftOnArguments = { staffMemberId: string; date: string };

async function publishWithAnUnsentShift(weekStart: string) {
  const venue = { id: venueId, timeZone };
  const sam = await addShift(owner, venue, shiftOn({ staffMemberId: samId, date: weekStart }));
  const jo = await addShift(owner, venue, shiftOn({ staffMemberId: joId, date: addDays(weekStart, 1) }));
  await publishWeek(owner, { venueId, weekStart });
  await addShift(owner, venue, shiftOn({ staffMemberId: samId, date: addDays(weekStart, 2) }));
  return { sam, jo };
}

async function openWeek(weekStart: string) {
  await page.goto(`/venues/${venueId}/rota/${weekStart}`);
  await expect(page.getByRole('button', { name: 'Send Updates', exact: true })).toBeEnabled();
}
