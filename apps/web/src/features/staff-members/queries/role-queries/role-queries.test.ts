import { QueryClient } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { recentShiftTimesQuery } from '@/features/rota/queries/recent-shift-times-queries/recent-shift-times-queries';
import { replaceRoleEverywhere, rolesQuery } from './role-queries';

vi.mock('@/lib/supabase/supabase', () => ({ accessToken: () => Promise.resolve('token') }));

const venueId = '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a';
const departmentId = '7c0e1c5a-3d1f-4a43-8d0b-5a1d5b2f9e11';
const chef = { id: '5d9c7e1b-3a4f-4c28-b7d6-1e0f9a8b7c6d', name: 'Chef', departmentId };
const cook = { ...chef, name: 'Cook' };
const recentTimes = recentShiftTimesQuery({
  venueId,
  departmentId,
  staffMemberId: '9b2f7a8e-1c4d-4e65-9f0a-3b6d8c2e4a10',
});
const offered = { own: true, times: [{ startTime: '10:00', endTime: '18:00' }], closingStartTime: '15:00' };

describe('when the Owner renames a Role after opening Add a Shift', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    queryClient = new QueryClient();
    queryClient.setQueryData(rolesQuery(venueId).queryKey, [chef]);
    queryClient.setQueryData(recentTimes.queryKey, offered);
    replaceRoleEverywhere(queryClient, { venueId, replacedId: chef.id, replacement: cook });
  });

  it('renames it and leaves the recent times as they were', () => {
    expect([
      queryClient.getQueryData(rolesQuery(venueId).queryKey),
      queryClient.getQueryData(recentTimes.queryKey),
    ]).toEqual([[cook], offered]);
  });
});
