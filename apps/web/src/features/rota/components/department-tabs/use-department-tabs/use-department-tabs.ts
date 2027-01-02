import { rotaStatus, type Rota } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useRouterState } from '@tanstack/react-router';
import {
  departmentsQuery,
  refreshingDepartmentsQuery,
} from '@/features/departments/queries/department-queries/department-queries';
import {
  refreshingRotaStatusesQuery,
  rotaStatusesQuery,
  type RotaRef,
} from '@/features/rota/queries/rota-queries/rota-queries';

interface UseDepartmentTabsArguments {
  rotaRef: RotaRef;
  status: Rota['status'];
  refreshing: boolean;
  archivedName: string | undefined;
}

export function useDepartmentTabs({ rotaRef, status, refreshing, archivedName }: UseDepartmentTabsArguments) {
  const { venueId, departmentId, weekStart } = rotaRef;
  const requestedDepartment = useRouterState({ select: ({ location }) => location.search.department });
  const { data: listed } = useSuspenseQuery(
    refreshing ? refreshingDepartmentsQuery(venueId) : departmentsQuery(venueId),
  );
  const { data: statuses } = useSuspenseQuery(
    refreshing ? refreshingRotaStatusesQuery({ venueId, weekStart }) : rotaStatusesQuery({ venueId, weekStart }),
  );
  const archived =
    archivedName && listed.every(({ id }) => id !== departmentId) ? [{ id: departmentId, name: archivedName }] : [];
  const statusOf = (id: string) =>
    archived.some((each) => each.id === id)
      ? status
      : (statuses.find((each) => each.departmentId === id)?.status ?? rotaStatus.draft);
  const departments = [...archived, ...listed];
  const chosenId = departments.some(({ id }) => id === requestedDepartment)
    ? String(requestedDepartment)
    : departmentId;
  return { departments, statusOf, chosenId };
}
