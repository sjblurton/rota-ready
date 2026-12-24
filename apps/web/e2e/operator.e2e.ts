import { randomInt, randomUUID } from 'node:crypto';
import { expect, test, type Page, type Request } from '@playwright/test';
import { addDays } from '@rota-ready/shared';
import {
  fastForwardOnceApiIsIdle,
  openJourneyPage,
  phoneOptions,
  screenshotCloseUp,
  screenshotStep,
} from './journey-page';
import {
  addRole,
  addShift,
  addStaffMember,
  createVenue,
  OWNER_PASSWORD,
  signInOwner,
  signUpOwner,
  staffLinkOf,
  thisWeekShownTo,
  type Owner,
} from './seed';

function operatorEmail() {
  const email = process.env.E2E_OPERATOR_EMAIL;
  if (!email) {
    throw new Error('E2E_OPERATOR_EMAIL is not set by playwright.config.ts');
  }
  return email;
}

async function theOperator(baseURL: string | undefined) {
  const email = operatorEmail();
  return signInOwner(baseURL, { email, password: OWNER_PASSWORD }).catch(() => signUpOwner(baseURL, { email }));
}

async function logInAs(page: Page, owner: Owner) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(owner.email);
  await page.getByLabel('Password').fill(owner.password);
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page.getByRole('button', { name: /^(Log out|Menu)$/ })).toBeVisible({ timeout: 15_000 });
}

type RecordedResponse = { url(): string; status(): number };

function recordedAt(endsWith: string) {
  return (response: RecordedResponse) => response.url().endsWith(endsWith) && response.status() === 204;
}

function browserErrorBodies(request: Request) {
  return request.url().endsWith('/api/browser-errors') ? [request.postData() ?? ''] : [];
}

function uniqueLetters() {
  return Array.from({ length: 12 }, () => String.fromCodePoint(97 + randomInt(26))).join('');
}

