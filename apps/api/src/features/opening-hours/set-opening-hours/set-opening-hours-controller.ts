import { apiErrorCode, feature, planIncludes } from '@rota-ready/shared';
import { handlerFor, reply } from '#src/contracts/endpoint.js';
import { refuse } from '#src/lib/service-result.js';
import { departmentOfVenue } from '#src/features/departments/require-department.js';
import type { DepartmentService } from '#src/features/departments/department-service.js';
import { setOpeningHoursContract } from './set-opening-hours-contract.js';
import type { SetOpeningHoursService } from './set-opening-hours-service.js';

export function setOpeningHoursController(setOpeningHours: SetOpeningHoursService, departments: DepartmentService) {
  return handlerFor(setOpeningHoursContract, async ({ venue, params, body }) => {
    const found = await departmentOfVenue(
      departments,
      { venue, departmentId: params.departmentId },
      { archived: 'refused' },
    );
    if (!found.ok) return found;
    if (body.shiftNeeds && !planIncludes(venue.plan, feature.shift_needs)) return refuse(apiErrorCode.not_in_plan);
    const result = await setOpeningHours(found.department, body);
    return result.ok ? reply(result.openingHours) : result;
  });
}
