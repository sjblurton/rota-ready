import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from '@tanstack/react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeAll, describe, expect, it } from 'vitest';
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

async function render() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
  queryClient.setQueryData(staffLinkPageQuery(TOKEN).queryKey, {
    firstName: 'Sam',
    venueName: 'The Crown',
    timeZone: 'Europe/London',
    showsDepartments: false,
    today: '2026-12-23',
    wholeRota: WHOLE_ROTA,
    app: { id: SAM_ID, name: 'Crown', letters: 'C' },
    shifts: [],
    removedShifts: [],
  });
  queryClient.setQueryData(staffLinkRotaQuery(TOKEN, { departmentId: KITCHEN.id, weekStart: WEEK_START }).queryKey, {
    status: 'published',
    staff: [{ id: SAM_ID, name: 'Sam Jones', role: 'Chef' }],
    shifts: [
      {
        id: 'a1a1a1a1-6a3c-4d39-9a4e-0c8f3b1d2e5a',
        staffMemberId: SAM_ID,
        startsAt: '2026-12-21T09:00:00.000Z',
        endsAt: '2026-12-21T17:00:00.000Z',
        untilClose: false,
        role: 'Chef',
      },
    ],
    closedDates: [],
    bankHolidays: [{ date: '2026-12-25', title: 'Christmas Day' }],
  });
  const router = createRouter({
    routeTree: createRootRoute({ component: () => <WholeRota token={TOKEN} wholeRota={WHOLE_ROTA} search={{}} /> }),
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

  beforeAll(async () => {
    html = await render();
  });

  it('names it above the Rota', () => {
    expect(html).toMatch(/Fri 25: Christmas Day[\s\S]*<table/);
  });
});
