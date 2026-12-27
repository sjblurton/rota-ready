import { QueryClient } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { recentShiftTimesQuery } from '@/features/rota/queries/recent-shift-times-queries/recent-shift-times-queries';
import { refetchRotaAfterShiftsChange, type RotaRef } from './rota-queries';

vi.mock('@/lib/supabase/supabase', () => ({ accessToken: () => Promise.resolve('token') }));

const rotaRef: RotaRef = {
  venueId: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a',
  departmentId: '7c0e1c5a-3d1f-4a43-8d0b-5a1d5b2f9e11',
  weekStart: '2027-01-04',
};
const { queryKey } = recentShiftTimesQuery({ ...rotaRef, staffMemberId: '9b2f7a8e-1c4d-4e65-9f0a-3b6d8c2e4a10' });

describe('when Shifts change while a Staff Member’s recent times are cached', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.stubGlobal('fetch', () => new Promise(() => undefined));
    queryClient = new QueryClient();
    queryClient.setQueryData(queryKey, { own: true, times: [], closingStartTime: null });
    refetchRotaAfterShiftsChange(queryClient, rotaRef);
  });

  it('marks them out of date, so they are asked for again', () => {
    expect(queryClient.getQueryState(queryKey)?.isInvalidated).toBe(true);
  });
});
