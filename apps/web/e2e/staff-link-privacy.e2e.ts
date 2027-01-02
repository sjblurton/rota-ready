import { expect, test, type Page } from '@playwright/test';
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

  test('Back to my Shifts opens their Shifts', async () => {
    await page.getByRole('button', { name: 'Back to my Shifts' }).click();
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

  test('Back to my Shifts returns to the app', async () => {
    await page.getByRole('button', { name: 'Back to my Shifts' }).click();
    await expect(page).toHaveURL(new RegExp(`/my-shifts/${samId}$`));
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

  test('Privacy offers no way back to any Shifts', async () => {
    await page.getByRole('contentinfo').getByRole('link', { name: 'Privacy' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Privacy' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Back to my Shifts' })).toHaveCount(0);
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