test.describe.serial('The Operator page', () => {
  let page: Page;
  let venueId: string;
  let venueOwner: Owner;
  let samId: string;
  let staffLinkUrl: string;
  const errorMessage = `Test error ${uniqueLetters()}`;
  const staffLinkErrorMessage = `Staff Link test error ${uniqueLetters()}`;
  const venueName = `The Rose & Crown ${randomUUID().slice(0, 8)}`;

  function section(name: string) {
    return page.getByRole('heading', { level: 2, name }).locator('xpath=ancestor::div[@data-slot="card"][1]');
  }

  test.beforeAll(async ({ browser }) => {
    page = await openJourneyPage(browser);
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo });
  });

  test.afterAll(async () => {
    await page.close();
  });

  test('shows an Owner the not-found screen at /operator', async ({ baseURL }) => {
    const owner = await signUpOwner(baseURL);
    venueOwner = owner;
    venueId = (await createVenue(owner, { name: venueName, timeZone: 'Europe/London' })).id;
    const role = await addRole(owner, { venueId, name: 'Kitchen' });
    const sam = await addStaffMember(owner, venueId, { name: 'Sam Jones', roleId: role.id, email: 'sam@example.com' });
    samId = sam.id;
    staffLinkUrl = await staffLinkOf(owner, { venueId, staffMemberId: sam.id });
    const recordedErrors: string[] = [];
    const noteRecording = (request: Request) => {
      recordedErrors.push(...browserErrorBodies(request));
    };
    page.on('request', noteRecording);
    const operatorAsked = page.waitForResponse((response) => response.url().endsWith('/api/operator'));
    await logInAs(page, owner);
    expect((await operatorAsked).status()).toBe(404);
    await expect(page.getByRole('link', { name: 'Help' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Operator' })).toHaveCount(0);
    await fastForwardOnceApiIsIdle(page, 1000);
    expect(recordedErrors).toEqual([]);
    page.off('request', noteRecording);
    await page.goto('/operator');
    await expect(page.getByText("We couldn't find what you were looking for.")).toBeVisible();
    await expect(page.getByRole('heading', { level: 1, name: 'Operator' })).toHaveCount(0);
  });

  test('records an error thrown on a Venue page', async () => {
    await page.goto(`/venues/${venueId}`);
    await expect(page.getByRole('button', { name: 'Log out' })).toBeVisible();
    const recorded = page.waitForResponse(recordedAt('/api/browser-errors'));
    await page.evaluate((message) => {
      void Promise.reject(new Error(message));
    }, errorMessage);
    await recorded;
  });

  test('records a network failure and a server error from the API', async () => {
    const departmentsPath = '**/api/venues/*/departments';
    const isRecorded = recordedAt('/api/browser-errors');

    await page.route(departmentsPath, (route) => route.abort());
    const networkFailureRecorded = page.waitForResponse(isRecorded);
    await page.goto(`/venues/${venueId}`);
    expect((await networkFailureRecorded).ok()).toBe(true);
    await page.unroute(departmentsPath);

    await page.route(departmentsPath, (route) =>
      route.fulfill({ status: 500, contentType: 'application/json', body: '{"code":"internal_error"}' }),
    );
    const serverErrorRecorded = page.waitForResponse(isRecorded);
    await page.goto(`/venues/${venueId}`);
    await serverErrorRecorded;
    await page.unroute(departmentsPath);
  });

  test('records a page view and a published Rota', async () => {
    const pageViewRecorded = page.waitForResponse(
      (response) =>
        response.url().endsWith('/api/usage') && response.request().postData()?.includes('"page_view"') === true,
    );
    await page.goto(`/venues/${venueId}`);
    await page.getByRole('tab', { name: 'Rota' }).click();
    await pageViewRecorded;
    const week = addDays(await thisWeekShownTo(page, venueId), 14);
    await addShift(
      venueOwner,
      { id: venueId, timeZone: 'Europe/London' },
      { staffMemberId: samId, date: addDays(week, 1), startTime: '09:00', endTime: '17:00' },
    );
    await page.goto(`/venues/${venueId}/rota/${week}`);
    const publishedRecorded = page.waitForResponse(
      (response) =>
        response.url().endsWith('/api/usage') && response.request().postData()?.includes('rota_published') === true,
    );
    await page.getByRole('button', { name: 'Publish' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Publish' }).click();
    expect((await publishedRecorded).status()).toBe(204);
    await page.getByRole('alertdialog').getByRole('button', { name: 'Done' }).click();
  });

  test('records a page view and an error from a Staff Link page', async () => {
    const pageViewRecorded = page.waitForResponse(recordedAt('/page-views'));
    await page.goto(staffLinkUrl);
    await expect(page.getByRole('heading', { name: 'Hi Sam' })).toBeVisible();
    await pageViewRecorded;
    const errorRecorded = page.waitForResponse(recordedAt('/errors'));
    await page.evaluate((message) => {
      void Promise.reject(new Error(message));
    }, staffLinkErrorMessage);
    await errorRecorded;
  });

  test('shows the Operator the page with its three sections and the 90 days footer', async ({
    baseURL,
    browserName,
  }, testInfo) => {
    const operator = await theOperator(baseURL);
    await page.goto(`/venues/${venueId}`);
    await page.getByRole('button', { name: 'Log out' }).click();
    await expect(page.getByRole('heading', { name: 'Log in' })).toBeVisible();
    await logInAs(page, operator);
    await screenshotCloseUp(page.getByRole('banner'), { name: 'header', browserName, testInfo });
    await page.getByRole('banner').getByRole('link', { name: 'Operator' }).click();
    await expect(page).toHaveURL(/\/operator$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Operator' })).toBeVisible();
    for (const section of ['Errors', 'Usage', 'Venues']) {
      await expect(page.getByRole('heading', { level: 2, name: section })).toBeVisible();
    }
    await expect(page.getByText('Data is kept for 90 days.')).toBeVisible();
    await screenshotCloseUp(page.getByRole('main'), { name: 'page', browserName, testInfo });
  });

  test('lists the recorded error as a group and opens its stack', async ({ browserName }, testInfo) => {
    await page.getByRole('button', { name: `Filter ${venueName}` }).click();
    await expect(page.getByRole('button', { name: `Show all ${venueName}` })).toBeVisible();
    const row = page.getByRole('row', { name: new RegExp(errorMessage) });
    await expect(row).toContainText('/venues/:venueId');
    await expect(row).toContainText('Browser');
    await expect(row.getByRole('cell').nth(2)).toHaveText('1');
    await expect(
      page.getByRole('row', { name: /GET \/api\/venues\/:id\/departments could not reach the API/ }),
    ).toBeVisible();
    await expect(page.getByRole('row', { name: /GET \/api\/venues\/:id\/departments failed with 500/ })).toBeVisible();
    await expect(page.getByRole('cell', { name: /failed with 404/ })).toHaveCount(0);
    await screenshotCloseUp(section('Errors').getByRole('table'), { name: 'errors', browserName, testInfo });
    await row.getByRole('button', { name: 'View' }).click();
    const dialog = page.getByRole('dialog', { name: 'Error details' });
    await expect(dialog.getByRole('heading', { name: 'Stack' })).toBeVisible();
    await expect(dialog.getByText(errorMessage).first()).toBeVisible();
    await expect(dialog.getByRole('heading', { name: 'Latest occurrences' })).toBeVisible();
    await expect(dialog.getByText('Unhandled rejection')).toBeVisible();
    await screenshotCloseUp(dialog, { name: 'details', browserName, testInfo });
  });

  test('mutes an error into the Muted list, and unmutes it', async ({ browserName }, testInfo) => {
    const dialog = page.getByRole('dialog', { name: 'Error details' });
    await dialog.getByRole('button', { name: 'Mute', exact: true }).click();
    await expect(dialog).toBeHidden();
    const muted = page.getByRole('heading', { level: 3, name: 'Muted' }).locator('xpath=..');
    const mutedRow = muted.getByRole('row', { name: new RegExp(errorMessage) });
    await expect(mutedRow).toBeVisible();
    await expect(page.getByRole('row', { name: new RegExp(errorMessage) })).toHaveCount(1);
    await screenshotCloseUp(section('Errors'), { name: 'muted', browserName, testInfo });
    await mutedRow.getByRole('button', { name: 'View' }).click();
    await dialog.getByRole('button', { name: 'Unmute' }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByRole('heading', { level: 3, name: 'Muted' })).toHaveCount(0);
    await expect(page.getByRole('row', { name: new RegExp(errorMessage) })).toBeVisible();
    await page.getByRole('button', { name: `Show all ${venueName}` }).click();
    await expect(page.getByRole('button', { name: `Filter ${venueName}` })).toBeVisible();
  });

  test('fills a phone screen with the error, and closes it on Back without leaving the page', async ({
    baseURL,
    browser,
    browserName,
  }, testInfo) => {
    const phone = await openJourneyPage(browser, phoneOptions(browser));
    await logInAs(phone, await theOperator(baseURL));
    await phone.getByRole('banner').getByRole('button', { name: 'Menu' }).click();
    await phone.getByRole('menuitem', { name: 'Operator' }).click();
    await phone
      .getByRole('row', { name: new RegExp(errorMessage) })
      .getByRole('button', { name: 'View' })
      .click();
    const dialog = phone.getByRole('dialog', { name: 'Error details' });
    await expect(dialog.getByRole('heading', { name: 'Latest occurrences' })).toBeVisible();
    await expect.poll(() => dialog.boundingBox()).toEqual({ x: 0, y: 0, ...phone.viewportSize() });
    expect((await dialog.getByRole('button', { name: 'Close' }).boundingBox())?.height).toBe(44);
    await screenshotCloseUp(dialog, { name: 'details-phone', browserName, testInfo });
    await phone.goBack();
    await expect(dialog).toHaveCount(0);
    await expect(phone).toHaveURL(/\/operator$/);
    await phone.close();
  });

  test('lists the Staff Link error under its Venue without the link in it', async () => {
    await page.keyboard.press('Escape');
    const row = page.getByRole('row', { name: new RegExp(staffLinkErrorMessage) });
    await expect(row).toContainText('Staff Link');
    await expect(row).toContainText('/s/:token');
    await page.getByRole('button', { name: `Filter ${venueName}` }).click();
    await expect(row).toBeVisible();
    await page.getByRole('button', { name: `Show all ${venueName}` }).click();
  });

  test('shows the Usage counts, and the Venues with their Plan and events', async ({ browserName }, testInfo) => {
    await page.keyboard.press('Escape');
    const usage = section('Usage');
    await expect(usage.getByRole('row', { name: /^Rota published/ })).toBeVisible();
    await expect(usage.getByRole('cell', { name: '/venues/:venueId/rota/:weekStart' })).toBeVisible();
    await expect(usage.getByRole('cell', { name: '/s/:token' })).toBeVisible();
    const venues = section('Venues');
    const row = venues.getByRole('row', { name: venueName });
    await expect(row).toContainText('Free');
    await screenshotCloseUp(venues, { name: 'venues', browserName, testInfo });
  });

  test('filters Errors and Usage to the chosen Venue', async ({ browserName }, testInfo) => {
    const usage = section('Usage');
    await page.getByRole('button', { name: `Filter ${venueName}` }).click();
    await expect(page.getByRole('button', { name: `Show all ${venueName}` })).toHaveAttribute('aria-pressed', 'true');
    await expect(usage.getByText('1 Venue', { exact: true })).toBeVisible();
    await expect(usage.getByRole('row', { name: /^Rota published/ })).toContainText('1');
    await expect(page.getByRole('row', { name: new RegExp(errorMessage) })).toBeVisible();
    await screenshotCloseUp(usage, { name: 'usage', browserName, testInfo });
    await page.getByRole('button', { name: `Show all ${venueName}` }).click();
    await expect(page.getByRole('button', { name: `Filter ${venueName}` })).toBeVisible();
  });
});
