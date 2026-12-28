import { handlerFor, reply } from '#src/contracts/endpoint.js';
import { getDepartmentDaysWorkedContract } from './get-department-days-worked-contract.js';
import type { GetDepartmentDaysWorkedService } from './get-department-days-worked-service.js';

export function getDepartmentDaysWorkedController(getDepartmentDaysWorked: GetDepartmentDaysWorkedService) {
  return handlerFor(getDepartmentDaysWorkedContract, async ({ venue, department, role, userId, params }) => {
    const result = await getDepartmentDaysWorked(venue, {
      department,
      staffMemberId: params.staffMemberId,
      weekStart: params.weekStart,
      asked: { role, userId },
    });
    return result.ok ? reply(result.daysWorked) : result;
  });
}
