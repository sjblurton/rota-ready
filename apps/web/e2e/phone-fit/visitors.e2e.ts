import { addDays, formatLocalDate } from '@rota-ready/shared';
import { expect, type Page } from '@playwright/test';
import {
  addShift,
  publishWeek,
  createVenue,
  firstDepartmentPath,
  giveManagerAccess,
  signUpManager,
  signUpOwner,
  staffLinkOf,
  type Owner,
} from '../seed';
import { required } from '../required';
import { helpTasks, openHelpTask, openPath } from './open-page';
import { describeOnPhones, type PhoneScreen, type Seeded } from './setup';

async function logInAs(page: Page, user: Owner) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(user.email);
  await page.getByLabel('Password').fill(user.password);
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page.getByRole('button', { name: 'Menu' })).toBeVisible({ timeout: 15_000 });
}

type StaffLinkVisit = { page: Page; seeded: Seeded; owner: Owner };

async function openStaffLink(page: Page, seeded: Seeded, owner: Owner) {
  const staffMemberId = seeded.publishedShift.staffMemberId;
  await openPath(page, await staffLinkOf(owner, { venueId: seeded.venueId, staffMemberId }));
  await expect(page.getByRole('button', { name: /^Ask for cover for your Shift/ })).toBeVisible();
}

const thisWeekPublished = new Map<string, Promise<void>>();

async function publishThisWeek(owner: Owner, { venue, venueId, publishedWeek, staffMember }: Seeded) {
  const weekStart = addDays(publishedWeek, -7);
  await addShift(owner, venue, {
    staffMemberId: staffMember.id,
    date: weekStart,
    startTime: '12:00',
    endTime: '18:00',
  });
  await publishWeek(owner, { venueId, weekStart });
}

async function openWholeRota(page: Page, seeded: Seeded, owner: Owner) {
  const publishing = thisWeekPublished.get(seeded.venueId) ?? publishThisWeek(owner, seeded);
  thisWeekPublished.set(seeded.venueId, publishing);
  await publishing;
  await openStaffLink(page, seeded, owner);
  await page.getByRole('link', { name: 'See the whole Rota' }).click();
  await expect(page.getByRole('table', { name: 'Rota' })).toBeVisible();
}

async function openStaffLinkOn(userAgent: string, { page, seeded, owner }: StaffLinkVisit) {
  await page.addInitScript(
    (name) => Object.defineProperty(navigator, 'userAgent', { configurable: true, get: () => name }),
    userAgent,
  );
  await openStaffLink(page, seeded, owner);
  await expect(page.getByRole('button', { name: 'Install my Shifts' })).toBeVisible();
}

async function openInstallGuideOn(userAgent: string, visit: StaffLinkVisit) {
  await openStaffLinkOn(userAgent, visit);
  await visit.page.getByRole('button', { name: 'Install my Shifts' }).click();
  await expect(visit.page.getByRole('dialog', { name: 'Install my Shifts' })).toBeVisible();
}

const publicScreens: PhoneScreen[] = [
  { name: 'the landing page', open: (page) => openPath(page, '/') },
  { name: 'sign up', open: (page) => openPath(page, '/signup') },
  { name: 'log in', open: (page) => openPath(page, '/login') },
  { name: 'confirm your email', open: (page) => openPath(page, '/confirm-email') },
  { name: 'forgot password', open: (page) => openPath(page, '/forgot-password') },
  { name: 'an expired reset link', open: (page) => openPath(page, '/reset-password') },
  { name: 'choosing a new password', open: (page) => openPath(page, '/reset-password#token_hash=a-link') },
  { name: 'Privacy', open: (page) => openPath(page, '/privacy') },
  { name: 'help', open: (page) => openPath(page, '/help') },
  ...helpTasks.map((slug) => ({ name: `the ${slug} help page`, open: (page: Page) => openHelpTask(page, slug) })),
  {
    name: 'a page that does not exist',
    open: async (page) => {
      await page.goto('/no-such-page');
      await expect(page.getByRole('alert')).toBeVisible();
    },
  },
  { name: 'the Staff Link', open: openStaffLink },
  { name: 'the whole Rota on a Staff Link', open: openWholeRota },
  {
    name: 'Ask for cover',
    open: async (page, seeded, owner) => {
      await openStaffLink(page, seeded, owner);
      await page.getByRole('button', { name: /^Ask for cover for your Shift/ }).click();
      await expect(page.getByRole('dialog')).toBeVisible();
    },
  },
  {
    name: 'the Staff Link with Install my Shifts',
    open: (page, seeded, owner) => openStaffLinkOn('iPhone', { page, seeded, owner }),
  },
  {
    name: 'the iPhone guide to installing',
    open: (page, seeded, owner) => openInstallGuideOn('iPhone', { page, seeded, owner }),
  },
  {
    name: 'the Android guide to installing',
    open: (page, seeded, owner) => openInstallGuideOn('Android', { page, seeded, owner }),
  },
];

async function openViewerRota(page: Page, seeded: Seeded) {
  await page.goto(`/venues/${seeded.venueId}/rota/${seeded.publishedWeek}`);
  await expect(page.getByRole('table', { name: 'Rota' })).toBeVisible();
}

async function openViewerDaySheet(page: Page, seeded: Seeded) {
  await openViewerRota(page, seeded);
  const specialDay = formatLocalDate(addDays(seeded.publishedWeek, 1));
  await page.getByRole('button', { name: new RegExp(`^${specialDay}`) }).click();
  await expect(page.getByRole('dialog', { name: specialDay }).getByText(/harvest supper/)).toBeVisible();
}

describeOnPhones(
  { who: 'a visitor', signIn: () => Promise.resolve(), screens: publicScreens },
  {
    who: 'a Manager with Can view',
    signIn: async ({ page, seeded, owner, baseURL }) => {
      const manager = await signUpManager({ baseURL, venueId: seeded.venueId });
      const departmentPath = await firstDepartmentPath(owner, seeded.venueId);
      await giveManagerAccess(manager, required(departmentPath.split('/').at(-1), 'A Department has an id'), 'view');
      await logInAs(page, manager);
    },
    screens: [
      { name: 'the Rota', open: openViewerRota },
      { name: 'the day sheet', open: openViewerDaySheet },
    ],
  },
  {
    who: 'a Manager with no access',
    signIn: async ({ page, seeded, baseURL }) =>
      logInAs(page, await signUpManager({ baseURL, venueId: seeded.venueId })),
    screens: [{ name: 'waiting for access', open: (page) => openPath(page, '/ask-the-owner') }],
  },
  {
    who: 'a new Owner',
    signIn: async ({ page, baseURL }) => logInAs(page, await signUpOwner(baseURL)),
    screens: [{ name: 'creating a Venue', open: (page) => openPath(page, '/onboarding') }],
  },
  {
    who: 'an Owner on the free plan',
    signIn: async ({ page, baseURL }) => {
      const owner = await signUpOwner(baseURL);
      await createVenue(owner, { name: 'The Bell', timeZone: 'Europe/London' });
      await logInAs(page, owner);
    },
    screens: [
      {
        name: 'Upgrade to Pro',
        open: async (page) => {
          await page.getByRole('button', { name: 'Menu' }).click();
          await page.getByRole('menuitem', { name: 'Upgrade to Pro' }).click();
          await expect(page.getByRole('dialog', { name: 'Upgrade to Pro' })).toBeVisible();
        },
      },
    ],
  },
);
