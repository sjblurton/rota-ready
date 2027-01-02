import { expect, test, type Page } from '@playwright/test';
import {
  fastForwardOnceApiIsIdle,
  openJourneyPage,
  screenshotCloseUp,
  screenshotStep,
  mostToastsShownWhileTimePasses,
} from './journey-page';
import { addDepartment, createVenue, logIn, putVenueOnPlan, signUpManager, signUpOwner, type Owner } from './seed';
import { required } from './required';
import { resizeWindow } from './resize-window';

const venueName = 'The Rose & Crown';

test.describe.serial("The Owner changes and removes a Manager's access on the Settings tab", () => {
  let page: Page;
  let owner: Owner;
  let manager: Owner;
  let venueId: string;

  function managersCard() {
    return page.getByRole('heading', { name: 'Managers', level: 2 }).locator('xpath=ancestor::*[@data-slot="card"][1]');
  }

  function managerRow() {
    return page.getByRole('group', { name: manager.email });
  }

  async function openManagersCard() {
    await page.goto(`/venues/${venueId}`);
    await expect(page.getByRole('heading', { name: 'Managers', level: 2 })).toBeVisible();
  }

  async function accessInManagersApi() {
    const managers = (await (await owner.api.get(`/api/venues/${venueId}/managers`)).json()) as {
      email: string;
      access: { level: string }[];
    }[];
    return managers.map(({ email, access }) => [email, access.map(({ level }) => level)]);
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    venueId = (await createVenue(owner, { name: venueName, timeZone: 'Europe/London' })).id;
    page = await openJourneyPage(browser);
    await logIn(page, owner, venueName);
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo });
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
    await manager.api.dispose();
  });

  test('is told Managers are part of Pro while the Venue is on Free', async () => {
    await openManagersCard();
    await expect(page.getByText('Managers are part of Pro. Upgrade to Pro to give people')).toBeVisible();
    await expect(managersCard().getByRole('list')).toHaveCount(0);
  });

  test('sees that there are no Managers yet on Pro, with no button that does nothing', async () => {
    await putVenueOnPlan(venueId, 'pro');
    await openManagersCard();
    await expect(page.getByText("You haven't got any Managers yet.")).toBeVisible();
    await expect(managersCard().getByRole('button')).toHaveCount(0);
  });

  test('sees a Manager with a single choice, without Department names, and sets it', async ({ baseURL }) => {
    manager = await signUpManager({ baseURL, venueId });
    await openManagersCard();
    await expect(managerRow().getByText('Access', { exact: true })).toBeVisible();
    const access = managerRow().getByLabel('Access');
    await expect(access).toHaveValue('none');
    await access.selectOption('edit');
    await expect.poll(accessInManagersApi).toEqual([[manager.email, ['edit']]]);
    await page.reload();
    await expect(managerRow().getByLabel('Access')).toHaveValue('edit');
  });

  test('sets access for each Department once there are two', async () => {
    await addDepartment(owner, venueId, { name: 'Bar', currentDepartmentName: 'Kitchen' });
    await openManagersCard();
    await expect(managerRow().getByText('Access', { exact: true })).toHaveCount(0);
    await expect(managerRow().getByLabel('Kitchen')).toHaveValue('edit');
    await expect(managerRow().getByLabel('Bar')).toHaveValue('none');
    await managerRow().getByLabel('Bar').selectOption('view');
    await managerRow().getByLabel('Kitchen').selectOption('none');
    await expect.poll(accessInManagersApi).toEqual([[manager.email, ['view']]]);
  });

  test('asking to archive the Bar says its Managers lose their access', async ({ browserName }, testInfo) => {
    const departments = page.getByRole('list', { name: 'Departments' });
    await departments.getByRole('button', { name: 'Archive Bar' }).click();
    await screenshotCloseUp(departments, { name: 'archive-question', browserName, testInfo });
    await expect(departments.getByText('Any Manager with access to it loses that access.')).toBeVisible();
  });

  test('asking to archive the Kitchen, which no Manager has access to, says nothing about Managers', async () => {
    const departments = page.getByRole('list', { name: 'Departments' });
    await departments.getByRole('button', { name: 'Cancel' }).click();
    await departments.getByRole('button', { name: 'Archive Kitchen' }).click();
    await expect(departments.getByText('Its tab leaves the Rota page.')).toBeVisible();
    await expect(departments.getByText('Any Manager with access')).toHaveCount(0);
  });

  test('keeps showing the level being saved, and goes back to the old one with an error when the save fails', async () => {
    await openManagersCard();
    const kitchen = managerRow().getByLabel('Kitchen');
    await expect(kitchen).toHaveValue('none');
    const { promise: held, resolve: release }: PromiseWithResolvers<void> = Promise.withResolvers();
    await page.route('**/access/*', async (route) => {
      await held;
      await route.fulfill({ status: 500, json: { code: 'internal_error' } });
    });
    await kitchen.selectOption('edit');
    await expect(kitchen).toHaveValue('edit');
    release();
    await expect(page.locator('[data-sonner-toast]').first()).toBeVisible();
    await expect(kitchen).toHaveValue('none');
    expect(await accessInManagersApi()).toEqual([[manager.email, ['view']]]);
    await page.unroute('**/access/*');
  });

  test('ends with the last level chosen by keyboard, on screen and saved, while the first save is still held', async () => {
    await openManagersCard();
    const kitchen = managerRow().getByLabel('Kitchen');
    const { promise: held, resolve: release }: PromiseWithResolvers<void> = Promise.withResolvers();
    const sent: string[] = [];
    await page.route('**/access/*', async (route) => {
      sent.push(route.request().postData() ?? '');
      if (sent.length === 1) {
        await held;
      }
      await route.continue();
    });
    await kitchen.focus();
    await page.keyboard.press('ArrowDown');
    await expect(kitchen).toHaveValue('view');
    await page.keyboard.press('ArrowDown');
    await expect(kitchen).toHaveValue('edit');
    await expect(kitchen).toBeFocused();
    release();
    await expect.poll(accessInManagersApi).toEqual([[manager.email, ['edit', 'view']]]);
    await expect(kitchen).toHaveValue('edit');
    await expect(kitchen).toBeFocused();
    expect(sent.map((body) => (JSON.parse(body) as { level: string }).level)).toEqual(['view', 'edit']);
    await page.unroute('**/access/*');
  });

  test('keeps a saved change when the Owner leaves Settings and comes back, without asking the API again', async () => {
    await openManagersCard();
    const listedAfterSaving = page.waitForResponse(
      (response) => response.request().method() === 'GET' && response.url().endsWith(`/api/venues/${venueId}/managers`),
    );
    await managerRow().getByLabel('Bar').selectOption('edit');
    await listedAfterSaving;
    await expect.poll(accessInManagersApi).toEqual([[manager.email, ['edit', 'edit']]]);
    let lists = 0;
    page.on('request', (request) => {
      if (request.method() === 'GET' && request.url().endsWith(`/api/venues/${venueId}/managers`)) {
        lists += 1;
      }
    });
    await page.getByRole('tab', { name: 'Rota' }).click();
    await page.getByRole('tab', { name: 'Settings' }).click();
    await expect(managerRow().getByLabel('Bar')).toHaveValue('edit');
    expect(lists).toBe(0);
    await managerRow().getByLabel('Bar').selectOption('view');
    await expect.poll(accessInManagersApi).toEqual([[manager.email, ['edit', 'view']]]);
  });

  test('fits a phone screen without scrolling sideways', async ({ browserName }, testInfo) => {
    await resizeWindow(page, { width: 390, height: 844 });
    await page.goto(`/venues/${venueId}`);
    await page
      .getByRole('list', { name: 'Settings' })
      .getByRole('button', { name: /^Managers/ })
      .click();
    await page.getByRole('button', { name: manager.email }).click();
    await expect(page.getByRole('dialog', { name: manager.email }).getByLabel('Bar')).toBeVisible();
    const scrollsSideways = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(scrollsSideways).toBe(false);
    await screenshotCloseUp(page.getByRole('dialog', { name: manager.email }), {
      name: 'manager-page-phone',
      browserName,
      testInfo,
    });
    await resizeWindow(page, { width: 1280, height: 720 });
  });

  test('a Manager gets a 404 from the Manager routes', async () => {
    const response = await manager.api.get(`/api/venues/${venueId}/managers`);
    expect(response.status()).toBe(404);
  });

  test('removes the Manager after confirming, and they can no longer open the Venue', async ({
    browserName,
  }, testInfo) => {
    await openManagersCard();
    await managerRow()
      .getByRole('button', { name: `Remove ${manager.email}` })
      .click();
    await expect(page.getByText(`Remove ${manager.email}?`)).toBeVisible();
    await screenshotCloseUp(managersCard(), { name: 'remove-manager', browserName, testInfo });
    await managersCard().getByRole('button', { name: 'Remove', exact: true }).click();
    await expect(page.getByText("You haven't got any Managers yet.")).toBeVisible();
    expect(await accessInManagersApi()).toEqual([]);
    expect((await manager.api.get(`/api/venues/${venueId}`)).status()).toBe(404);
    expect(await (await manager.api.get('/api/venues')).json()).toEqual([]);
  });

  test('sends a removed Manager to set up a Venue of their own at their next login', async ({ browser }) => {
    const managerPage = await openJourneyPage(browser);
    await managerPage.goto('/login');
    await managerPage.getByLabel('Email').fill(manager.email);
    await managerPage.getByLabel('Password').fill(manager.password);
    await managerPage.getByRole('button', { name: 'Log in' }).click();
    await expect(managerPage.getByRole('heading', { level: 1, name: 'Set up your Venue' })).toBeVisible({
      timeout: 15_000,
    });
    await managerPage.close();
  });

  test('keeps the Owner in the Venue, with the Staff and Rota tabs', async () => {
    await page.goto(`/venues/${venueId}`);
    await expect(page.getByRole('tab', { name: 'Rota' })).toBeVisible();
  });
});

