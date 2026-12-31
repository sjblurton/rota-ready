import { setTimeout } from 'node:timers/promises';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { openJourneyPage, screenshotCloseUp, screenshotStep, pickTime, expectTime, takePicture } from './journey-page';
import { createVenue, logIn, signUpOwner, type Owner } from './seed';
import { openSettings } from './open-settings';
import { resizeWindow } from './resize-window';

const venueName = 'The Rose & Crown';

async function textLeftInPlainEnglish(root: Locator): Promise<string[]> {
  return root.evaluate((element) => {
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    const texts: string[] = [];
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const text = node.textContent?.trim();
      if (text) {
        texts.push(text);
      }
    }
    return texts.filter((text) => !/^\[.*\]$/s.test(text));
  });
}

test.describe.serial('Opening Hours and Close-down Time on the usual week', () => {
  let page: Page;
  let owner: Owner;

  function openingDay(name: string) {
    return page.getByRole('listitem', { name, exact: true });
  }

  function dialog() {
    return page.getByRole('dialog');
  }

  async function addPeriod(number: number, opensAt: string, closesAt: string) {
    await dialog().getByRole('button', { name: 'Add opening period' }).click();
    const period = dialog().getByRole('group', { name: `Opening period ${number}` });
    await pickTime(period, 'Opens', opensAt);
    await pickTime(period, 'Closes', closesAt);
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    await createVenue(owner, { name: venueName, timeZone: 'Europe/London' });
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

  test('shows every day as closed every week before any Opening Hours are set', async () => {
    await page.getByRole('tab', { name: 'Settings' }).click();
    await expect(page.getByRole('heading', { name: 'A usual week' })).toBeVisible();
    await expect(page.getByText('Closed every week')).toHaveCount(7);
  });

  test('lists Closes hours from the Opens hour, running past midnight as the next day', async () => {
    await page.getByRole('button', { name: "Edit Monday's Opening Hours" }).click();
    await dialog().getByRole('button', { name: 'Add opening period' }).click();
    const period = dialog().getByRole('group', { name: 'Opening period 1' });
    await expectTime(period, 'Opens', '');
    await pickTime(period, 'Opens', '18:00');
    const closesHours = period.getByLabel('Closes hour').getByRole('option');
    await expect(closesHours.nth(1)).toHaveText('18');
    await expect(closesHours.nth(7)).toHaveText('00 · next day');
    await expect(closesHours.last()).toHaveText('17 · next day');
    await period.getByLabel('Closes hour').selectOption('18');
    await expect(period.getByLabel('Closes minutes')).toHaveValue('15');
    await expect(period.getByLabel('Closes minutes').locator('option[value="00"]')).toBeDisabled();
  });

  test('clears Closes when Opens is moved onto it', async () => {
    const period = dialog().getByRole('group', { name: 'Opening period 1' });
    await pickTime(period, 'Closes', '19:00');
    await period.getByLabel('Opens hour').selectOption('19');
    await expectTime(period, 'Closes', '');
    await dialog().getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog()).toHaveCount(0);
  });

  test("sets Monday's lunch and a dinner past midnight, and copies them to Tuesday", async ({
    browserName,
  }, testInfo) => {
    await page.getByRole('button', { name: "Edit Monday's Opening Hours" }).click();
    await addPeriod(1, '12:00', '15:00');
    await addPeriod(2, '18:00', '01:00');
    const dinner = dialog().getByRole('group', { name: 'Opening period 2' });
    await expect(dinner).toContainText('next day');
    await expect(dinner).toContainText('Open for 7h');
    await screenshotCloseUp(dinner, { name: 'period-past-midnight', browserName, testInfo });
    await dialog().getByRole('checkbox', { name: 'Tuesday' }).click();
    await dialog().getByRole('button', { name: 'Save' }).click();
    await expect(dialog()).toHaveCount(0);
    await expect(openingDay('Monday').getByRole('listitem')).toHaveText(['12:00–15:00', '18:00–01:00']);
    await expect(openingDay('Tuesday').getByRole('listitem')).toHaveText(['12:00–15:00', '18:00–01:00']);
  });

  test('keeps a day with no periods closed every week', async () => {
    await expect(openingDay('Wednesday')).toContainText('Closed every week');
    await expect(page.getByText('Closed every week')).toHaveCount(5);
  });

  test('rejects a period that overlaps another, with the error under it', async () => {
    await page.getByRole('button', { name: "Edit Monday's Opening Hours" }).click();
    await addPeriod(3, '14:00', '16:00');
    await dialog().getByRole('button', { name: 'Save' }).click();
    await expect(dialog().getByRole('group', { name: 'Opening period 3' })).toContainText(
      'This period overlaps another one on this day.',
    );
    await dialog().getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog()).toHaveCount(0);
  });

  test('keeps the Opening Hours after a reload', async () => {
    await page.reload();
    await expect(openingDay('Tuesday').getByRole('listitem')).toHaveText(['12:00–15:00', '18:00–01:00']);
  });

  test('warns under a period over 16 hours with its length and next-day close', async () => {
    await page.getByRole('button', { name: "Edit Wednesday's Opening Hours" }).click();
    await addPeriod(1, '10:00', '02:00');
    const period = dialog().getByRole('group', { name: 'Opening period 1' });
    await expect(period.getByRole('status')).toHaveCount(0);
    await expect(period).toContainText('Open for 16h');
    await pickTime(period, 'Closes', '02:15');
    await expect(period).toContainText('Open 16h 15m, closing 02:15 the next day.');
    await expect(period.getByText('Open for')).toHaveCount(0);
    await pickTime(period, 'Opens', '06:00');
    await pickTime(period, 'Closes', '23:00');
    await expect(period).toContainText('Open 17h, closing 23:00.');
    await pickTime(period, 'Opens', '12:00');
    await pickTime(period, 'Closes', '11:00');
    await expect(period).toContainText('Open 23h, closing 11:00 the next day.');
  });

  test('still saves the 23-hour period', async () => {
    await dialog().getByRole('button', { name: 'Save' }).click();
    await expect(dialog()).toHaveCount(0);
    await expect(openingDay('Wednesday').getByRole('listitem')).toHaveText(['12:00–11:00']);
  });

  test('starts Close-down Time at 60 minutes, with why', async () => {
    await expect(page.getByLabel('Close-down Time')).toHaveValue('60');
    await expect(page.getByText("staff are entitled to 11 hours' rest between working days")).toBeVisible();
  });

  test('refuses a Close-down Time that is not whole minutes', async () => {
    await page.getByLabel('Close-down Time').fill('7.5');
    await page.getByRole('button', { name: 'Save Close-down Time' }).click();
    await expect(page.getByText('Enter whole minutes from 0 to 240.')).toBeVisible();
  });

  test('saves a Close-down Time of 45 minutes and keeps it after a reload', async () => {
    await page.getByLabel('Close-down Time').fill('45');
    const saved = page.waitForResponse((response) => response.request().method() === 'PATCH');
    await page.getByRole('button', { name: 'Save Close-down Time' }).click();
    await saved;
    await page.reload();
    await expect(page.getByLabel('Close-down Time')).toHaveValue('45');
  });

  test("shows the week at a glance: Monday's dinner past midnight, Wednesday's 23 hours, each Close-down Time and Thursday closed", async ({
    browserName,
  }, testInfo) => {
    const view = page.getByRole('figure', { name: 'The week at a glance' });
    const glance = view.getByRole('list', { name: 'Days of the week' });
    const day = (name: string) => glance.getByRole('listitem').filter({ hasText: name });
    await expect(glance.getByRole('listitem')).toHaveCount(7);
    await expect(day('Monday')).toContainText('Open 12:00 to 15:00, 3h.');
    await expect(day('Monday')).toContainText('Open 18:00 to 01:00 the next day, 7h.');
    await expect(day('Monday')).toContainText('Close-down Time: 45m after each close.');
    await expect(day('Wednesday')).toContainText('Open 12:00 to 11:00 the next day, 23h.');
    await expect(day('Thursday')).toContainText('Closed');
    await expect(day('Thursday')).not.toContainText('Open');
    await expect(view.getByRole('list', { name: 'Key' })).toContainText('Open past midnight');
    await screenshotCloseUp(view, { name: 'desktop', browserName, testInfo });
  });

  test("opens Sunday's Opening Hours with Enter and closes them with Escape, back on its Edit button", async () => {
    const edit = page.getByRole('button', { name: "Edit Sunday's Opening Hours" });
    await edit.focus();
    await page.keyboard.press('Enter');
    await expect(dialog().getByRole('heading', { name: "Sunday's Opening Hours" })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog()).toHaveCount(0);
    await expect(edit).toBeFocused();
  });

  test.describe.serial("when Sunday's Opening Hours are open from the keyboard", () => {
    test.beforeAll(async () => {
      await page.getByRole('button', { name: "Edit Sunday's Opening Hours" }).focus();
      await page.keyboard.press('Enter');
    });

    test.afterAll(async () => {
      await page.keyboard.press('Escape');
    });

    test('ticks a day to copy to with Space', async () => {
      await expect(page.getByRole('dialog').getByRole('checkbox', { name: 'Saturday' })).not.toBeChecked();
      await page.getByRole('dialog').getByRole('checkbox', { name: 'Saturday' }).focus();
      await page.keyboard.press('Space');
      await expect(page.getByRole('dialog').getByRole('checkbox', { name: 'Saturday' })).toBeChecked();
    });
  });

  test("shows a day's Opening Hours dialog as pseudo-text with ?lng=pseudo, apart from the times", async () => {
    await page.goto(`${page.url()}?lng=pseudo`);
    await page
      .getByRole('listitem')
      .filter({ has: page.getByRole('heading', { level: 3 }) })
      .first()
      .getByRole('button')
      .first()
      .click();
    await expect(dialog().getByRole('heading')).toHaveText(/^\[.*\]$/);
    const leftInEnglish = await textLeftInPlainEnglish(dialog());
    expect(leftInEnglish.filter((text) => !/^(\d{2}|:)$/.test(text))).toEqual([]);
    await page.keyboard.press('Escape');
  });
});

test.describe('a picture of the usual week', () => {
  let page: Page;
  let owner: Owner;

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    await createVenue(owner, { name: venueName, timeZone: 'Europe/London' });
    page = await openJourneyPage(browser);
    await logIn(page, owner, venueName);
    await openSettings(page);
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test.describe.serial('when the window still reads as narrow after it is taken', () => {
    test.beforeAll(async () => {
      await page.getByRole('button', { name: "Edit Sunday's Opening Hours" }).focus();
    });

    test('keeps focus on Edit', async () => {
      let widening: Promise<void> | undefined;
      await takePicture(page, async () => {
        await resizeWindow(page, { width: 390, height: 720 });
        widening = setTimeout(500).then(() => resizeWindow(page, { width: 1280, height: 720 }));
      });
      await widening;
      await expect(page.getByRole('button', { name: "Edit Sunday's Opening Hours" })).toBeFocused();
    });
  });
});
