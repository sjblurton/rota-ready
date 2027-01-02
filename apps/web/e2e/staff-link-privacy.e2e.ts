import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test';
import { openJourneyPage, phoneOptions, screenshotCloseUp, screenshotStep } from './journey-page';
import {
  addDepartment,
  addRole,
  addRoleToDepartment,
  addStaffMember,
  createVenue,
  setStaffMemberRoles,
  signUpOwner,
  staffLinkOf,
  type Owner,
} from './seed';

const timeZone = 'Europe/London';

let owner: Owner;
let venueId: string;
let samId: string;
let samsLink: string;
let page: Page;

const staffPageRequest = /\/api\/staff-links\/[^/]+$/;

test.beforeAll(async ({ baseURL }) => {
  owner = await signUpOwner(baseURL);
  venueId = (await createVenue(owner, { name: 'The Red Lion', timeZone })).id;
  const chef = await addRole(owner, { venueId, name: 'Chef' });
  samId = (await addStaffMember(owner, venueId, { name: 'Sam Reed', roleId: chef.id })).id;
  samsLink = await staffLinkOf(owner, { venueId, staffMemberId: samId });
});

test.afterEach(async ({ browserName }, testInfo) => {
  await screenshotStep(page, { browserName, testInfo });
});

test.afterAll(async () => {
  await owner.api.dispose();
});