test.describe.serial('A Manager or Department that changed somewhere else while Settings was open', () => {
  let page: Page;
  let owner: Owner;
  let first: Owner;
  let second: Owner;
  let venueId: string;
  let secondId: string;

  function row(manager: Owner) {
    return page.getByRole('group', { name: manager.email });
  }

  async function openManagersCard() {
    await page.goto(`/venues/${venueId}`);
    await expect(page.getByRole('heading', { name: 'Managers', level: 2 })).toBeVisible();
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    venueId = (await createVenue(owner, { name: venueName, timeZone: 'Europe/London' })).id;
    await putVenueOnPlan(venueId, 'pro');
    await addDepartment(owner, venueId, { name: 'Bar', currentDepartmentName: 'Kitchen' });
    first = await signUpManager({ baseURL, venueId });
    second = await signUpManager({ baseURL, venueId });
    secondId = ((await (await second.api.get('/api/me')).json()) as { id: string }).id;
    page = await openJourneyPage(browser);
    await logIn(page, owner, venueName);
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
    await first.api.dispose();
    await second.api.dispose();
  });

  test('changing access of a Manager removed elsewhere explains it and drops the row', async () => {
    await openManagersCard();
    await expect(row(second)).toBeVisible();
    await owner.api.delete(`/api/venues/${venueId}/managers/${secondId}`);
    await row(second).getByLabel('Kitchen').selectOption('edit');
    await expect(page.locator('[data-sonner-toast]').first()).toContainText('was changed somewhere else');
    await expect(row(second)).toHaveCount(0);
    await expect(row(first)).toBeVisible();
  });

  test('changing access of an archived Department explains it and drops the Department, not the Manager', async () => {
    await openManagersCard();
    const departments = (await (await owner.api.get(`/api/venues/${venueId}/departments`)).json()) as {
      id: string;
      name: string;
    }[];
    const bar = required(
      departments.find(({ name }) => name === 'Bar'),
      'The Venue has no Bar Department',
    );
    await owner.api.post(`/api/venues/${venueId}/departments/${bar.id}/archive`);
    await row(first).getByLabel('Bar').selectOption('view');
    await expect(page.locator('[data-sonner-toast]').first()).toContainText('was changed somewhere else');
    await expect(row(first)).toBeVisible();
    await expect(row(first).getByLabel('Bar')).toHaveCount(0);
    await expect(row(first).getByLabel('Access')).toHaveValue('none');
  });

  test('removing a Manager already removed elsewhere just closes the box and drops the row', async () => {
    await page.reload();
    await expect(row(first)).toBeVisible();
    await owner.api.delete(
      `/api/venues/${venueId}/managers/${((await (await first.api.get('/api/me')).json()) as { id: string }).id}`,
    );
    await row(first)
      .getByRole('button', { name: `Remove ${first.email}` })
      .click();
    await page.getByRole('button', { name: 'Remove', exact: true }).click();
    await expect(row(first)).toHaveCount(0);
    await expect(page.getByText("You haven't got any Managers yet.")).toBeVisible();
  });
});

