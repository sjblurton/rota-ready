import { expect, test, type BrowserContext, type Locator, type Page, type Route } from '@playwright/test';
import { addDays, formatWeekRange } from '@rota-ready/shared';
import { resizeWindow } from './resize-window';
import { openPageIn, phoneOptions, screenshotCloseUp, screenshotStep } from './journey-page';
import {
  addDepartment,
  addRole,
  addShift,
  addStaffMember,
  addUnavailableEveryWeek,
  changeShift,
  createVenue,
  logIn,
  putVenueOnPlan,
  setStaffMemberHours,
  signUpOwner,
  thisWeekShownTo,
  weekHeadingName,
  type Owner,
} from './seed';

const venueName = 'The Long List';

type Time = { day: number; startTime: string; endTime: string };

const WEDNESDAY = 2;
const THURSDAY = 3;
const FRIDAY = 4;
const SATURDAY = 5;
const TUESDAY = 1;

function on(day: number, startTime: string, endTime: string): Time {
  return { day, startTime, endTime };
}

const STAFF = [
  {
    name: 'Dan Price',
    email: 'dan@example.com',
    phone: '07700 900101',
    maximumHours: 10,
    unavailable: { days: 'wednesday', time: 'all_day' },
    shifts: [on(WEDNESDAY, '10:00', '18:00'), on(FRIDAY, '10:00', '18:00')],
  },
  {
    name: 'Ellie Ward',
    email: 'ellie@example.com',
    phone: '020 7946 0958',
    maximumHours: null,
    unavailable: { days: 'every_day', time: 'after', startsAt: '22:00' },
    shifts: [on(TUESDAY, '14:00', '23:30'), on(WEDNESDAY, '07:00', '15:00'), on(SATURDAY, '14:00', '23:00')],
  },
  {
    name: 'Kit Morgan',
    email: null,
    phone: '+44 (0)7700 900103',
    maximumHours: 15,
    unavailable: { days: 'every_day', time: 'before', endsAt: '12:00' },
    shifts: [on(WEDNESDAY, '09:00', '15:00'), on(FRIDAY, '17:00', '23:30'), on(SATURDAY, '08:00', '15:00')],
  },
  {
    name: 'Priya Venkataraghavan-Montgomeryshire',
    email: 'priya@example.com',
    phone: null,
    maximumHours: 20,
    unavailable: { days: 'thursday', time: 'after', startsAt: '22:00' },
    shifts: [on(THURSDAY, '15:00', '23:30'), on(FRIDAY, '08:00', '18:00'), on(SATURDAY, '09:00', '19:00')],
  },
] as const;

async function tap(control: Locator) {
  const { x = 0, y = 0, width = 0, height = 0 } = (await control.boundingBox()) ?? {};
  await control.page().mouse.click(x + width / 2, y + height / 2);
}

async function pressTheBrowsersBack(on: Page) {
  const heldThere = on.evaluate(
    () =>
      new Promise<void>((resolve) => {
        let moves = 0;
        addEventListener('popstate', () => {
          moves += 1;
          if (moves === 2) {
            resolve();
          }
        });
      }),
  );
  await on.goBack();
  await heldThere;
}

