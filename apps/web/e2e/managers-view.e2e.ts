import AxeBuilder from '@axe-core/playwright';
import { addDays, departmentListSchema, formatLocalDate, weekStartOf } from '@rota-ready/shared';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import {
  fastForwardOnceApiIsIdle,
  openJourneyPage,
  openPageIn,
  screenshotCloseUp,
  screenshotStep,
  waitForAnimations,
} from './journey-page';
import {
  addDepartment,
  addRole,
  addShift,
  addSpecialDay,
  addStaffMember,
  createVenue,
  giveManagerAccess,
  goToWeek,
  publishWeek,
  putVenueOnPlan,
  removeManagerAccess,
  removeManagerFromVenue,
  markSeenAsStaffMember,
  signUpManager,
  signUpOwner,
  staffLinkOf,
  type Owner,
} from './seed';
import { resizeWindow } from './resize-window';

const venueName = 'The Rose & Crown';
const timeZone = 'Europe/London';
const TUESDAY = 1;
const WEDNESDAY = 2;

test.describe.serial('A Manager who can view a Department', () => {
  let page: Page;
  let owner: Owner;
  let manager: Owner;
  let venueId: string;
  let barId: string;
  let kitchenId: string;
  let thisWeek: string;
  let nextWeek: string;
  let shiftId: string;
  let samId: string;
  let venue: { id: string; timeZone: string };
  let samStaffLink: string;

  function weekHeading() {
    return page.getByRole('heading', { level: 2, name: /^Week of / });
  }

  function pageHeading() {
    return page.getByRole('heading', { level: 1 });
  }

  function rotaGrid() {
    return page.getByRole('table', { name: 'Rota' });
  }

  function daySheet(dayOfWeek: number) {
    return page.getByRole('dialog', { name: formatLocalDate(addDays(thisWeek, dayOfWeek)) });
  }

  function samsSeenShift() {
    return rotaGrid().getByRole('button', { name: /^View Sam Jones's Shift on .*\. Seen$/ });
  }

  function shiftDialog() {
    return page.getByRole('dialog', { name: 'Shift' });
  }

  async function submitLogin(onPage: Page) {
    await onPage.goto('/login');
    await onPage.getByLabel('Email').fill(manager.email);
    await onPage.getByLabel('Password').fill(manager.password);
    await onPage.getByRole('button', { name: 'Log in' }).click();
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    venue = await createVenue(owner, { name: venueName, timeZone });
    venueId = venue.id;
    await putVenueOnPlan(venueId, 'pro');
    const bar = await addDepartment(owner, venueId, { name: 'Bar', currentDepartmentName: 'Kitchen' });
    barId = bar.id;
    const departments = departmentListSchema.parse(
      await (await owner.api.get(`/api/venues/${venueId}/departments`)).json(),
    );
    const kitchen = departments.find(({ name }) => name === 'Kitchen');
    if (!kitchen) {
      throw new Error('No Kitchen');
    }
    kitchenId = kitchen.id;
    const cook = await addRole(owner, { venueId, name: 'Cook' });
    const sam = await addStaffMember(owner, venueId, {
      name: 'Sam Jones',
      roleId: cook.id,
      email: 'sam@example.com',
      phone: '07700 900123',
    });
    samId = sam.id;
    const today = new Date((await owner.api.get('/api/health')).headers().date ?? '');
    thisWeek = addDays(weekStartOf(today, timeZone), 7);
    nextWeek = addDays(thisWeek, 7);
    await addSpecialDay(owner, {
      venueId,
      date: addDays(thisWeek, TUESDAY),
      note: 'Quiz night',
      periods: [{ opensAt: '12:00', closesAt: '23:00' }],
    });
    const shift = await addShift(owner, venue, {
      staffMemberId: sam.id,
      date: addDays(thisWeek, TUESDAY),
      startTime: '09:00',
      endTime: '17:00',
    });
    shiftId = shift.id;
    await publishWeek(owner, { venueId, weekStart: thisWeek });
    samStaffLink = await staffLinkOf(owner, { venueId, staffMemberId: sam.id });
    manager = await signUpManager({ baseURL, venueId });
    await giveManagerAccess(manager, kitchen.id, 'view');
    page = await openJourneyPage(browser);
    await submitLogin(page);
    await page.waitForURL(/\/rota\//);
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo });
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
    await manager.api.dispose();
  });

  test('lands on the Rota of the Department they can view', async () => {
    await expect(weekHeading()).toBeVisible({ timeout: 15_000 });
    await expect(pageHeading()).toHaveText(venueName);
  });

  test.describe('when they open the Week the Owner has Published', () => {
    test.beforeAll(async () => {
      await page.goto(`/venues/${venueId}/rota/${thisWeek}`);
      await expect(page.getByText('Sam Jones')).toBeVisible();
    });

    test("reads Sam's Shift, which Sam has not seen", async () => {
      await expect(page.getByText('09:00')).toBeVisible();
      await expect(page.getByText('Not seen', { exact: true })).toBeVisible();
    });

    test.describe('when Sam has since seen it', () => {
      test.beforeAll(async () => {
        await expect(page.getByText('Not seen', { exact: true })).toBeVisible();
        await markSeenAsStaffMember(owner, { staffLink: samStaffLink, shiftId });
        await page.reload();
        await expect(page.getByText('Sam Jones')).toBeVisible();
      });

      test('is told Sam has seen it', async () => {
        await expect(page.getByText('Seen', { exact: true })).toBeVisible();
      });

      test('has nothing to change the Rota with', async () => {
        for (const name of ['Publish', 'Send Updates', 'Copy Last Week', 'Draft with AI']) {
          await expect(page.getByRole('button', { name: new RegExp(name) })).toHaveCount(0);
        }
        await expect(page.getByRole('button', { name: /weekends and Bank Holidays/ })).toHaveCount(0);
      });

      test('has no Staff or Settings tab', async () => {
        await expect(page.getByRole('tab', { name: 'Staff' })).toHaveCount(0);
        await expect(page.getByRole('tab', { name: 'Settings' })).toHaveCount(0);
      });

      test("is not shown Sam's email address or phone number", async () => {
        await expect(page.getByText('sam@example.com')).toHaveCount(0);
        await expect(page.getByText('07700 900123')).toHaveCount(0);
      });
    });

    test.describe('when they open Tuesday from its heading with the keyboard', () => {
      test.beforeAll(async () => {
        await page.getByRole('button', { name: formatLocalDate(addDays(thisWeek, TUESDAY)) }).press('Enter');
        await expect(daySheet(TUESDAY)).toBeVisible();
      });

      test.afterAll(async () => {
        await page.keyboard.press('Escape');
        await expect(page.getByRole('dialog')).toBeHidden();
      });

      test('is told of the Special Day', async () => {
        await expect(daySheet(TUESDAY).getByText('Quiz night, open 12:00–23:00')).toBeVisible();
      });

      test("reads who is working, with Sam's Role and times", async ({ browserName }, testInfo) => {
        await expect(daySheet(TUESDAY).getByText('1 working')).toBeVisible();
        const working = daySheet(TUESDAY).getByRole('list', { name: 'Working' });
        await expect(working.getByRole('listitem')).toHaveText(['Sam JonesCook, 09:00–17:00']);
        await screenshotCloseUp(daySheet(TUESDAY), { name: 'viewer-day-sheet', browserName, testInfo });
      });

      test('has nothing to add or change', async () => {
        await expect(daySheet(TUESDAY).getByRole('heading', { name: 'Not working' })).toHaveCount(0);
        await expect(daySheet(TUESDAY).getByRole('button', { name: /Add|Edit|Special Day/ })).toHaveCount(0);
      });

      test.describe('when they move on to Wednesday', () => {
        test.beforeAll(async () => {
          await daySheet(TUESDAY)
            .getByRole('button', { name: /^Next day/ })
            .press('Enter');
        });

        test('is told nobody has a Shift that day', async () => {
          await expect(daySheet(WEDNESDAY).getByText('Nobody has a Shift this day.')).toBeVisible();
        });

        test.describe('when they press Escape', () => {
          test.beforeAll(async () => {
            await expect(daySheet(WEDNESDAY).getByText('Nobody has a Shift this day.')).toBeVisible();
            await daySheet(WEDNESDAY).press('Escape');
          });

          test("is back on Wednesday's heading", async () => {
            const heading = page.getByRole('button', { name: formatLocalDate(addDays(thisWeek, WEDNESDAY)) });
            await expect(heading).toBeFocused();
          });
        });
      });
    });

    test.describe('when they move to the next Week, still a Draft', () => {
      test.beforeAll(async () => {
        await goToWeek(page, { link: 'Next Week', weekStart: nextWeek });
      });

      test('is told it is not published yet, and shown none of it', async () => {
        await expect(page.getByText('Not published yet', { exact: true }).first()).toBeVisible();
        await expect(page.getByText('Sam Jones')).toHaveCount(0);
        const draftDay = formatLocalDate(addDays(nextWeek, WEDNESDAY));
        await expect(page.getByRole('button', { name: draftDay })).toHaveCount(0);
      });

      test.describe('when the Owner Publishes it while they watch', () => {
        test.beforeAll(async () => {
          await expect(page.getByText('Not published yet', { exact: true }).first()).toBeVisible();
          await addShift(owner, venue, {
            staffMemberId: samId,
            date: addDays(nextWeek, WEDNESDAY),
            startTime: '10:00',
            endTime: '18:00',
          });
          await publishWeek(owner, { venueId, weekStart: nextWeek });
          await fastForwardOnceApiIsIdle(page, 31_000);
        });

        test('shows it within 30 seconds, without reloading', async () => {
          await expect(page.getByText('Sam Jones')).toBeVisible();
          await expect(page.getByText('Not published yet', { exact: true })).toHaveCount(0);
        });
      });
    });
  });

  test.describe('when they go to the address of a Department they have no access to', () => {
    test.beforeAll(async () => {
      await page.goto(`/venues/${venueId}/rota/${nextWeek}?department=${barId}`);
    });

    test("is told the page can't be found", async () => {
      await expect(page.getByText(/couldn't find|not found/i).first()).toBeVisible();
    });
  });

  test.describe('when they go to the address of the Staff tab', () => {
    test.beforeAll(async () => {
      await page.goto(`/venues/${venueId}/staff`);
    });

    test('is sent to the Rota', async () => {
      await expect(weekHeading()).toBeVisible();
    });
  });

  test.describe('when they go to the address of Settings', () => {
    let managersRequests: string[];

    test.beforeAll(async () => {
      managersRequests = [];
      page.on('request', (request) => {
        if (request.url().endsWith(`/api/venues/${venueId}/managers`)) {
          managersRequests.push(request.url());
        }
      });
      await page.goto(`/venues/${venueId}`);
    });

    test('is sent to the Rota, and no list of Managers is asked for or shown', async () => {
      await expect(weekHeading()).toBeVisible();
      await expect(page.getByRole('heading', { name: 'Managers' })).toHaveCount(0);
      expect(managersRequests).toEqual([]);
    });
  });

  test.describe('when they read the Published Week on a 360 px phone', () => {
    test.beforeAll(async () => {
      await resizeWindow(page, { width: 360, height: 740 });
      await page.goto(`/venues/${venueId}/rota/${thisWeek}`);
      await expect(rotaGrid().getByText('Sam Jones')).toBeVisible();
    });

    test('shows the Week as the grid, fitting the screen', async () => {
      await expect(rotaGrid().getByText('Sam Jones')).toBeVisible();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow).toBeLessThanOrEqual(0);
      await waitForAnimations(page.getByRole('main'));
      await screenshotCloseUp(page.getByRole('main'), {
        name: 'viewer-phone',
        browserName: 'chromium',
        testInfo: test.info(),
      });
    });

    test("has Sam's Shift big enough to tap", async () => {
      await expect(samsSeenShift()).toBeVisible();
      expect((await samsSeenShift().boundingBox())?.height).toBeGreaterThanOrEqual(44);
    });

    test('has nothing to add or edit', async () => {
      await expect(rotaGrid().getByRole('button', { name: /Add|Edit|Remove/ })).toHaveCount(0);
      await expect(rotaGrid().getByRole('button', { name: /^Sam Jones/ })).toHaveCount(0);
    });

    test('is shown no hours, warnings, weekend choices or Key', async () => {
      await expect(rotaGrid().getByText('Opens their weekends and Bank Holidays')).toHaveCount(0);
      await expect(rotaGrid().getByText(/hours|warning|max/i)).toHaveCount(0);
      await expect(page.getByRole('button', { name: 'Key', exact: true })).toHaveCount(0);
      await expect(page.getByRole('list', { name: 'Key' })).toHaveCount(0);
    });

    test.describe("when they tap Sam's Shift", () => {
      test.beforeAll(async () => {
        await page.getByRole('button', { name: /^View Sam Jones's Shift/ }).click();
        await expect(shiftDialog()).toBeVisible();
      });

      test.afterAll(async () => {
        await page.keyboard.press('Escape');
        await expect(shiftDialog()).toBeHidden();
      });

      test("reads Sam's Role, and that Sam has seen it", async () => {
        await expect(shiftDialog().getByText('Cook')).toBeVisible();
        await expect(shiftDialog().getByText('Seen', { exact: true })).toBeVisible();
      });

      test('has no way to change it', async () => {
        await expect(shiftDialog().getByRole('button', { name: /Save|Delete|Add another/ })).toHaveCount(0);
        await expect(shiftDialog().getByRole('textbox')).toHaveCount(0);
      });

      test.describe('when they press Back', () => {
        test.beforeAll(async () => {
          await shiftDialog().getByRole('button', { name: 'Back' }).click();
        });

        test('is on the grid again', async () => {
          await expect(shiftDialog()).toBeHidden();
        });
      });
    });

    test.describe("when they tap Tuesday's heading", () => {
      test.beforeAll(async () => {
        await rotaGrid().getByRole('columnheader').nth(TUESDAY).getByRole('button').click();
        await expect(daySheet(TUESDAY)).toBeVisible();
      });

      test.afterAll(async () => {
        await page.keyboard.press('Escape');
        await expect(daySheet(TUESDAY)).toBeHidden();
      });

      test('sees who is working', async ({ browserName }, testInfo) => {
        const working = daySheet(TUESDAY).getByRole('list', { name: 'Working' });
        await expect(working.getByRole('listitem')).toHaveText(['Sam JonesCook, 09:00–17:00']);
        await screenshotCloseUp(daySheet(TUESDAY), { name: 'viewer-day-sheet-phone', browserName, testInfo });
      });

      test('has nothing to add or change', async () => {
        await expect(daySheet(TUESDAY).getByRole('button', { name: /Add|Edit|Special Day/ })).toHaveCount(0);
      });

      test.describe('when they press the back arrow', () => {
        test.beforeAll(async () => {
          await daySheet(TUESDAY).getByRole('button', { name: 'Back' }).click();
        });

        test('is on the grid again', async () => {
          await expect(daySheet(TUESDAY)).toBeHidden();
        });
      });
    });

    test.describe('when they move to the next Week', () => {
      test.beforeAll(async () => {
        await goToWeek(page, { link: 'Next Week', weekStart: nextWeek });
      });

      test("sees Sam's Shift of that Week, not this one's", async () => {
        await expect(page.getByRole('button', { name: /^View Sam Jones's Shift on .*10:00/ })).toBeVisible();
        await expect(page.getByRole('button', { name: /^View Sam Jones's Shift on .*09:00/ })).toHaveCount(0);
      });
    });

    test.describe('when the grid is opened on another phone for an accessibility check', () => {
      let context: BrowserContext;
      let phonePage: Page;

      test.beforeAll(async ({ browser }) => {
        context = await browser.newContext({ viewport: { width: 360, height: 740 } });
        phonePage = await openPageIn(context);
        await submitLogin(phonePage);
        await expect(phonePage.getByRole('heading', { level: 1 })).toHaveText(venueName, { timeout: 15_000 });
        await phonePage.goto(`/venues/${venueId}/rota/${thisWeek}`);
        await expect(phonePage.getByRole('table', { name: 'Rota' }).getByText('Sam Jones')).toBeVisible();
      });

      test.afterAll(async () => {
        await context.close();
      });

      test('has no serious accessibility problem', async () => {
        const { violations } = await new AxeBuilder({ page: phonePage })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
          .analyze();
        expect(
          violations
            .filter(({ impact }) => impact === 'serious' || impact === 'critical')
            .map(({ id, nodes }) => `${id}: ${nodes.map(({ html }) => html).join(' | ')}`),
        ).toEqual([]);
      });
    });
  });

  test.describe('when the Owner takes their access away while they are on the Rota', () => {
    test.beforeAll(async () => {
      await page.goto(`/venues/${venueId}/rota/${thisWeek}`);
      await expect(page.getByText('Sam Jones')).toBeVisible();
      await removeManagerAccess(manager);
      await fastForwardOnceApiIsIdle(page, 31_000);
    });

    test('is sent to the waiting page within 30 seconds, and no longer shown the Rota', async () => {
      await expect(pageHeading()).toHaveText(`You manage ${venueName}`);
      await expect(page.getByText('Sam Jones')).toHaveCount(0);
    });

    test.describe('when the Owner gives it back', () => {
      test.beforeAll(async () => {
        await expect(pageHeading()).toHaveText(`You manage ${venueName}`);
        await giveManagerAccess(manager, kitchenId, 'view');
        await fastForwardOnceApiIsIdle(page, 31_000);
      });

      test('is taken to the Rota within 30 seconds', async () => {
        await expect(weekHeading()).toBeVisible();
        await expect(page.getByText('Sam Jones')).toBeVisible();
      });

      test.describe('when it is taken away again and they press the Back button', () => {
        test.beforeAll(async () => {
          await expect(page.getByText('Sam Jones')).toBeVisible();
          await removeManagerAccess(manager);
          await fastForwardOnceApiIsIdle(page, 31_000);
          await expect(pageHeading()).toHaveText(`You manage ${venueName}`);
          await page.goBack();
          await fastForwardOnceApiIsIdle(page, 3000);
        });

        test('stays on the waiting page, not bounced to the Rota and back', async () => {
          await expect(pageHeading()).toHaveText(`You manage ${venueName}`);
          await expect(page.getByText('Sam Jones')).toHaveCount(0);
        });
      });
    });
  });

  test.describe('when the Owner removes them from the Venue altogether', () => {
    test.beforeAll(async () => {
      await removeManagerAccess(manager);
      await giveManagerAccess(manager, kitchenId, 'view');
      await page.goto(`/venues/${venueId}/rota/${thisWeek}`);
      await expect(page.getByText('Sam Jones')).toBeVisible();
      await removeManagerFromVenue(manager, venueId);
      await fastForwardOnceApiIsIdle(page, 31_000);
    });

    test('ends on the onboarding page', async () => {
      await expect(page).toHaveURL(/\/onboarding$/);
    });
  });
});