test.describe.serial('Cancelling a removal that is being sent', () => {
  let page: Page;
  let owner: Owner;
  let manager: Owner;
  let venueId: string;

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    venueId = (await createVenue(owner, { name: venueName, timeZone: 'Europe/London' })).id;
    await putVenueOnPlan(venueId, 'pro');
    manager = await signUpManager({ baseURL, venueId });
    page = await openJourneyPage(browser);
    await logIn(page, owner, venueName);
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
    await manager.api.dispose();
  });

  test('cannot be cancelled while the request is held, and the Manager is removed once it is let through', async () => {
    await page.goto(`/venues/${venueId}`);
    const row = page.getByRole('group', { name: manager.email });
    await row.getByRole('button', { name: `Remove ${manager.email}` }).click();
    const cancel = page.getByRole('button', { name: 'Cancel' });
    await expect(cancel).toBeFocused();
    const { promise: held, resolve: release }: PromiseWithResolvers<void> = Promise.withResolvers();
    await page.route('**/managers/*', async (route) => {
      await held;
      await route.continue();
    });
    await page.getByRole('button', { name: 'Remove', exact: true }).click();
    await expect(cancel).toBeDisabled();
    await page.keyboard.press('Escape');
    await expect(cancel).toBeVisible();
    release();
    await expect(row).toHaveCount(0);
    await page.unroute('**/managers/*');
  });

  test('puts focus back on Remove when the box is cancelled', async ({ baseURL }) => {
    const another = await signUpManager({ baseURL, venueId });
    await page.reload();
    const remove = page.getByRole('button', { name: `Remove ${another.email}` });
    await remove.click();
    await page.getByRole('button', { name: 'Cancel' }).click();
    await expect(remove).toBeFocused();
    await another.api.dispose();
  });
});

