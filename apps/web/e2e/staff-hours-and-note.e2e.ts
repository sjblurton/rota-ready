import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import {
  expectFullyShown,
  openJourneyPage,
  openPageIn,
  openSection,
  screenshotCloseUp,
  screenshotStep,
  phoneOptions,
} from './journey-page';
import { addRole, addStaffMember, createVenue, logIn, signUpOwner, staffLinkOf, type Owner } from './seed';
import { openSettings } from './open-settings';

const venueName = 'The Plough';
const note = 'Prefers not to close two nights running. Training Jo on the bar.';
const longestNote = 'Bar shifts '.repeat(50).slice(0, 500);
const unbrokenNote = 'x'.repeat(500);
const twelveLineNote = Array.from({ length: 12 }, (_, line) => `Line ${line + 1}`).join('\n');

test.describe.serial("A Staff Member's hours and note", () => {
  let page: Page;
  let owner: Owner;
  let samsStaffLink: string;
  let privateWindow: BrowserContext | undefined;

  function samsHours() {
    return page.getByRole('button', { name: "edit Sam Jones's hours" });
  }

  function samsSections() {
    return page.getByRole('region', { name: 'Sam Jones' });
  }

  function staffTableFit() {
    return page.getByRole('table', { name: 'Staff' }).evaluate((table) => {
      const scrollWrapper = table.closest('[data-slot="table-container"]');
      const card = table.closest('[data-slot="card"]');
      return {
        tableScrollsSideways: !scrollWrapper || scrollWrapper.scrollWidth > scrollWrapper.clientWidth,
        tablePastCardEdge: !card || table.getBoundingClientRect().right > card.getBoundingClientRect().right,
        pageScrollsSideways: document.documentElement.scrollWidth > document.documentElement.clientWidth,
      };
    });
  }

  const fitsTheCard = { tableScrollsSideways: false, tablePastCardEdge: false, pageScrollsSideways: false };

  function noteSectionCutsOffItsBottom() {
    return page.getByRole('button', { name: 'Save note' }).evaluate((saveButton) => {
      const section = saveButton.closest('[data-slot="accordion-content"]');
      return !section || section.scrollHeight > section.clientHeight;
    });
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone: 'Europe/London' });
    const chef = await addRole(owner, { venueId: venue.id, name: 'Chef' });
    const sam = await addStaffMember(owner, venue.id, { name: 'Sam Jones', roleId: chef.id, email: 'sam@example.com' });
    samsStaffLink = await staffLinkOf(owner, { venueId: venue.id, staffMemberId: sam.id });
    page = await openJourneyPage(browser);
    await logIn(page, owner, venueName);
    await openSettings(page);
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo });
  });

  test.afterAll(async () => {
    await privateWindow?.close();
    await page.close();
    await owner.api.dispose();
  });

  test('shows Hours as not set in the staff table', async () => {
    await page.getByRole('tab', { name: 'Staff' }).click();
    await expect(page.getByRole('columnheader', { name: 'Hours' })).toBeVisible();
    await expect(samsHours()).toHaveAccessibleName("Not set, edit Sam Jones's hours");
  });

  test('describes the hours without the AI on Free, and refuses a Target above the Maximum', async () => {
    await samsHours().click();
    await expect(page.getByLabel('Target Hours (optional)')).toHaveAccessibleDescription(
      "Your own guide to how many hours to give them. Rota Ready doesn't check it.",
    );
    await expect(page.getByLabel('Maximum Hours (optional)')).toHaveAccessibleDescription(
      /Max hours warning once they go over this in a Week/,
    );
    await expect(samsSections().getByText(/\bAI\b/)).toHaveCount(0);
    await page.getByLabel('Target Hours (optional)').fill('45');
    await page.getByLabel('Maximum Hours (optional)').fill('40');
    await page.getByRole('button', { name: 'Save hours' }).click();
    await expect(page.getByLabel('Target Hours (optional)')).toHaveAccessibleDescription(
      /Target Hours can't be more than Maximum Hours\./,
    );
  });

  test('saves a Target and a Maximum, shown in the Hours section', async () => {
    await page.getByLabel('Target Hours (optional)').fill('30');
    await page.getByRole('button', { name: 'Save hours' }).click();
    await expect(samsSections().getByRole('button', { name: /^Hours/ })).toHaveText('Hours30 target · 40 max');
  });

  test('clears the Target and keeps the Maximum', async () => {
    await openSection(samsSections().getByRole('button', { name: /^Hours/ }), samsSections());
    await page.getByLabel('Target Hours (optional)').clear();
    await page.getByRole('button', { name: 'Save hours' }).click();
    await expect(samsSections().getByRole('button', { name: /^Hours/ })).toHaveText('Hours40 max');
  });

  test('shows the note copy and under-18s, and counts the characters', async () => {
    await openSection(samsSections().getByRole('button', { name: /^Note/ }), samsSections());
    const noteBox = page.getByLabel('Note (optional)');
    await expect(noteBox).toHaveAccessibleDescription(/Staff never see this\. Keep health and personal details out\./);
    await expect(samsSections().getByText("Rota Ready doesn't check the extra limits for under-18s")).toBeVisible();
    await noteBox.fill(note);
    await expect(samsSections().getByText(`${note.length} / 500`)).toBeVisible();
  });

  test('grows the Note section with a twelve-line note so Save note and Cancel stay in view', async ({
    browserName,
  }, testInfo) => {
    await page.getByLabel('Note (optional)').fill(twelveLineNote);
    await expectFullyShown(page.getByRole('button', { name: 'Save note' }));
    await expect.poll(noteSectionCutsOffItsBottom).toBe(false);
    await screenshotCloseUp(samsSections(), { name: 'long-note-editing', browserName, testInfo });
  });

  test("counts 501 characters as over the limit and doesn't save them", async ({ browserName }, testInfo) => {
    const noteBox = page.getByLabel('Note (optional)');
    await noteBox.fill(` ${longestNote}s `);
    await page.getByRole('button', { name: 'Save note' }).click();
    await expect(noteBox).toHaveAccessibleDescription(/501 \/ 500 Use 500 characters or fewer\./);
    await expect(samsSections().getByRole('button', { name: /^Note/ })).toHaveText('NoteNo note');
    await screenshotCloseUp(samsSections(), { name: 'note-over-limit', browserName, testInfo });
  });

  test('counts 500 characters followed by spaces as 500 / 500 and saves them', async () => {
    await page.getByLabel('Note (optional)').fill(`${longestNote}   `);
    await expect(samsSections().getByText('500 / 500')).toBeVisible();
    await page.getByRole('button', { name: 'Save note' }).click();
    await expect(samsSections().getByRole('button', { name: /^Note/ })).toHaveText(`Note${longestNote}`);
  });

  test('wraps a 500-character note with no spaces inside the Staff card while editing it', async ({
    browserName,
  }, testInfo) => {
    await openSection(samsSections().getByRole('button', { name: /^Note/ }), samsSections());
    await page.getByLabel('Note (optional)').fill(unbrokenNote);
    await expect.poll(staffTableFit).toEqual(fitsTheCard);
    await screenshotCloseUp(samsSections(), { name: 'unbroken-note-editing', browserName, testInfo });
  });

  test('wraps the saved 500-character note with no spaces in the Note summary inside the Staff card', async ({
    browserName,
  }, testInfo) => {
    await page.getByRole('button', { name: 'Save note' }).click();
    await expect(samsSections().getByRole('button', { name: /^Note/ })).toHaveText(`Note${unbrokenNote}`);
    await expect.poll(staffTableFit).toEqual(fitsTheCard);
    await screenshotCloseUp(samsSections(), { name: 'unbroken-note-saved', browserName, testInfo });
  });

  test('saves the note', async () => {
    await openSection(samsSections().getByRole('button', { name: /^Note/ }), samsSections());
    await page.getByLabel('Note (optional)').fill(note);
    await page.getByRole('button', { name: 'Save note' }).click();
    await expect(samsSections().getByRole('button', { name: /^Note/ })).toHaveText(`Note${note}`);
  });

  test('shows the Maximum in the staff table after closing Sam', async () => {
    await page.getByRole('button', { name: 'Close Sam Jones' }).click();
    await expect(samsHours()).toHaveAccessibleName("40 max, edit Sam Jones's hours");
  });

  test("never shows the note on Sam's Staff Link", async ({ browser }) => {
    privateWindow = await browser.newContext(phoneOptions(browser));
    const staffLinkPage = await openPageIn(privateWindow);
    await staffLinkPage.goto(samsStaffLink);
    await expect(staffLinkPage.getByRole('heading', { name: 'Hi Sam' })).toBeVisible();
    await expect(staffLinkPage.getByText('close two nights')).toHaveCount(0);
  });
});
