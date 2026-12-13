import { handlerFor, reply } from '#src/contracts/endpoint.js';
import { departmentOfVenue } from '#src/features/departments/require-department.js';
import type { DepartmentService } from '#src/features/departments/department-service.js';
import { getOpeningHoursContract } from './get-opening-hours-contract.js';
import type { GetOpeningHoursService } from './get-opening-hours-service.js';

export function getOpeningHoursController(getOpeningHours: GetOpeningHoursService, departments: DepartmentService) {
  return handlerFor(getOpeningHoursContract, async ({ venue, params }) => {
    const found = await departmentOfVenue(
      departments,
      { venue, departmentId: params.departmentId },
      { archived: 'readable' },
    );
    return found.ok ? reply(await getOpeningHours(found.department)) : found;
  });
}
