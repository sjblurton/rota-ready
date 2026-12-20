import { apiErrorCode, feature, planIncludes } from '@rota-ready/shared';
import type { Venue } from '#src/generated/prisma/client.js';
import { refuse } from '#src/lib/service-result.js';
import { departmentOfVenue, type ArchivedDepartment } from '#src/modules/departments/require-department.js';
import type { DepartmentService } from '#src/modules/departments/department-service.js';

type DepartmentIfPlanHasShiftNeedsArguments = { venue: Venue; departmentId: string };

export function departmentIfPlanHasShiftNeeds(
  departments: DepartmentService,
  { venue, departmentId }: DepartmentIfPlanHasShiftNeedsArguments,
  { archived }: { archived: ArchivedDepartment },
) {
  if (!planIncludes(venue.plan, feature.shift_needs)) {
    return Promise.resolve(refuse(apiErrorCode.not_in_plan));
  }
  return departmentOfVenue(departments, { venueId: venue.id, departmentId }, { archived });
}
