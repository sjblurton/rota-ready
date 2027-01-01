import { addDays } from '@rota-ready/shared';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { screenshotCloseUp, screenshotStep } from '../journey-page';
import { goToWeek, publishWeek, type Owner } from '../seed';
import { addMorningShift, addTeam, logInOn, openWeek, phone, SATURDAY, setUpVenue } from './setup';

let owner: Owner;
let venueId: string;
let context: BrowserContext;
let page: Page;
let publishedWeek: string;
let draftWeek: string;

test.beforeAll(async ({ browser, baseURL }) => {
  ({ owner, venueId } = await setUpVenue(baseURL));
  const { ana } = await addTeam(owner, venueId);
  ({ context, page, publishedWeek, draftWeek } = await logInOn(browser, owner, phone));
  for (const week of [publishedWeek, draftWeek]) {
    await addMorningShift(owner, { venueId, staffMemberId: ana.id, date: addDays(week, SATURDAY) });
  }
  await publishWeek(owner, { venueId, weekStart: publishedWeek });
});

test.afterAll(async () => {
  await context.close();
});

test.describe.serial('when the Owner shares a Staff Link from the panel', () => {
  let rotaUrl: string;

  test.beforeAll(async () => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await openWeek(page, { venueId, week: draftWeek });
    await goToWeek(page, { link: 'Previous Week', weekStart: publishedWeek });
    rotaUrl = page.url();
    await page.getByRole('button', { name: /^Ana Ash/ }).click();
    await expect(page.getByRole('dialog', { name: 'Ana Ash' })).toBeVisible();
    await expect(page.getByRole('dialog', { name: 'Ana Ash' }).getByText('Loading…')).toHaveCount(0);
  });

  test('the Staff Link button is wholly on screen', async ({ browserName }, testInfo) => {
    await expect(
      page.getByRole('dialog', { name: 'Ana Ash' }).getByRole('button', { name: 'Staff Link for Ana Ash' }),
    ).toBeInViewport({ ratio: 1 });
    await screenshotCloseUp(page.getByRole('dialog', { name: 'Ana Ash' }), {
      name: 'panel-with-staff-link',
      browserName,
      testInfo,
    });
  });

  test('the button opens a Staff Link that can be opened', async ({ browserName }, testInfo) => {
    await page.getByRole('dialog', { name: 'Ana Ash' }).getByRole('button', { name: 'Staff Link for Ana Ash' }).click();
    await expect(
      page.getByRole('dialog', { name: 'Staff Link', exact: true }).getByRole('link', { name: 'Open' }),
    ).toBeVisible();
    await screenshotStep(page, { browserName, testInfo, viewportOnly: true });
  });

  test('Open points at the Staff Link shown', async () => {
    const link = page.getByRole('dialog', { name: 'Staff Link', exact: true });
    const shown = await link.getByText(/\/s\/[^/]+$/).innerText();
    await expect(link.getByRole('link', { name: 'Open' })).toHaveAttribute('href', shown);
  });

  test('WhatsApp is given the Staff Link shown', async () => {
    const link = page.getByRole('dialog', { name: 'Staff Link', exact: true });
    const shown = await link.getByText(/\/s\/[^/]+$/).innerText();
    const whatsApp = link.getByRole('link', { name: 'Choose in WhatsApp who gets Ana Ash' });
    await expect(whatsApp).toHaveAttribute('href', /^https:\/\/wa\.me\//);
    expect(await whatsApp.getAttribute('href')).toContain(encodeURIComponent(shown));
  });

  test('Copy link copies the Staff Link', async () => {
    await page
      .getByRole('dialog', { name: 'Staff Link', exact: true })
      .getByRole('button', { name: 'Copy link' })
      .click();
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toMatch(/\/s\/[^/]+$/);
  });

  test('Escape closes the Staff Link', async () => {
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name: 'Staff Link', exact: true })).toBeHidden();
  });

  test('focus returns to the button after Escape', async () => {
    await expect(
      page.getByRole('dialog', { name: 'Ana Ash' }).getByRole('button', { name: 'Staff Link for Ana Ash' }),
    ).toBeFocused();
  });

  test('the button opens the Staff Link again', async () => {
    await page.getByRole('dialog', { name: 'Ana Ash' }).getByRole('button', { name: 'Staff Link for Ana Ash' }).click();
    await expect(page.getByRole('dialog', { name: 'Staff Link', exact: true })).toBeVisible();
  });

  test("the browser's Back closes the Staff Link", async () => {
    await page.goBack();
    await expect(page.getByRole('dialog', { name: 'Staff Link', exact: true })).toBeHidden();
  });

  test('the panel stays open', async () => {
    await expect(page.getByRole('dialog', { name: 'Ana Ash' })).toBeVisible();
  });

  test("focus returns to the button after the browser's Back", async () => {
    await expect(
      page.getByRole('dialog', { name: 'Ana Ash' }).getByRole('button', { name: 'Staff Link for Ana Ash' }),
    ).toBeFocused();
  });

  test('the button opens the Staff Link a third time', async () => {
    await page.getByRole('dialog', { name: 'Ana Ash' }).getByRole('button', { name: 'Staff Link for Ana Ash' }).click();
    await expect(page.getByRole('dialog', { name: 'Staff Link', exact: true })).toBeVisible();
  });

  test('the back arrow closes the Staff Link', async () => {
    await page.getByRole('dialog', { name: 'Staff Link', exact: true }).getByRole('button', { name: 'Back' }).click();
    await expect(page.getByRole('dialog', { name: 'Staff Link', exact: true })).toBeHidden();
  });

  test('focus returns to the button after the back arrow', async () => {
    await expect(
      page.getByRole('dialog', { name: 'Ana Ash' }).getByRole('button', { name: 'Staff Link for Ana Ash' }),
    ).toBeFocused();
  });

  test('the address is still the Week’s', () => {
    expect(page.url()).toBe(rotaUrl);
  });
});
