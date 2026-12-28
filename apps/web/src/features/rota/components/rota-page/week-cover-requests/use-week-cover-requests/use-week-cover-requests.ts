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
import { useFetchUnknownAgain } from './use-fetch-unknown-again/use-fetch-unknown-again';

export interface CoverRequestLine {
  departmentId: string;
  department: string | undefined;
  shiftId: string;
  name: string;
  day: string;
}

function usePublishedDepartments({ venueId, weekStart }: RotaRef) {
  const { data: departments } = useSuspenseQuery(departmentsQuery(venueId));
  const { data: statuses } = useSuspenseQuery(refreshingRotaStatusesQuery({ venueId, weekStart }));
  const published = departments.filter(({ id }) =>
    statuses.some((each) => each.departmentId === id && each.status === rotaStatus.published),
  );
  const unknownDepartmentIds = statuses
    .filter(({ departmentId }) => departments.every(({ id }) => id !== departmentId))
    .map(({ departmentId }) => departmentId);
  return { published, hasSeveral: departments.length > 1, unknownDepartmentIds };
}

function useShiftsNeedingCover(rotaRef: RotaRef) {
  const { published, hasSeveral, unknownDepartmentIds } = usePublishedDepartments(rotaRef);
  const rotas = useQueries({
    queries: published.map(({ id }) => pollingRotaQuery({ ...rotaRef, departmentId: id })),
  });
  const isFirstLoad = rotas.some(({ isPending, failureCount }) => isPending && failureCount === 0);
  const shiftsNeedingCover = published
    .flatMap((department, index) => {
      const shifts: Shift[] = rotas[index]?.data?.shifts ?? [];
      return shifts
        .filter((shift) => shift.coverRequest)
        .map((shift) => ({ shift, departmentId: department.id, department: hasSeveral ? department.name : undefined }));
    })
    .toSorted((first, second) => first.shift.startsAt.localeCompare(second.shift.startsAt));
  return { shiftsNeedingCover, isFirstLoad, unknownDepartmentIds };
}

export function useWeekCoverRequests(rotaRef: RotaRef) {
  const { data: staffMembers } = useSuspenseQuery(staffMembersQuery(rotaRef.venueId));
  const { data: venue } = useSuspenseQuery(venueQuery(rotaRef.venueId));
  const { shiftsNeedingCover, isFirstLoad, unknownDepartmentIds } = useShiftsNeedingCover(rotaRef);
  const names = new Map(staffMembers.map(({ id, name }) => [id, name]));
  useFetchUnknownAgain({
    venueId: rotaRef.venueId,
    staffMemberIds: shiftsNeedingCover.map(({ shift }) => shift.staffMemberId).filter((id) => !names.has(id)),
    departmentIds: unknownDepartmentIds,
  });
  const requests: CoverRequestLine[] = shiftsNeedingCover.flatMap(({ shift, departmentId, department }) => {
    const name = names.get(shift.staffMemberId);
    if (name === undefined) {
      return [];
    }
    const day = formatLocalDate(shiftFormValues({ shift, timeZone: venue.timeZone }).date);
    return [{ departmentId, department, shiftId: shift.id, name, day }];
  });
  return { requests, isFirstLoad };
}
