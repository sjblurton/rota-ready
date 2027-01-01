import { QueryClient } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { departmentsQuery } from '@/features/departments/queries/department-queries/department-queries';
import { rolesQuery } from '@/features/staff-members/queries/role-queries/role-queries';
import { isApiDown } from '@/lib/api/api';
import { landingForVenue } from './venue-landing';

vi.mock('@/lib/supabase/supabase', () => ({ accessToken: () => Promise.resolve('token') }));

const venueId = '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a';
const manager = { id: venueId, memberRole: 'manager' } as const;
const floor = { id: '7c0e1c5a-3d1f-4a43-8d0b-5a1d5b2f9e11', name: 'Floor', closeDownMinutes: 60 };
const managedVenue = {
  id: venueId,
  name: 'The Crown',
  timeZone: 'Europe/London',
  plan: 'pro',
  canDraftRota: false,
  memberRole: 'manager',
};

type Answer = () => Response | Promise<Response>;

function answerDepartmentsWith(answer: Answer) {
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) =>
      url.endsWith('/api/venues') ? Promise.resolve(Response.json([managedVenue])) : Promise.resolve(answer()),
    ),
  );
}

let queryClient: QueryClient;

beforeEach(() => {
  queryClient = new QueryClient();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('when a Manager logs in', () => {
  describe('and a Department is listed', () => {
    beforeEach(() => answerDepartmentsWith(() => Response.json([floor])));

    it('lands on the Rota', async () => {
      expect(await landingForVenue(queryClient, manager)).toEqual({
        to: '/venues/$venueId/rota',
        params: { venueId },
      });
    });
  });

  describe('and the Departments answer not_found', () => {
    beforeEach(() => answerDepartmentsWith(() => Response.json({ code: 'not_found' }, { status: 404 })));

    it('lands on the waiting page', async () => {
      expect(await landingForVenue(queryClient, manager)).toEqual({ to: '/ask-the-owner' });
    });
  });

  describe('and the network fails', () => {
    beforeEach(() =>
      vi.stubGlobal(
        'fetch',
        vi.fn(() => Promise.reject(new TypeError('Failed to fetch'))),
      ),
    );

    it('reaches the load error instead of the waiting page', async () => {
      const landing = await landingForVenue(queryClient, manager).catch((error: unknown) => error);
      expect(isApiDown(landing)).toBe(true);
    });
  });
});

describe('when a Manager who had no Departments is given one', () => {
  beforeEach(() => {
    queryClient.setQueryData(departmentsQuery(venueId).queryKey, []);
    answerDepartmentsWith(() => Response.json([floor]));
  });

  it('lands on the Rota, not on the empty list it remembered', async () => {
    expect(await landingForVenue(queryClient, manager)).toEqual({ to: '/venues/$venueId/rota', params: { venueId } });
  });
});

describe('when a Manager who could only view a Department is given Can edit and lands again', () => {
  const waiter = { id: '3f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', name: 'Waiter', departmentId: floor.id };

  beforeEach(async () => {
    queryClient.setQueryData(departmentsQuery(venueId).queryKey, [{ ...floor, canEdit: false }]);
    queryClient.setQueryData(rolesQuery(venueId).queryKey, []);
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) => {
        if (url.endsWith('/roles')) {
          return Promise.resolve(Response.json([waiter]));
        }
        const answer = url.endsWith('/departments') ? [{ ...floor, canEdit: true }] : [];
        return Promise.resolve(Response.json(answer));
      }),
    );
    await landingForVenue(queryClient, manager);
  });

  it('fetches the Roles of that Department', () => {
    expect(queryClient.getQueryData(rolesQuery(venueId).queryKey)).toEqual([waiter]);
  });
});
