import {
  managerListSchema,
  type DepartmentAccessChoice,
  type Manager,
  departmentAccessChoice,
} from '@rota-ready/shared';
import { queryOptions } from '@tanstack/react-query';
import { apiGet } from '@/lib/api/api';

function managersPath(venueId: string) {
  return `/api/venues/${venueId}/managers`;
}

export type ManagerRef = { venueId: string; managerId: string };

export function managerPath({ venueId, managerId }: ManagerRef) {
  return `${managersPath(venueId)}/${managerId}`;
}

export function managersQuery(venueId: string) {
  return queryOptions({
    queryKey: ['venues', venueId, 'managers'],
    queryFn: () => apiGet(managersPath(venueId), managerListSchema),
    staleTime: 'static',
  });
}

type WithAccessArguments = { departmentId: string; level: DepartmentAccessChoice };

export function withAccess(managers: Manager[], managerId: string, { departmentId, level }: WithAccessArguments) {
  return managers.map((manager) => {
    if (manager.id !== managerId) {
      return manager;
    }
    const others = manager.access.filter((access) => access.departmentId !== departmentId);
    return {
      ...manager,
      access: level === departmentAccessChoice.none ? others : [...others, { departmentId, level }],
    };
  });
}

export function withoutManager(managers: Manager[], managerId: string) {
  return managers.filter((manager) => manager.id !== managerId);
}