test.describe.serial('Publish and Send Updates on a phone', () => {
  let context: BrowserContext;
  let page: Page;
  let owner: Owner;
  let venueId: string;
  let week: string;
  let dates: string;
  let kitsShift: Awaited<ReturnType<typeof addShift>>;

  function dialog() {
    return page.getByRole('alertdialog');
  }

  function bar() {
    return page.getByRole('region', { name: 'Rota actions' });
  }

  function back() {
    return dialog().getByRole('button', { name: 'Back' });
  }

  async function holdBack(on: Page, path: string) {
    const { promise: gate, resolve: release }: PromiseWithResolvers<void> = Promise.withResolvers();
    const asked: string[] = [];
    await on.route(path, async (route: Route) => {
      asked.push(route.request().url());
      await gate;
      await route.fallback();
    });
    return {
      asked,
      release: async () => {
        const answered = on.waitForEvent('requestfinished', (request) => request.method() === 'POST');
        release();
        await answered;
        await on.unrouteAll({ behavior: 'wait' });
      },
    };
  }

  async function expectWeek(on: Page, weekStart: string) {
    await expect(on).toHaveURL(new RegExp(`/rota/${weekStart}`));
    await expect(on.getByRole('heading', { level: 2, name: weekHeadingName(weekStart) })).toBeVisible();
  }

  async function arriveFromTheNextWeek(on: Page) {
    await on.getByRole('link', { name: 'Next Week' }).click();
    await expectWeek(on, addDays(week, 7));
    await on.getByRole('link', { name: 'Previous Week' }).click();
    await expectWeek(on, week);
  }

  async function failWith500(path: string) {
    await page.route(path, (route) => route.fulfill({ status: 500, json: { code: 'internal_error' } }));
  }

  async function tryEveryWayOutOnAPhone() {
    await expect(back()).toBeDisabled();
    await tap(back());
    await page.keyboard.press('Escape');
    await pressTheBrowsersBack(page);
  }

  async function openInNewTab(link: Locator) {
    const opening = context.waitForEvent('page');
    await link.click();
    return opening;
  }

  async function whatsAppMessageOf(link: Locator) {
    const tab = await openInNewTab(link);
    const url = new URL(tab.url());
    await tab.close();
    return { number: url.pathname.slice(1), text: url.searchParams.get('text') };
  }

  function emailed(name: string) {
    return dialog().getByRole('list', { name: 'Emailed' }).getByRole('listitem').filter({ hasText: name });
  }

  async function changeKitsEnd(endsAt: Date) {
    await changeShift(owner, { venueId, shift: kitsShift, changes: { endsAt: endsAt.toISOString() } });
    await page.reload();
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone: 'Europe/London' });
    venueId = venue.id;
    await putVenueOnPlan(venueId, 'preview');
    context = await browser.newContext(phoneOptions(browser));
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await context.route('https://wa.me/**', (route) => route.fulfill({ body: 'WhatsApp' }));
    page = await openPageIn(context);
    await logIn(page, owner, venueName);
    const thisWeek = await thisWeekShownTo(page, venueId);
    week = addDays(thisWeek, 14);
    const range = formatWeekRange(week, { today: thisWeek });
    dates = `${range.first} to ${range.last}`;
    const chef = await addRole(owner, { venueId, name: 'Chef' });
    for (const { name, email, phone, maximumHours, unavailable, shifts } of STAFF) {
      const staffMember = await addStaffMember(owner, venueId, {
        name,
        roleId: chef.id,
        ...(email && { email }),
        ...(phone && { phone }),
      });
      if (maximumHours) {
        await setStaffMemberHours(owner, {
          venueId,
          staffMemberId: staffMember.id,
          hours: { targetHours: null, maximumHours },
        });
      }
      await addUnavailableEveryWeek(owner, { venueId, staffMemberId: staffMember.id, entry: unavailable });
      for (const { day, startTime, endTime } of shifts) {
        const shift = await addShift(owner, venue, {
          staffMemberId: staffMember.id,
          date: addDays(week, day),
          startTime,
          endTime,
        });
        if (name === 'Kit Morgan' && day === WEDNESDAY) {
          kitsShift = shift;
        }
      }
    }
    await page.goto(`/venues/${venueId}/rota/${week}`);
  });

  test.afterAll(async () => {
    await context.close();
    await owner.api.dispose();
  });

  test('asks on a full screen, with 12 warnings grouped under each name', async ({ browserName }, testInfo) => {
    await bar().getByRole('button', { name: 'Publish' }).click();
    await expect(dialog()).toHaveAccessibleName('Publish this Rota?');
    await expect(dialog()).toContainText(dates);
    await expect(dialog()).toBeFocused();
    await expect(dialog().getByRole('heading', { name: '12 warnings' })).toBeVisible();
    await expect(dialog().getByRole('list', { name: 'Open warnings' }).getByRole('heading')).toHaveText(
      STAFF.map(({ name }) => name),
    );
    await screenshotStep(page, { browserName, testInfo });
  });

  test('says who is emailed, and that the next screen has the link for anyone else', async () => {
    await expect(dialog()).toContainText(
      'Each Staff Member with Shifts on this Rota who has an email address is emailed their Staff Link. The next screen has the link to send anyone else.',
    );
  });

  test('takes each name out of its lines', async () => {
    const warnings = dialog().getByRole('list', { name: 'Open warnings' });
    await expect(warnings.locator('li li')).toHaveCount(12);
    for (const { name } of STAFF) {
      await expect(warnings.locator('li li').filter({ hasText: name })).toHaveCount(0);
    }
  });

  test('scrolls the whole page, with Publish in reach and no Cancel', async ({ browserName }, testInfo) => {
    const warnings = dialog().getByRole('list', { name: 'Open warnings' });
    expect(await warnings.evaluate((list) => list.scrollHeight - list.clientHeight)).toBe(0);
    await expect(dialog().getByRole('button', { name: 'Publish', exact: true })).toBeInViewport({ ratio: 1 });
    await expect(dialog().getByRole('button', { name: 'Cancel' })).toHaveCount(0);
    await dialog()
      .getByRole('link', { name: /How does this work/ })
      .scrollIntoViewIfNeeded();
    await expect(dialog().getByRole('button', { name: 'Publish', exact: true })).toBeInViewport({ ratio: 1 });
    await screenshotCloseUp(dialog(), { name: 'warnings-end', browserName, testInfo });
  });

  test('stays on the question when Publish fails, and lets you leave', async () => {
    const publish = `**/rotas/${week}/publish`;
    await dialog().getByRole('button', { name: 'Back' }).click();
    await arriveFromTheNextWeek(page);
    await bar().getByRole('button', { name: 'Publish' }).click();
    await failWith500(publish);
    const held = await holdBack(page, publish);
    await dialog().getByRole('button', { name: 'Publish', exact: true }).click();
    await tryEveryWayOutOnAPhone();
    await held.release();
    await expect(page.locator('[data-sonner-toast]')).toBeVisible();
    await expect(dialog()).toHaveAccessibleName('Publish this Rota?');
    await expect(dialog().getByRole('button', { name: 'Publish', exact: true })).toBeEnabled();
    await expect(back()).toBeEnabled();
    await back().click();
    await expect(dialog()).toHaveCount(0);
  });

  test('cannot be left while Publish is sending, then shows the result', async ({ browserName }, testInfo) => {
    await arriveFromTheNextWeek(page);
    const held = await holdBack(page, `**/rotas/${week}/publish`);
    await bar().getByRole('button', { name: 'Publish' }).click();
    await dialog().getByRole('button', { name: 'Publish', exact: true }).click();
    const sending = dialog().getByRole('button', { name: 'Publishing…' });
    await expect(sending).toBeDisabled();
    await expect(back()).toHaveCSS('opacity', '0.5');
    await screenshotStep(page, { browserName, testInfo });
    await tryEveryWayOutOnAPhone();
    await expect(dialog()).toHaveAccessibleName('Publish this Rota?');
    await expect(sending).toBeDisabled();
    await expect(page).toHaveURL(new RegExp(`/rota/${week}`));
    expect(held.asked).toHaveLength(1);
    await held.release();
    await expect(dialog()).toHaveAccessibleName('Published this Rota');
    await expect(dialog()).toContainText(dates);
    await expect(back()).toBeEnabled();
  });

  test('lists who to send to before who was emailed, with buttons for each', async ({ browserName }, testInfo) => {
    await expect(dialog().getByRole('heading', { level: 3 })).toHaveText(['Send these yourself', 'Emailed']);
    await expect(dialog().getByRole('list', { name: 'Send these yourself' }).getByRole('listitem')).toHaveText([
      'Kit MorganNo emailCopy linkOpenWhatsApp',
    ]);
    await expect(dialog().getByRole('list', { name: 'Emailed' }).getByRole('listitem')).toHaveText([
      'Dan PriceSentCopy linkOpenWhatsApp',
      'Ellie WardSentCopy linkOpenChoose in WhatsApp',
      'Priya Venkataraghavan-MontgomeryshireSentCopy linkOpenChoose in WhatsApp',
    ]);
    await expect(dialog().getByRole('alert')).toHaveCount(0);
    await screenshotStep(page, { browserName, testInfo });
  });

  test("opens an emailed Staff Member's Staff Link page from the list", async () => {
    const tab = await openInNewTab(emailed('Dan Price').getByRole('link', { name: "Open Dan Price's Staff Link" }));
    await expect(tab.getByRole('heading', { level: 1 })).toHaveText('Hi Dan');
    await tab.close();
  });

  test('writes a group message with no number and no Staff Link', async () => {
    const message = await whatsAppMessageOf(dialog().getByRole('link', { name: 'Message the group' }));
    expect(message.number).toBe('');
    expect(message.text).toContain(`The Rota at ${venueName} for the week of`);
    expect(message.text).toContain('Reply if you need your link.');
    expect(message.text).not.toContain('/s/');
  });

  test('marks each person once their link is opened in WhatsApp or copied', async ({ browserName }, testInfo) => {
    const message = await whatsAppMessageOf(
      emailed('Dan Price').getByRole('link', { name: 'WhatsApp Dan Price their Staff Link' }),
    );
    expect(message.number).toBe('447700900101');
    expect(message.text).toMatch(/^Hi Dan, the Rota at .+ See your Shifts here: http.+\/s\/[\w-]{43}$/);
    await expect(emailed('Dan Price')).toContainText('Opened in WhatsApp');
    await emailed('Ellie Ward').getByRole('button', { name: "Copy Ellie Ward's Staff Link" }).click();
    await expect(page.locator('[data-sonner-toast]')).toHaveText("Ellie Ward's link copied");
    await expect(emailed('Ellie Ward')).toContainText('Link copied');
    await screenshotCloseUp(dialog().getByRole('list', { name: 'Emailed' }), {
      name: 'marked-people',
      browserName,
      testInfo,
    });
  });

  test('lets the Owner choose the chat for someone with no mobile number', async () => {
    const priya = emailed('Priya');
    const message = await whatsAppMessageOf(
      priya.getByRole('link', { name: /^Choose in WhatsApp who gets Priya .+'s Staff Link$/ }),
    );
    expect(message.number).toBe('');
    expect(message.text).toMatch(/^Hi Priya, the Rota at .+ See your Shifts here: http.+\/s\/[\w-]{43}$/);
    await expect(priya).toContainText('Opened in WhatsApp');
  });

  test('fits the buttons on the narrowest phone, then closes', async ({ browserName }, testInfo) => {
    const usual = page.viewportSize() ?? { width: 390, height: 844 };
    await resizeWindow(page, { width: 360, height: 800 });
    const list = dialog().getByRole('list', { name: 'Emailed' });
    expect(await list.evaluate((element) => element.scrollWidth - element.clientWidth)).toBe(0);
    const buttons = await list.getByRole('button').or(list.getByRole('link')).all();
    for (const button of buttons) {
      await button.scrollIntoViewIfNeeded();
      await expect(button).toBeInViewport({ ratio: 1 });
      expect((await button.boundingBox())?.height).toBeGreaterThanOrEqual(44);
    }
    await screenshotStep(page, { browserName, testInfo });
    await resizeWindow(page, usual);
    await dialog().getByRole('button', { name: 'Done' }).click();
    await expect(dialog()).toHaveCount(0);
  });

  test('asks before Send Updates on a full screen', async ({ browserName }, testInfo) => {
    await changeKitsEnd(new Date(Date.parse(kitsShift.endsAt) + 3_600_000));
    await bar().getByRole('button', { name: 'Send Updates' }).click();
    await expect(dialog()).toBeFocused();
    await expect(dialog()).toHaveAccessibleName('Send updates for this Rota?');
    await expect(dialog()).toContainText(dates);
    await expect(dialog().getByRole('button', { name: 'Cancel' })).toHaveCount(0);
    await expect(dialog()).toContainText(
      'Each Staff Member affected by a new, Changed or Removed Shift who has an email address is emailed their Staff Link and what changed.',
    );
    await screenshotStep(page, { browserName, testInfo });
  });

  test('stays on the question when Send Updates fails, and lets you leave', async () => {
    const send = `**/rotas/${week}/send-updates`;
    await dialog().getByRole('button', { name: 'Back' }).click();
    await arriveFromTheNextWeek(page);
    await bar().getByRole('button', { name: 'Send Updates' }).click();
    await failWith500(send);
    const held = await holdBack(page, send);
    await dialog().getByRole('button', { name: 'Send Updates' }).click();
    await tryEveryWayOutOnAPhone();
    await held.release();
    await expect(page.locator('[data-sonner-toast]')).toBeVisible();
    await expect(dialog()).toHaveAccessibleName('Send updates for this Rota?');
    await expect(dialog().getByRole('button', { name: 'Send Updates' })).toBeEnabled();
    await back().click();
    await expect(dialog()).toHaveCount(0);
  });

  test('cannot be left while Send Updates is sending, then shows what changed', async ({ browserName }, testInfo) => {
    await arriveFromTheNextWeek(page);
    const held = await holdBack(page, `**/rotas/${week}/send-updates`);
    await bar().getByRole('button', { name: 'Send Updates' }).click();
    await dialog().getByRole('button', { name: 'Send Updates' }).click();
    const sending = dialog().getByRole('button', { name: 'Sending…' });
    await expect(sending).toBeDisabled();
    await tryEveryWayOutOnAPhone();
    await expect(dialog()).toHaveAccessibleName('Send updates for this Rota?');
    await expect(sending).toBeDisabled();
    await expect(page).toHaveURL(new RegExp(`/rota/${week}`));
    expect(held.asked).toHaveLength(1);
    await held.release();
    await expect(dialog()).toHaveAccessibleName('Sent updates for this Rota');
    await expect(dialog().getByRole('list', { name: 'Send these yourself' }).getByRole('listitem')).toContainText(
      '09:00–16:00: was 09:00–15:00',
    );
    await screenshotStep(page, { browserName, testInfo });
    await dialog().getByRole('button', { name: 'Done' }).click();
    await expect(dialog()).toHaveCount(0);
  });

  test('asks about Discard changes for this Rota, with its dates', async ({ browserName }, testInfo) => {
    await changeKitsEnd(new Date(Date.parse(kitsShift.endsAt) + 7_200_000));
    await bar().getByRole('button', { name: 'More' }).click();
    await page.getByRole('button', { name: 'Discard changes' }).click();
    const question = page.getByRole('alertdialog', { name: 'Discard unsent changes for this Rota?' });
    await expect(question).toContainText(dates);
    await screenshotStep(page, { browserName, testInfo });
    await question.getByRole('button', { name: 'Cancel' }).click();
  });

  test('cannot be left on a computer while Send Updates is sending', async ({ browser }) => {
    const computer = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const wide = await openPageIn(computer);
    await logIn(wide, owner, venueName);
    await wide.goto(`/venues/${venueId}/rota/${week}`);
    await arriveFromTheNextWeek(wide);
    const held = await holdBack(wide, `**/rotas/${week}/send-updates`);
    const question = wide.getByRole('alertdialog');
    const trigger = wide.getByRole('button', { name: 'Send Updates' });
    await trigger.click();
    await question.getByRole('button', { name: 'Send Updates' }).click();
    for (const name of ['Close', 'Cancel']) {
      await expect(question.getByRole('button', { name })).toBeDisabled();
      await tap(question.getByRole('button', { name }));
    }
    await wide.keyboard.press('Escape');
    await wide.mouse.click(5, 5);
    await pressTheBrowsersBack(wide);
    await expect(question.getByRole('button', { name: 'Sending…' })).toBeDisabled();
    await expect(wide).toHaveURL(new RegExp(`/rota/${week}`));
    expect(held.asked).toHaveLength(1);
    await held.release();
    await expect(question).toHaveAccessibleName(/^Sent updates for the Week of/);
    await question.getByRole('button', { name: 'Close' }).click();
    await expect(question).toHaveCount(0);
    await computer.close();
  });

  test('names the Department in the group message once the Venue has two', async () => {
    await addDepartment(owner, venueId, { name: 'Bar', currentDepartmentName: 'Kitchen' });
    await changeKitsEnd(new Date(Date.parse(kitsShift.endsAt) + 10_800_000));
    await bar().getByRole('button', { name: 'Send Updates' }).click();
    await dialog().getByRole('button', { name: 'Send Updates' }).click();
    const message = await whatsAppMessageOf(dialog().getByRole('link', { name: 'Message the group' }));
    expect(message.text).toContain(`The Kitchen Rota at ${venueName} for the week of`);
  });

  test("lets the Owner choose the chat from a Staff Member's Staff Link on a phone", async ({
    browserName,
  }, testInfo) => {
    await page.goto(`/venues/${venueId}/staff`);
    await page.getByRole('button', { name: /Ellie Ward/ }).click();
    await page.getByRole('dialog', { name: 'Ellie Ward' }).getByRole('button', { name: 'Staff Link' }).click();
    const staffLink = page.getByRole('dialog', { name: 'Staff Link', exact: true });
    const choose = staffLink.getByRole('link', { name: "Choose in WhatsApp who gets Ellie Ward's Staff Link" });
    const message = await whatsAppMessageOf(choose);
    expect(message.number).toBe('');
    expect(message.text).toMatch(/^Hi Ellie, here's your link .+\/s\/[\w-]{43}$/);
    await screenshotStep(page, { browserName, testInfo });
  });
});
