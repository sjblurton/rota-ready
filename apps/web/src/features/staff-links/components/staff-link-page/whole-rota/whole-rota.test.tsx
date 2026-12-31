import { rotaStatus, staffLinkPageSchema } from '@rota-ready/shared';
import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from '@tanstack/react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it } from 'vitest';
import '@/i18n/i18n';
import {
  staffLinkPageQuery,
  staffLinkRotaQuery,
} from '@/features/staff-links/queries/staff-link-queries/staff-link-queries';
import { WholeRota } from './whole-rota';

const TOKEN = 'sams-link';
const SAM_ID = '3f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a';
const KITCHEN = { id: '5f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', name: 'Kitchen' };
const WEEK_START = '2026-12-21';
const WHOLE_ROTA = {
  departmentId: KITCHEN.id,
  departmentName: KITCHEN.name,
  departments: [KITCHEN],
  weekStart: WEEK_START,
};

const MONDAY_SHIFT = {
  id: 'a1a1a1a1-6a3c-4d39-9a4e-0c8f3b1d2e5a',
  staffMemberId: SAM_ID,
  startsAt: '2026-12-21T09:00:00.000Z',
  endsAt: '2026-12-21T17:00:00.000Z',
  untilClose: false,
  role: 'Chef',
};

type RenderArguments = { wholeRota: object; shifts?: (typeof MONDAY_SHIFT)[] };

async function render({ wholeRota, shifts = [MONDAY_SHIFT] }: RenderArguments) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
  const page = staffLinkPageSchema.parse({
    firstName: 'Sam',
    venueName: 'The Crown',
    timeZone: 'Europe/London',
    showsDepartments: true,
    today: '2026-12-23',
    wholeRota,
    app: { id: SAM_ID, name: 'Crown', letters: 'C' },
    shifts: [],
    removedShifts: [],
  });
  queryClient.setQueryData(staffLinkPageQuery(TOKEN).queryKey, page);
  queryClient.setQueryData(staffLinkRotaQuery(TOKEN, { departmentId: KITCHEN.id, weekStart: WEEK_START }).queryKey, {
    status: rotaStatus.published,
    staff: [{ id: SAM_ID, name: 'Sam Jones', role: 'Chef' }],
    shifts,
    closedDates: [],
    bankHolidays: [{ date: '2026-12-25', title: 'Christmas Day' }],
  });
  const router = createRouter({
    routeTree: createRootRoute({ component: () => <WholeRota token={TOKEN} search={{}} /> }),
    history: createMemoryHistory({ initialEntries: ['/'] }),
  });
  await router.load();
  return renderToStaticMarkup(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

describe('when the Week of the whole Rota holds a Bank Holiday', () => {
  let html = '';

  beforeEach(async () => {
    html = await render({ wholeRota: WHOLE_ROTA });
  });

  it('names it above the Rota', () => {
    expect(html).toMatch(/Fri 25: Christmas Day[\s\S]*<table/);
  });
});

describe('when an older API sends no list of Departments', () => {
  let html = '';

  beforeEach(async () => {
    const { departmentId, departmentName, weekStart } = WHOLE_ROTA;
    html = await render({ wholeRota: { departmentId, departmentName, weekStart } });
  });

  it('names the Department', () => {
    expect(html).toContain('>Kitchen</p>');
  });

  it('offers no Department choice', () => {
    expect(html).not.toContain('<select');
  });
});

describe('when nobody has a Shift in the Week', () => {
  let html = '';

  beforeEach(async () => {
    html = await render({ wholeRota: WHOLE_ROTA, shifts: [] });
  });

  it('names the Week', () => {
    expect(html).toContain('Nobody is working from 21 to 27 Dec.');
  });
});
