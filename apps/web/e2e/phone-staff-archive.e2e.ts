import { expect, test, type BrowserContext, type Locator, type Page } from '@playwright/test';
import { expectNothingCutOffSideways } from './phone-fit/check';
import { expectRedOnWhite, openPageIn, screenshotCloseUp, screenshotStep } from './journey-page';
import { resizeWindow } from './resize-window';
import { addRole, addStaffMember, createVenue, logIn, signUpOwner, type Owner } from './seed';

const venueName = 'The Bell';
const phone = { width: 390, height: 844 };
const longName = 'Alexandrinawilhelminaconstantina Featherstonehaugh-Cholmondeley';
const smallScreens = [
  { name: 'with the pseudo-locale', query: '?lng=pseudo', textSize: '100%', file: 'pseudo' },
  { name: 'with larger text', query: '', textSize: '130%', file: 'large-text' },
];

let context: BrowserContext;
let page: Page;
let owner: Owner;
let venueId: string;
let chefRoleId: string;
let staffPath: string;

test.beforeAll(async ({ browser, baseURL }) => {
  owner = await signUpOwner(baseURL);
  venueId = (await createVenue(owner, { name: venueName, timeZone: 'Europe/London' })).id;
  chefRoleId = (await addRole(owner, { venueId, name: 'Chef' })).id;
  for (const name of [longName, 'Bo Birch']) {
    await addStaffMember(owner, venueId, { name, roleId: chefRoleId });
  }
  context = await browser.newContext({ viewport: phone, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
  page = await openPageIn(context);
  await logIn(page, owner, venueName);
  await page.getByRole('tab', { name: 'Staff' }).click();
  await expect(page).toHaveURL(/\/staff$/);
  staffPath = new URL(page.url()).pathname;
});

test.afterAll(async () => {
  await context.close();
  await owner.api.dispose();
});

test.describe.serial("when the Owner opens a person's screen on a phone", () => {
  test.beforeAll(async () => {
    await addStaffMemberAndShowTheList('Ana Ash');
  });

  test('tapping their name opens their screen', async ({ browserName }, testInfo) => {
    await page
      .getByRole('list', { name: 'Staff' })
      .getByRole('button', { name: /Ana Ash/ })
      .click();
    await expect(page.getByRole('dialog', { name: 'Ana Ash' })).toBeVisible();
    await screenshotStep(page, { browserName, testInfo, viewportOnly: true });
  });

  test('it offers More and Staff Link', async () => {
    const person = page.getByRole('dialog', { name: 'Ana Ash' });
    await expect(person.getByRole('button', { name: 'More' })).toBeVisible();
    await expect(person.getByRole('button', { name: /^Staff Link/ })).toBeVisible();
  });

  test('it has no Archive', async () => {
    await expect(page.getByRole('dialog', { name: 'Ana Ash' }).getByRole('button', { name: /Archive/ })).toHaveCount(0);
  });
});

test.describe.serial("when the Owner presses More on a person's screen", () => {
  test.beforeAll(async () => {
    await addStaffMemberAndShowTheList('Cy Cole');
    await page
      .getByRole('list', { name: 'Staff' })
      .getByRole('button', { name: /Cy Cole/ })
      .click();
  });

  test('More opens a screen that names the person', async () => {
    await page.getByRole('dialog', { name: 'Cy Cole' }).getByRole('button', { name: 'More' }).click();
    await expect(page.getByRole('dialog', { name: 'More' })).toContainText('Cy Cole');
  });

  test('it offers Archive in red', async ({ browserName }, testInfo) => {
    await expectRedOnWhite(page.getByRole('dialog', { name: 'More' }).getByRole('button', { name: 'Archive Cy Cole' }));
    await screenshotStep(page, { browserName, testInfo, viewportOnly: true });
  });

  test('Back returns to the person', async () => {
    await goBackFrom(page.getByRole('dialog', { name: 'More' }));
    await expect(page.getByRole('dialog', { name: 'Cy Cole' })).toBeVisible();
  });

  test('focus is then on More', async () => {
    await expect(page.getByRole('dialog', { name: 'Cy Cole' }).getByRole('button', { name: 'More' })).toBeFocused();
  });
});

test.describe.serial('when the Owner cancels Archive', () => {
  test.beforeAll(async () => {
    await addStaffMemberAndShowTheList('Di Dunn');
    await page
      .getByRole('list', { name: 'Staff' })
      .getByRole('button', { name: /Di Dunn/ })
      .click();
  });

  test('More offers to archive them', async () => {
    await page.getByRole('dialog', { name: 'Di Dunn' }).getByRole('button', { name: 'More' }).click();
    await expect(page.getByRole('button', { name: 'Archive Di Dunn' })).toBeVisible();
  });

  test('Archive asks first', async () => {
    await page.getByRole('button', { name: 'Archive Di Dunn' }).click();
    await expect(page.getByRole('alertdialog', { name: 'Archive Di Dunn?' })).toBeVisible();
  });

  test("Cancel leaves the person's screen open", async () => {
    await page.getByRole('alertdialog').getByRole('button', { name: 'Cancel' }).click();
    await expect(page.getByRole('alertdialog')).toBeHidden();
    await expect(page.getByRole('dialog', { name: 'More' })).toBeHidden();
    await expect(page.getByRole('dialog', { name: 'Di Dunn' })).toBeVisible();
  });

  test('focus is then on More', async () => {
    await expect(page.getByRole('dialog', { name: 'Di Dunn' }).getByRole('button', { name: 'More' })).toBeFocused();
  });

  test('one Back then returns to the list', async () => {
    await goBackFrom(page.getByRole('dialog', { name: 'Di Dunn' }));
    await expect(page.getByRole('list', { name: 'Staff' })).toBeVisible();
  });

  test('focus is then on their row', async () => {
    await expect(page.getByRole('list', { name: 'Staff' }).getByRole('button', { name: /Di Dunn/ })).toBeFocused();
  });
});

test.describe.serial('when archiving is slow and then fails', () => {
  const held = Promise.withResolvers<undefined>();

  test.beforeAll(async () => {
    await addStaffMemberAndShowTheList('Ed East');
    await page.route('**/archive', async (route) => {
      await held.promise;
      await route.fulfill({ status: 500, json: {} });
    });
    await page
      .getByRole('list', { name: 'Staff' })
      .getByRole('button', { name: /Ed East/ })
      .click();
    await page.getByRole('dialog', { name: 'Ed East' }).getByRole('button', { name: 'More' }).click();
    await page.getByRole('button', { name: 'Archive Ed East' }).click();
  });

  test.afterAll(async () => {
    await page.unroute('**/archive');
  });

  test('confirming shows the question busy', async () => {
    const confirm = page.getByRole('alertdialog').getByRole('button', { name: 'Archive' });
    await confirm.click();
    await expect(confirm).toBeDisabled();
  });

  test('the failure is then said in the question', async ({ browserName }, testInfo) => {
    held.resolve(undefined);
    await expect(page.getByRole('alertdialog', { name: 'Archive Ed East?' }).getByRole('alert')).toBeVisible();
    await screenshotStep(page, { browserName, testInfo, viewportOnly: true });
  });

  test('Archive can then be pressed again', async () => {
    await expect(page.getByRole('alertdialog').getByRole('button', { name: 'Archive' })).toBeEnabled();
  });
});

for (const screen of smallScreens) {
  test.describe.serial(`when the screen is 320 px wide ${screen.name}`, () => {
    test.beforeAll(async () => {
      await resizeWindow(page, { width: 320, height: 640 });
      await page.goto(`${staffPath}${screen.query}`);
      await page.evaluate((size) => (document.documentElement.style.fontSize = size), screen.textSize);
    });

    test.afterAll(async () => {
      await resizeWindow(page, phone);
    });

    test('tapping the long name opens their screen', async () => {
      await page.getByRole('button', { name: new RegExp(longName) }).click();
      await expect(page.getByRole('dialog').getByRole('button', { name: /^More$|Ṁöŕé/ })).toBeVisible();
    });

    test("the person's screen fits", async ({ browserName }, testInfo) => {
      await expectNothingCutOffSideways(page);
      await screenshotCloseUp(page.getByRole('dialog'), { name: `person-${screen.file}`, browserName, testInfo });
    });

    test('More opens', async () => {
      await page
        .getByRole('dialog')
        .getByRole('button', { name: /^More$|Ṁöŕé/ })
        .click();
      await expect(page.getByRole('dialog', { name: /^More$|Ṁöŕé/ })).toBeVisible();
    });

    test('the More screen fits', async ({ browserName }, testInfo) => {
      await expectNothingCutOffSideways(page);
      await screenshotCloseUp(page.getByRole('dialog'), { name: `more-${screen.file}`, browserName, testInfo });
    });
  });
}

test.describe.serial('when the Owner confirms Archive', () => {
  test.beforeAll(async () => {
    await addStaffMemberAndShowTheList('Flo Fox');
    await page
      .getByRole('list', { name: 'Staff' })
      .getByRole('button', { name: /Flo Fox/ })
      .click();
  });

  test('More offers to archive them', async () => {
    await page.getByRole('dialog', { name: 'Flo Fox' }).getByRole('button', { name: 'More' }).click();
    await expect(page.getByRole('button', { name: 'Archive Flo Fox' })).toBeVisible();
  });

  test('Archive asks first', async () => {
    await page.getByRole('button', { name: 'Archive Flo Fox' }).click();
    await expect(page.getByRole('alertdialog', { name: 'Archive Flo Fox?' })).toBeVisible();
  });

  test('confirming takes you back to the list without them', async () => {
    await page.getByRole('alertdialog').getByRole('button', { name: 'Archive' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
    await expect(page.getByRole('list', { name: 'Staff' }).getByRole('button', { name: /Flo Fox/ })).toHaveCount(0);
  });

  test('focus is then on the list', async () => {
    await expect(page.getByRole('list', { name: 'Staff' })).toBeFocused();
  });

  test('the page still takes taps', async () => {
    expect(await page.evaluate(() => getComputedStyle(document.body).pointerEvents)).not.toBe('none');
  });

  test("another person's screen then opens", async () => {
    await page
      .getByRole('list', { name: 'Staff' })
      .getByRole('button', { name: /Bo Birch/ })
      .click();
    await expect(page.getByRole('dialog', { name: 'Bo Birch' })).toBeVisible();
  });

  test('Back closes it', async () => {
    await page.goBack();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });
});

async function addStaffMemberAndShowTheList(name: string) {
  await addStaffMember(owner, venueId, { name, roleId: chefRoleId });
  await page.goto(staffPath);
}

async function goBackFrom(dialog: Locator) {
  await expect(dialog).toHaveAttribute('style', /pointer-events: auto/);
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  await page.goBack();
  await expect(dialog).toBeHidden();
}
