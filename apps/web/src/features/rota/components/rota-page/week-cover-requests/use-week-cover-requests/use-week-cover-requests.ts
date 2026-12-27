import { rotaStatus, shiftFormValues, formatLocalDate, type Shift } from '@rota-ready/shared';
import { useQueries, useSuspenseQuery } from '@tanstack/react-query';
import { departmentsQuery } from '@/features/departments/queries/department-queries/department-queries';
import {
  pollingRotaQuery,
  refreshingRotaStatusesQuery,
  type RotaRef,
} from '@/features/rota/queries/rota-queries/rota-queries';
import { staffMembersQuery } from '@/features/staff-members/queries/staff-member-queries/staff-member-queries';
import { venueQuery } from '@/features/venues/queries/venue-queries/venue-queries';

export interface CoverRequestLine {
  departmentId: string;
  department: string | undefined;
  shiftId: string;
  name: string | undefined;
  day: string;
}

function usePublishedDepartments({ venueId, weekStart }: RotaRef) {
  const { data: departments } = useSuspenseQuery(departmentsQuery(venueId));
  const { data: statuses } = useSuspenseQuery(refreshingRotaStatusesQuery({ venueId, weekStart }));
  const published = departments.filter(({ id }) =>
    statuses.some((each) => each.departmentId === id && each.status === rotaStatus.published),
  );
  return { published, hasSeveral: departments.length > 1 };
}

function useShiftsNeedingCover(rotaRef: RotaRef) {
  const { published, hasSeveral } = usePublishedDepartments(rotaRef);
  const rotas = useQueries({
    queries: published.map(({ id }) => pollingRotaQuery({ ...rotaRef, departmentId: id })),
  });
  return published
    .flatMap((department, index) => {
      const shifts: Shift[] = rotas[index]?.data?.shifts ?? [];
      return shifts
        .filter((shift) => shift.coverRequest)
        .map((shift) => ({ shift, departmentId: department.id, department: hasSeveral ? department.name : undefined }));
    })
    .toSorted((first, second) => first.shift.startsAt.localeCompare(second.shift.startsAt));
}

export function useWeekCoverRequests(rotaRef: RotaRef): CoverRequestLine[] {
  const { data: staffMembers } = useSuspenseQuery(staffMembersQuery(rotaRef.venueId));
  const { data: venue } = useSuspenseQuery(venueQuery(rotaRef.venueId));
  return useShiftsNeedingCover(rotaRef).map(({ shift, departmentId, department }) => ({
    departmentId,
    department,
    shiftId: shift.id,
    name: staffMembers.find(({ id }) => id === shift.staffMemberId)?.name,
    day: formatLocalDate(shiftFormValues({ shift, timeZone: venue.timeZone }).date),
  }));
}
