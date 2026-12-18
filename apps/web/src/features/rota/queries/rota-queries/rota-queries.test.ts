import { rotaStatus, type Rota, type Shift } from '@rota-ready/shared';
import { QueryClient } from '@tanstack/react-query';
import { beforeEach, describe, expect, it } from 'vitest';
import { addShiftToRota, rotaQuery, type RotaRef } from './rota-queries';

const rotaRef: RotaRef = { venueId: 'venue-1', departmentId: 'department-1', weekStart: '2027-01-04' };

function rotaWith(shifts: Shift[], status: Rota['status']): Rota {
  return {
    status,
    rows: [{ staffMemberId: 'staff-1' }],
    shifts,
    removedShifts: [],
    closedDates: [],
    bankHolidays: [],
    restWarnings: [],
    maximumHoursWarnings: [],
    unavailableWarnings: [],
    unavailable: [],
    closes: [],
  } as unknown as Rota;
}

const newShift = { id: 'shift-1', staffMemberId: 'staff-1', departmentId: rotaRef.departmentId } as unknown as Shift;

describe('when a refetch of the Published Rota is in flight as the Owner adds a Shift', () => {
  let queryClient: QueryClient;
  let finishRefetch: (rota: Rota) => void;

  beforeEach(async () => {
    queryClient = new QueryClient();
    queryClient.setQueryData(rotaQuery(rotaRef).queryKey, rotaWith([], rotaStatus.published));
    const refetch = new Promise<Rota>((resolve) => (finishRefetch = resolve));
    const fetching = queryClient.query({
      queryKey: rotaQuery(rotaRef).queryKey,
      queryFn: () => refetch,
      staleTime: 0,
    });
    addShiftToRota(queryClient, rotaRef, newShift);
    finishRefetch(rotaWith([], rotaStatus.published));
    await fetching.catch(() => undefined);
  });

  it('keeps the added Shift when the older answer arrives', () => {
    expect(queryClient.getQueryData(rotaQuery(rotaRef).queryKey)?.shifts).toEqual([newShift]);
  });
});