test.describe.serial('The list follows what is saved, not what was sent', () => {
  let page: Page;
  let owner: Owner;
  let manager: Owner;
  let venueId: string;

  function row() {
    return page.getByRole('group', { name: manager.email });
  }

  async function saved() {
    const managers = (await (await owner.api.get(`/api/venues/${venueId}/managers`)).json()) as {
      access: { level: string }[];
    }[];
    return managers.map(({ access }) => access.map(({ level }) => level));
  }

  async function openManagersCard() {
    await page.goto(`/venues/${venueId}`);
    await expect(row()).toBeVisible();
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    venueId = (await createVenue(owner, { name: venueName, timeZone: 'Europe/London' })).id;
    await putVenueOnPlan(venueId, 'pro');
    await addDepartment(owner, venueId, { name: 'Bar', currentDepartmentName: 'Kitchen' });
    manager = await signUpManager({ baseURL, venueId });
    page = await openJourneyPage(browser);
    await logIn(page, owner, venueName);
  });

  test.afterEach(async () => {
    await page.unrouteAll({ behavior: 'ignoreErrors' });
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
    await manager.api.dispose();
  });

  test('says the change was not saved even when the lists cannot be refetched', async () => {
    await openManagersCard();
    await owner.api.delete(
      `/api/venues/${venueId}/managers/${((await (await manager.api.get('/api/me')).json()) as { id: string }).id}`,
    );
    await page.route(`**/api/venues/${venueId}/managers`, (route) =>
      route.fulfill({ status: 500, json: { code: 'internal_error' } }),
    );
    await row().getByLabel('Kitchen').selectOption('edit');
    await expect(page.locator('[data-sonner-toast]').filter({ hasText: 'was changed somewhere else' })).toBeVisible();
  });

  test('shows the saved level when the connection drops after the server saved it', async ({ baseURL }) => {
    manager = await signUpManager({ baseURL, venueId });
    await openManagersCard();
    await page.route('**/access/*', async (route) => {
      await route.fetch();
      await route.abort('connectionreset');
    });
    await row().getByLabel('Kitchen').selectOption('edit');
    await expect.poll(saved).toEqual([['edit']]);
    await expect(row().getByLabel('Kitchen')).toHaveValue('edit');
  });

  test('is not overwritten by a refetch that started before a later change was saved', async () => {
    await openManagersCard();
    const { promise: held, resolve: release }: PromiseWithResolvers<void> = Promise.withResolvers();
    let lists = 0;
    await page.route(`**/api/venues/${venueId}/managers`, async (route) => {
      lists += 1;
      if (lists !== 1) {
        await route.continue();
        return;
      }
      const response = await route.fetch();
      await held;
      await route.fulfill({ response }).catch(() => undefined);
    });
    await row().getByLabel('Kitchen').selectOption('view');
    await expect.poll(() => lists).toBe(1);
    await row().getByLabel('Bar').selectOption('edit');
    await expect.poll(saved).toEqual([['view', 'edit']]);
    await expect.poll(() => lists).toBe(2);
    release();
    await expect(row().getByLabel('Bar')).toHaveValue('edit');
    await expect(row().getByLabel('Kitchen')).toHaveValue('view');
  });
});

