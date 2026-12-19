import { describe, expect, it } from 'vitest';
import { refreshingDepartmentsQuery } from '@/features/departments/queries/department-queries/department-queries';
import {
  publishedRotaQuery,
  refreshingPublishedRotaQuery,
  refreshingRotaStatusesQuery,
  type RotaRef,
} from './rota-queries';

const rotaRef: RotaRef = {
  venueId: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a',
  departmentId: '7c0e1c5a-3d1f-4a43-8d0b-5a1d5b2f9e11',
  weekStart: '2027-01-04',
};

describe('when a Manager reads a Week, whether it is a Draft or Published', () => {
  it('asks for the Rota again every 30 seconds, and again on returning to the tab after 2 seconds', () => {
    const { refetchInterval, staleTime } = refreshingPublishedRotaQuery(rotaRef);
    expect([refetchInterval, staleTime]).toEqual([30_000, 2_000]);
  });

  it("asks for the Department tabs' statuses on the same schedule", () => {
    const { refetchInterval, staleTime } = refreshingRotaStatusesQuery({
      venueId: rotaRef.venueId,
      weekStart: rotaRef.weekStart,
    });
    expect([refetchInterval, staleTime]).toEqual([30_000, 2_000]);
  });

  it("asks for the Manager's Departments on the same schedule", () => {
    const { refetchInterval, staleTime } = refreshingDepartmentsQuery(rotaRef.venueId);
    expect([refetchInterval, staleTime]).toEqual([30_000, 2_000]);
  });

  it("makes the page's first load fail on its first attempt, as the Owner's does", () => {
    expect(publishedRotaQuery(rotaRef).retry).toBeUndefined();
  });
});
