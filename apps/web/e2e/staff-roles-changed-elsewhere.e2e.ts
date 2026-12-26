import { expect, test, type Page } from '@playwright/test';
import { openJourneyPage, screenshotStep } from './journey-page';
import { addRole, addStaffMember, createVenue, logIn, setStaffMemberRoles, signUpOwner, type Owner } from './seed';
import { openSettings } from './open-settings';

const venueName = 'The Bell';
const timeZone = 'Europe/London';

test.describe.serial("Saving a Staff Member's Roles after they changed on another device", () => {
  let page: Page;
  let owner: Owner;
  let venueId: string;
  let kitId: string;
  let chefId: string;

  function kitsRoles() {
    return page.getByRole('button', { name: "edit Kit Lane's Roles" });
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    venueId = (await createVenue(owner, { name: venueName, timeZone })).id;
    chefId = (await addRole(owner, { venueId, name: 'Chef' })).id;
    await addRole(owner, { venueId, name: 'Porter' });
    kitId = (await addStaffMember(owner, venueId, { name: 'Kit Lane', roleId: chefId, email: 'kit@example.com' })).id;
    page = await openJourneyPage(browser);
    await logIn(page, owner, venueName);
    await openSettings(page);
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo });
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test('does not list a Role added elsewhere while this device sat on Settings', async () => {
    await page.clock.fastForward('10:00');
    const bartender = await addRole(owner, { venueId, name: 'Bartender' });
    await setStaffMemberRoles(owner, {
      venueId,
      staffMemberId: kitId,
      roles: { roleIds: [chefId, bartender.id], usualRoleId: chefId },
    });
    await page.getByRole('tab', { name: 'Staff' }).click();
    await expect(kitsRoles()).toHaveAccessibleName("Chef, Bartender, edit Kit Lane's Roles");
    await kitsRoles().click();
    await expect(page.getByRole('checkbox', { name: 'Porter' })).toBeVisible();
    await expect(page.getByRole('checkbox', { name: 'Bartender' })).toHaveCount(0);
  });

  test('keeps that Role when the Owner saves another change', async () => {
    await page.getByRole('checkbox', { name: 'Porter' }).check();
    await page.getByRole('button', { name: 'Save Roles' }).click();
    await expect(page.getByRole('button', { name: 'Save Roles' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Close Kit Lane' }).click();
    await expect(kitsRoles()).toHaveAccessibleName("Chef, Bartender, Porter, edit Kit Lane's Roles");
  });
});
