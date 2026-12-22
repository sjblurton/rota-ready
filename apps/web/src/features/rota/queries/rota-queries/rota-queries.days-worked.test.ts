import { rotaSchema, rotaStatus, type Shift } from '@rota-ready/shared';
import { QueryClient } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { daysWorkedQuery } from '@/features/rota/queries/days-worked-queries/days-worked-queries';
import {
  addRowToRota,
  addShiftToRota,
  removeRowFromRota,
  removeShiftFromRota,
  replaceShiftInRota,
  rotaQuery,
  type RotaRef,
} from './rota-queries';

vi.mock('@/lib/supabase/supabase', () => ({ accessToken: () => Promise.resolve('token') }));

const rotaRef: RotaRef = {
  venueId: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a',
  departmentId: '7c0e1c5a-3d1f-4a43-8d0b-5a1d5b2f9e11',
  weekStart: '2027-01-04',
};
const samId = '9b2f7a8e-1c4d-4e65-9f0a-3b6d8c2e4a10';
const shift = {
  id: '00000000-0000-4000-8000-000000000001',
  staffMemberId: samId,
  departmentId: rotaRef.departmentId,
} as unknown as Shift;

const daysWorked = daysWorkedQuery({ venueId: rotaRef.venueId, staffMemberId: samId, weekStart: rotaRef.weekStart });

function emptyRota() {
  return rotaSchema.parse({
    weekStart: rotaRef.weekStart,
    status: rotaStatus.published,
    rows: [{ staffMemberId: samId }],
    shifts: [],
    removedShifts: [],
    closedDates: [],
    bankHolidays: [],
    restWarnings: [],
    maximumHoursWarnings: [],
    unavailableWarnings: [],
    unavailable: { dates: [], everyWeek: [] },
    closes: [],
  });
}

describe('when the Owner changes the Rota while a Staff Member’s days worked are cached', () => {
  let queryClient: QueryClient;

  function daysWorkedAreStale() {
    return queryClient.getQueryState(daysWorked.queryKey)?.isInvalidated;
  }

  beforeEach(() => {
    queryClient = new QueryClient();
    queryClient.setQueryData(rotaQuery(rotaRef).queryKey, emptyRota());
    queryClient.setQueryData(daysWorked.queryKey, {
      weekends: [],
      lastWeekendDays: { worked: 0, recorded: 0 },
      bigDays: [],
    });
  });

  it.each([
    ['adds a Shift', () => addShiftToRota(queryClient, rotaRef, shift)],
    ['edits a Shift', () => replaceShiftInRota(queryClient, rotaRef, shift)],
    ['deletes a Shift', () => removeShiftFromRota(queryClient, rotaRef, shift.id)],
    ['adds a row', () => addRowToRota(queryClient, rotaRef, samId)],
    ['removes a row', () => removeRowFromRota(queryClient, rotaRef, samId)],
  ])('marks them stale when the Owner %s', (_, change) => {
    change();
    expect(daysWorkedAreStale()).toBe(true);
  });
});
