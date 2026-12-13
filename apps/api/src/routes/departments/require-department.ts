import { apiErrorCode } from '@rota-ready/shared';
import { found, refuse } from '#src/lib/service-result.js';
import type { DepartmentService } from './department-service.js';

export type ArchivedDepartment = 'readable' | 'refused';

export async function departmentOfVenue(
  departments: DepartmentService,
  { venue, departmentId }: { venue: { id: string }; departmentId: string },
  { archived }: { archived: ArchivedDepartment },
) {
  const department = await departments.departmentOf(venue.id, departmentId);
  if (!department) return refuse(apiErrorCode.not_found);
  const { archivedAt, ...readable } = department;
  if (archivedAt && archived === 'refused') return refuse(apiErrorCode.not_found);
  return found({ department: readable });
}
