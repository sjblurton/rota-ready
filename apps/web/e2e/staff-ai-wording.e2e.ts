import { expect, test, type Page } from '@playwright/test';
import { openJourneyPage, openSection, phoneOptions } from './journey-page';
import { addRole, addStaffMember, createVenue, logIn, putVenueOnPlan, signUpOwner, type Owner } from './seed';

const venueName = 'The Preview Arms';

test.describe.serial('The Staff page and Add your staff help on a Venue whose Plan includes Draft with AI', () => {
  let page: Page;
  let owner: Owner;

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone: 'Europe/London' });
    const chef = await addRole(owner, { venueId: venue.id, name: 'Chef' });
    await addStaffMember(owner, venue.id, { name: 'Sam Jones', roleId: chef.id, email: 'sam@example.com' });
    await putVenueOnPlan(venue.id, 'preview');
    page = await openJourneyPage(browser);
    await logIn(page, owner, venueName);
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test('keeps the AI wording on Hours and Note', async () => {
    await page.getByRole('tab', { name: 'Staff' }).click();
    const sections = page.getByRole('region', { name: 'Sam Jones' });
    await page.getByRole('button', { name: "edit Sam Jones's hours" }).click();
    await expect(page.getByLabel('Target Hours (optional)')).toHaveAccessibleDescription(
      "What the AI aims for. It won't add Shifts just to reach it.",
    );
    await expect(page.getByLabel('Maximum Hours (optional)')).toHaveAccessibleDescription(
      'The AI never goes over this.',
    );
    await openSection(sections.getByRole('button', { name: /^Note/ }), sections);
    await expect(page.getByLabel('Note for the AI (optional)')).toHaveAccessibleDescription(
      /Sent to the AI when it drafts a Rota\. They never see it\./,
    );
  });

  test('keeps the AI step on the Add your staff help page', async () => {
    await page.goto('/help/add-your-staff');
    await expect(page.getByRole('main').locator('ol > li').nth(3)).toHaveText(
      'Open their Note to tell the AI anything it should know.',
    );
  });
});

test.describe.serial('The Add your staff help on a phone, on a Venue whose Plan includes Draft with AI', () => {
  let page: Page;
  let owner: Owner;

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone: 'Europe/London' });
    await putVenueOnPlan(venue.id, 'preview');
    page = await openJourneyPage(browser, phoneOptions(browser));
    await logIn(page, owner, venueName);
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test('shows the phone AI step', async () => {
    await page.goto('/help/add-your-staff');
    await expect(page.getByRole('main').locator('ol > li').nth(3)).toHaveText(
      'Tap Note to tell the AI anything it should know.',
    );
  });
});