type StartingWithArguments = { Kitchen: string; Bar: string };

test.describe.serial('A saved change stays on screen when the list cannot be refetched', () => {
  let page: Page;
  let owner: Owner;
  let manager: Owner;
  let venueId: string;

  function row(who: Owner) {
    return page.getByRole('group', { name: who.email });
  }

  async function saved() {
    const managers = (await (await owner.api.get(`/api/venues/${venueId}/managers`)).json()) as {
      email: string;
      access: { level: string }[];
    }[];
    return managers
      .filter(({ email }) => email === manager.email)
      .map(({ access }) => access.map(({ level }) => level));
  }

  async function startingWith(levels: StartingWithArguments) {
    const departments = (await (await owner.api.get(`/api/venues/${venueId}/departments`)).json()) as {
      id: string;
      name: string;
    }[];
    const managerId = ((await (await manager.api.get('/api/me')).json()) as { id: string }).id;
    for (const { id, name } of departments) {
      const level = name === 'Kitchen' ? levels.Kitchen : levels.Bar;
      await owner.api.put(`/api/venues/${venueId}/managers/${managerId}/access/${id}`, { data: { level } });
    }
    await page.goto(`/venues/${venueId}`);
    await expect(row(manager)).toBeVisible();
  }

  function managersUrl() {
    return `**/api/venues/${venueId}/managers`;
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    venueId = (await createVenue(owner, { name: venueName, timeZone: 'Europe/London' })).id;
    await putVenueOnPlan(venueId, 'pro');
    await addDepartment(owner, venueId, { name: 'Bar', currentDepartmentName: 'Kitchen' });
    manager = await signUpManager({ baseURL, venueId });
    page = await openJourneyPage(browser);
    await logIn(page, owner, venueName);
  });

  test.afterEach(async () => {
    await page.unrouteAll({ behavior: 'ignoreErrors' });
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
    await manager.api.dispose();
  });

  test('shows the first level saved while the refetch after a second save is held', async () => {
    await startingWith({ Kitchen: 'none', Bar: 'none' });
    const { promise: gate, resolve: release }: PromiseWithResolvers<void> = Promise.withResolvers();
    let lists = 0;
    await page.route(managersUrl(), async (route) => {
      lists += 1;
      const response = await route.fetch();
      await gate;
      await route.fulfill({ response }).catch(() => undefined);
    });
    await row(manager).getByLabel('Kitchen').selectOption('edit');
    await expect.poll(() => lists).toBe(1);
    await row(manager).getByLabel('Bar').selectOption('view');
    await expect.poll(() => lists).toBe(2);
    await expect.poll(saved).toEqual([['edit', 'view']]);
    await expect(row(manager).getByLabel('Kitchen')).toHaveValue('edit');
    await expect(row(manager).getByLabel('Bar')).toHaveValue('view');
    release();
    await expect(row(manager).getByLabel('Kitchen')).toHaveValue('edit');
  });

  test('shows No access after it is saved, when the list cannot be refetched', async () => {
    await startingWith({ Kitchen: 'edit', Bar: 'view' });
    await page.route(managersUrl(), (route) => route.fulfill({ status: 403, json: { code: 'forbidden' } }));
    const refused = page.waitForResponse(
      (response) => response.request().method() === 'GET' && response.url().endsWith(`/api/venues/${venueId}/managers`),
    );
    await row(manager).getByLabel('Bar').selectOption('none');
    await expect.poll(saved).toEqual([['edit']]);
    await refused;
    await fastForwardOnceApiIsIdle(page, 100);
    expect(await mostToastsShownWhileTimePasses(page, 2000)).toBe(0);
    await expect(row(manager).getByLabel('Bar')).toHaveValue('none');
    await expect(row(manager).getByLabel('Kitchen')).toHaveValue('edit');
  });

  test('shows the second level saved when the refetch after it fails and an earlier refetch was cancelled', async () => {
    await startingWith({ Kitchen: 'none', Bar: 'none' });
    const { promise: gate, resolve: release }: PromiseWithResolvers<void> = Promise.withResolvers();
    let lists = 0;
    await page.route(managersUrl(), async (route) => {
      lists += 1;
      if (lists > 1) {
        await route.fulfill({ status: 500, json: { code: 'internal_error' } });
        return;
      }
      const response = await route.fetch();
      await gate;
      await route.fulfill({ response }).catch(() => undefined);
    });
    await row(manager).getByLabel('Kitchen').selectOption('edit');
    await expect.poll(() => lists).toBe(1);
    await row(manager).getByLabel('Bar').selectOption('view');
    await expect.poll(() => lists).toBe(2);
    await expect(row(manager).getByLabel('Bar')).toHaveValue('view');
    await expect(row(manager).getByLabel('Kitchen')).toHaveValue('edit');
    release();
  });

  test('sends a correction of the same select while the refetch after the first save is still held', async () => {
    await startingWith({ Kitchen: 'none', Bar: 'none' });
    const { promise: gate, resolve: release }: PromiseWithResolvers<void> = Promise.withResolvers();
    let lists = 0;
    await page.route(managersUrl(), async (route) => {
      lists += 1;
      const response = await route.fetch();
      await gate;
      await route.fulfill({ response }).catch(() => undefined);
    });
    let puts = 0;
    page.on('request', (request) => {
      if (request.method() === 'PUT' && request.url().includes('/access/')) {
        puts += 1;
      }
    });
    await row(manager).getByLabel('Kitchen').selectOption('edit');
    await expect.poll(() => lists).toBe(1);
    await row(manager).getByLabel('Kitchen').selectOption('none');
    await expect.poll(() => puts).toBe(2);
    await expect.poll(saved).toEqual([[]]);
    release();
  });

  test('drops a removed Manager from the list, when the list cannot be refetched', async ({ baseURL }) => {
    const other = await signUpManager({ baseURL, venueId });
    await startingWith({ Kitchen: 'none', Bar: 'none' });
    await expect(row(other)).toBeVisible();
    await page.route(managersUrl(), (route) => route.fulfill({ status: 500, json: { code: 'internal_error' } }));
    await row(other)
      .getByRole('button', { name: `Remove ${other.email}` })
      .click();
    await page.getByRole('button', { name: 'Remove', exact: true }).click();
    await expect(row(other)).toHaveCount(0);
    await expect(row(manager)).toBeVisible();
    await other.api.dispose();
  });
});
