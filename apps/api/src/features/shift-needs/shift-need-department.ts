import { apiErrorCode, feature, planIncludes } from '@rota-ready/shared';
import type { Venue } from '#src/generated/prisma/client.js';
import { refuse } from '#src/lib/service-result.js';
import { departmentOfVenue, type ArchivedDepartment } from '#src/features/departments/require-department.js';
import type { DepartmentService } from '#src/features/departments/department-service.js';

export function departmentIfPlanHasShiftNeeds(
  departments: DepartmentService,
  { venue, departmentId }: { venue: Venue; departmentId: string },
  { archived }: { archived: ArchivedDepartment },
) {
  if (!planIncludes(venue.plan, feature.shift_needs)) return Promise.resolve(refuse(apiErrorCode.not_in_plan));
  return departmentOfVenue(departments, { venue, departmentId }, { archived });
}
