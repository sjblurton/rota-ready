import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { addDays, formatWeekRange } from '@rota-ready/shared';
import { openPageIn, phoneOptions, screenshotStep } from './journey-page';
import {
  addDepartment,
  addRole,
  addShift,
  addStaffMember,
  changeShift,
  createVenue,
  logIn,
  putVenueOnPlan,
  signUpOwner,
  thisWeekShownTo,
  type Owner,
} from './seed';

const venueName = 'The Left Behind';

test.describe.serial('leaving Publish or Send Updates on a phone while it sends', () => {
  let context: BrowserContext;
  let page: Page;
  let owner: Owner;
  let venueId: string;
  let week: string;
  let rota: string;
  let nextWeekHeading: string;
  let kitsShift: Awaited<ReturnType<typeof addShift>>;

  function dialog() {
    return page.getByRole('alertdialog');
  }

  function shiftForm() {
    return page.getByRole('dialog', { name: 'Edit Shift' });
  }

  function bar() {
    return page.getByRole('region', { name: 'Rota actions' });
  }

  function toast(title: string) {
    return page.locator('[data-sonner-toast]').filter({ hasText: title });
  }

  async function holdBack(path: string) {
    const { promise: gate, resolve: release }: PromiseWithResolvers<void> = Promise.withResolvers();
    await page.route(path, async (route) => {
      await gate;
      await route.fallback();
    });
    return async () => {
      const answered = page.waitForEvent('requestfinished', (request) => request.method() === 'POST');
      release();
      await answered;
      await page.unroute(path);
    };
  }

  async function goToTheNextWeek() {
    await page.getByRole('link', { name: 'Next Week' }).click();
    await expect(page.getByRole('heading', { level: 2 })).toHaveText(nextWeekHeading);
  }

  async function sendAndLeave(button: 'Publish' | 'Send Updates') {
    const release = await holdBack(`**/rotas/${week}/${button === 'Publish' ? 'publish' : 'send-updates'}`);
    await bar().getByRole('button', { name: button }).click();
    await dialog().getByRole('button', { name: button, exact: true }).click();
    await dialog().getByRole('button', { name: 'Back' }).click();
    await expect(dialog()).toHaveCount(0);
    return release;
  }

  async function expectKitToSendTo() {
    await expect(dialog()).toContainText(rota);
    await expect(
      dialog()
        .getByRole('list', { name: 'Send these yourself' })
        .getByRole('button', { name: "Copy Kit Morgan's Staff Link" }),
    ).toBeVisible();
  }

  async function changeKitsEndBy(hours: number) {
    const endsAt = new Date(Date.parse(kitsShift.endsAt) + hours * 3_600_000).toISOString();
    await changeShift(owner, { venueId, shift: kitsShift, changes: { endsAt } });
    await page.goto(`/venues/${venueId}/rota/${week}`);
  }

  async function typeANoteOnAShift() {
    await page.getByRole('table', { name: 'Rota' }).getByRole('columnheader').nth(0).getByRole('button').click();
    await page.getByRole('button', { name: /^Edit Kit Morgan's Shift/ }).click();
    await shiftForm().getByLabel('Notes (optional)').fill('Bring the cellar keys');
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone: 'Europe/London' });
    venueId = venue.id;
    await putVenueOnPlan(venueId, 'preview');
    context = await browser.newContext(phoneOptions(browser));
    page = await openPageIn(context);
    await logIn(page, owner, venueName);
    const thisWeek = await thisWeekShownTo(page, venueId);
    week = addDays(thisWeek, 14);
    const range = formatWeekRange(week, { today: thisWeek });
    rota = `Kitchen, ${range.first} to ${range.last}`;
    const nextRange = formatWeekRange(addDays(week, 7), { today: thisWeek });
    nextWeekHeading = `${nextRange.first} to ${nextRange.last}`;
    const chef = await addRole(owner, { venueId, name: 'Chef' });
    await addDepartment(owner, venueId, { name: 'Bar', currentDepartmentName: 'Kitchen' });
    const kit = await addStaffMember(owner, venueId, { name: 'Kit Morgan', roleId: chef.id });
    kitsShift = await addShift(owner, venue, {
      staffMemberId: kit.id,
      date: week,
      startTime: '09:00',
      endTime: '15:00',
    });
    await page.goto(`/venues/${venueId}/rota/${week}`);
  });

  test.afterAll(async () => {
    await context.close();
    await owner.api.dispose();
  });

  test('says Publish worked on the next Week, and opens who to send to', async ({ browserName }, testInfo) => {
    const release = await sendAndLeave('Publish');
    await goToTheNextWeek();
    await release();
    await expect(toast('Rota published')).toContainText(rota);
    await expect(dialog()).toHaveCount(0);
    await screenshotStep(page, { browserName, testInfo });
    await toast('Rota published').getByRole('button', { name: 'See result' }).click();
    await expect(dialog()).toHaveAccessibleName('Published this Rota');
    await expectKitToSendTo();
    await screenshotStep(page, { browserName, testInfo });
    await dialog().getByRole('button', { name: 'Done' }).click();
    await expect(dialog()).toHaveCount(0);
    await expect(page).toHaveURL(new RegExp(`/rota/${addDays(week, 7)}`));
  });

  test('says Send Updates worked on the next Week, and opens what changed', async ({ browserName }, testInfo) => {
    await changeKitsEndBy(1);
    const release = await sendAndLeave('Send Updates');
    await goToTheNextWeek();
    await release();
    await expect(toast('Updates sent')).toContainText(rota);
    await expect(dialog()).toHaveCount(0);
    await toast('Updates sent').getByRole('button', { name: 'See result' }).click();
    await expect(dialog()).toHaveAccessibleName('Sent updates for this Rota');
    await expectKitToSendTo();
    await expect(dialog()).toContainText('09:00–16:00: was 09:00–15:00');
    await screenshotStep(page, { browserName, testInfo });
    await dialog().getByRole('button', { name: 'Done' }).click();
  });

  test('says Send Updates failed on the next Week, and names the Rota', async () => {
    await changeKitsEndBy(2);
    const path = `**/rotas/${week}/send-updates`;
    await page.route(path, (route) => route.fulfill({ status: 500, json: { code: 'internal_error' } }));
    const release = await sendAndLeave('Send Updates');
    await goToTheNextWeek();
    await release();
    await page.unroute(path);
    await expect(toast('Updates not sent')).toContainText(rota);
  });

  test('does not claim the send failed when the connection was lost', async () => {
    await page.goto(`/venues/${venueId}/rota/${week}`);
    const path = `**/rotas/${week}/send-updates`;
    await page.route(path, (route) => route.abort('connectionfailed'));
    const { promise: gate, resolve: release }: PromiseWithResolvers<void> = Promise.withResolvers();
    await page.route(path, async (route) => {
      await gate;
      await route.fallback();
    });
    await bar().getByRole('button', { name: 'Send Updates' }).click();
    await dialog().getByRole('button', { name: 'Send Updates', exact: true }).click();
    await dialog().getByRole('button', { name: 'Back' }).click();
    await goToTheNextWeek();
    release();
    await expect(toast('The updates may not have been sent')).toContainText(rota);
    await page.unroute(path);
  });

  test('keeps what was typed in a Shift form on the next Week', async ({ browserName }, testInfo) => {
    await changeKitsEndBy(3);
    await addShift(
      owner,
      { id: venueId, timeZone: 'Europe/London' },
      { staffMemberId: kitsShift.staffMemberId, date: addDays(week, 7), startTime: '10:00', endTime: '14:00' },
    );
    const release = await sendAndLeave('Send Updates');
    await goToTheNextWeek();
    await typeANoteOnAShift();
    await release();
    await expect(toast('Updates sent')).toBeVisible();
    await expect(dialog()).toHaveCount(0);
    await expect(shiftForm().getByLabel('Notes (optional)')).toHaveValue('Bring the cellar keys');
    await toast('Updates sent').getByRole('button', { name: 'See result' }).click();
    await expectKitToSendTo();
    await screenshotStep(page, { browserName, testInfo });
    await dialog().getByRole('button', { name: 'Done' }).click();
    await expect(shiftForm().getByLabel('Notes (optional)')).toHaveValue('Bring the cellar keys');
  });

  test('keeps what was typed in a Shift form when the result opens on the same Week', async () => {
    await changeKitsEndBy(4);
    const release = await sendAndLeave('Send Updates');
    await typeANoteOnAShift();
    await release();
    await expect(dialog()).toHaveAccessibleName('Sent updates for this Rota');
    await dialog().getByRole('button', { name: 'Done' }).click();
    await expect(shiftForm().getByLabel('Notes (optional)')).toHaveValue('Bring the cellar keys');
  });
});