test.describe.serial('when a Staff Member opens Privacy from their Staff Link', () => {
  test.beforeAll(async ({ browser }) => {
    page = await openJourneyPage(browser, phoneOptions(browser));
    await page.goto(samsLink);
  });

  test.afterAll(async () => {
    await page.close();
  });

  test('Privacy opens at an address without the link', async () => {
    await page.getByRole('contentinfo').getByRole('link', { name: 'Privacy' }).click();
    await expect(page).toHaveURL(/\/privacy$/);
  });

  test('says which records are deleted after 90 days', async ({ browserName }, testInfo) => {
    await screenshotCloseUp(page.getByRole('main').locator('div').first(), {
      name: 'privacy-top',
      browserName,
      testInfo,
    });
    await expect(page.getByRole('region', { name: 'How long we keep it' })).toContainText(
      'Usage and error records older than 90 days are deleted as new ones are saved.',
    );
  });

  test('links the email address under Who runs Rota Ready', async () => {
    await expect(
      page.getByRole('region', { name: 'Who runs Rota Ready' }).getByRole('link', { name: 'privacy@rotaready.dev' }),
    ).toHaveAttribute('href', 'mailto:privacy@rotaready.dev');
  });

  test('links the email address under Your rights', async ({ browserName }, testInfo) => {
    await screenshotCloseUp(page.getByRole('region', { name: 'Your rights' }), {
      name: 'your-rights',
      browserName,
      testInfo,
    });
    await expect(
      page.getByRole('region', { name: 'Your rights' }).getByRole('link', { name: 'privacy@rotaready.dev' }),
    ).toHaveAttribute('href', 'mailto:privacy@rotaready.dev');
  });

  test('the foot has Back in place of the Privacy link', async () => {
    await expect(page.getByRole('contentinfo').getByRole('button', { name: 'Back', exact: true })).toBeVisible();
    await expect(page.getByRole('contentinfo').getByRole('link', { name: 'Privacy' })).toHaveCount(0);
  });

  test('Back at the foot opens their Shifts', async () => {
    await page.getByRole('contentinfo').getByRole('button', { name: 'Back', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Hi Sam' })).toBeVisible();
  });
});

test.describe.serial('when a Staff Member opens Privacy from the installed app', () => {
  test.beforeAll(async ({ browser }) => {
    page = await openJourneyPage(browser, phoneOptions(browser));
    await page.goto(samsLink);
    await expect(page.getByRole('heading', { name: 'Hi Sam' })).toBeVisible();
    await page.goto(`/my-shifts/${samId}`);
    await page.getByRole('contentinfo').getByRole('link', { name: 'Privacy' }).click();
  });

  test.afterAll(async () => {
    await page.close();
  });

  test('Back returns to the app', async () => {
    await page.getByRole('main').getByRole('button', { name: 'Back', exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/my-shifts/${samId}$`));
  });
});

for (const { way } of [{ way: 'their Staff Link' }, { way: 'the installed app' }]) {
  test.describe.serial(`when a new link is made while Privacy is open from ${way}`, () => {
    let staffMemberId: string;

    test.beforeAll(async ({ browser }) => {
      const role = await addRole(owner, { venueId, name: `Runner for ${way}` });
      staffMemberId = (await addStaffMember(owner, venueId, { name: 'Lou Hart', roleId: role.id })).id;
      page = await openJourneyPage(browser, phoneOptions(browser));
      await page.clock.install();
      await page.goto(await staffLinkOf(owner, { venueId, staffMemberId }));
      await expect(page.getByRole('heading', { name: 'Hi Lou' })).toBeVisible();
      if (way === 'the installed app') {
        await page.goto(`/my-shifts/${staffMemberId}`);
      }
      await page.getByRole('contentinfo').getByRole('link', { name: 'Privacy' }).click();
      const path = `/api/venues/${venueId}/staff-members/${staffMemberId}/staff-link/regenerate`;
      expect((await owner.api.post(path)).ok()).toBe(true);
    });

    test.afterAll(async () => {
      await page.close();
    });

    test('Back says the link no longer works', async () => {
      await page.clock.fastForward(2000);
      await page.getByRole('main').getByRole('button', { name: 'Back', exact: true }).click();
      await expect(page.getByRole('heading', { name: "This link isn't valid" })).toBeVisible();
    });
  });
}

test.describe.serial('when a new link is opened in another tab while Privacy is open', () => {
  let staffMemberId: string;
  let phone: BrowserContext;
  let newTab: Page;

  test.beforeAll(async ({ browser }) => {
    const role = await addRole(owner, { venueId, name: 'Host' });
    staffMemberId = (await addStaffMember(owner, venueId, { name: 'Max Bell', roleId: role.id })).id;
    phone = await browser.newContext(phoneOptions(browser));
    page = await phone.newPage();
    await page.clock.install();
    await page.goto(await staffLinkOf(owner, { venueId, staffMemberId }));
    await expect(page.getByRole('heading', { name: 'Hi Max' })).toBeVisible();
    await openPrivacyLater();
    const path = `/api/venues/${venueId}/staff-members/${staffMemberId}/staff-link/regenerate`;
    expect((await owner.api.post(path)).ok()).toBe(true);
    newTab = await phone.newPage();
    await newTab.goto(await staffLinkOf(owner, { venueId, staffMemberId }));
    await expect(newTab.getByRole('heading', { name: 'Hi Max' })).toBeVisible();
    await page.getByRole('main').getByRole('button', { name: 'Back', exact: true }).click();
    await expect(page.getByRole('heading', { name: "This link isn't valid" })).toBeVisible();
  });

  test.afterAll(async () => {
    await phone.close();
  });

  test('the installed app still shows their Shifts after Back in the old tab', async () => {
    await newTab.goto(`/my-shifts/${staffMemberId}`);
    await expect(newTab.getByRole('heading', { name: 'Hi Max' })).toBeVisible();
  });
});

test.describe.serial('when asking for the page fails once on each Back from Privacy', () => {
  test.beforeAll(async ({ browser }) => {
    await openSamsPage(browser);
    await openPrivacyLater();
    await failTheNextAsk();
    const failed = page.waitForResponse((response) => response.status() === 429);
    await page.getByRole('main').getByRole('button', { name: 'Back', exact: true }).click();
    await failed;
    await openPrivacyLater();
    await failTheNextAsk();
  });

  test.afterAll(async () => {
    await page.close();
  });

  test('the second Back still shows the page', async () => {
    await page.getByRole('main').getByRole('button', { name: 'Back', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Hi Sam' })).toBeVisible();
  });
});

test.describe.serial('when Back from Privacy is pressed twice with no connection', () => {
  test.beforeAll(async ({ browser }) => {
    await openSamsPage(browser);
    await openPrivacyLater();
    await page.route(staffPageRequest, (route) => route.abort());
    const failed = page.waitForEvent('requestfailed');
    await page.getByRole('main').getByRole('button', { name: 'Back', exact: true }).click();
    await failed;
    await openPrivacyLater();
  });

  test.afterAll(async () => {
    await page.close();
  });

  test('the second Back still shows the page', async () => {
    await page.getByRole('main').getByRole('button', { name: 'Back', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Hi Sam' })).toBeVisible();
  });
});

test.describe.serial('when a Staff Link is opened for the first time', () => {
  const asks: string[] = [];

  test.beforeAll(async ({ browser }) => {
    page = await openJourneyPage(browser, phoneOptions(browser));
    page.on('request', (request) => {
      if (staffPageRequest.test(request.url())) {
        asks.push(request.url());
      }
    });
    await page.goto(samsLink);
  });

  test.afterAll(async () => {
    await page.close();
  });

  test('the page is asked for once', async () => {
    await expect(page.getByRole('heading', { name: 'Hi Sam' })).toBeVisible();
    await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 100)));
    expect(asks).toHaveLength(1);
  });
});

test.describe.serial('when a visitor opens Privacy from the sign-up page', () => {
  test.beforeAll(async ({ browser }) => {
    page = await openJourneyPage(browser, phoneOptions(browser));
    await page.goto('/signup');
  });

  test.afterAll(async () => {
    await page.close();
  });

  test('Privacy offers no Back', async () => {
    await page.getByRole('contentinfo').getByRole('link', { name: 'Privacy' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Privacy' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Back', exact: true })).toHaveCount(0);
  });
});

test.describe.serial('when a Staff Member works in two Departments', () => {
  let link: string;

  test.beforeAll(async ({ browser }) => {
    await addDepartment(owner, venueId, { name: 'Bar', currentDepartmentName: 'Kitchen' });
    const porter = await addRole(owner, { venueId, name: 'Porter' });
    const bartender = await addRoleToDepartment(owner, { venueId, name: 'Bar staff', departmentName: 'Bar' });
    const { id } = await addStaffMember(owner, venueId, { name: 'Ana Silva', roleId: porter.id });
    await setStaffMemberRoles(owner, {
      venueId,
      staffMemberId: id,
      roles: { roleIds: [porter.id, bartender.id], usualRoleId: porter.id },
    });
    link = await staffLinkOf(owner, { venueId, staffMemberId: id });
    page = await openJourneyPage(browser, phoneOptions(browser));
  });

  test.afterAll(async () => {
    await page.close();
  });

  test("the Staff Link page says it shows each Department's Rota", async () => {
    await page.goto(link);
    await expect(page.getByText("anyone with it can see your Shifts and your Departments' Rotas.")).toBeVisible();
  });
});

async function openSamsPage(browser: Browser) {
  page = await openJourneyPage(browser, phoneOptions(browser));
  await page.clock.install();
  await page.goto(samsLink);
  await expect(page.getByRole('heading', { name: 'Hi Sam' })).toBeVisible();
}

async function openPrivacyLater() {
  await page.clock.fastForward(2000);
  await page.getByRole('contentinfo').getByRole('link', { name: 'Privacy' }).click();
  await expect(page.getByRole('main').getByRole('button', { name: 'Back', exact: true })).toBeVisible();
}

async function failTheNextAsk() {
  await page.route(staffPageRequest, (route) => route.fulfill({ status: 429, json: {} }), { times: 1 });
}
