import { handlerFor, reply } from '#src/contracts/endpoint.js';
import { getDaysWorkedContract } from './get-days-worked-contract.js';
import type { GetDaysWorkedService } from './get-days-worked-service.js';

export function getDaysWorkedController(getDaysWorked: GetDaysWorkedService) {
  return handlerFor(getDaysWorkedContract, async ({ venue, department, role, userId, params }) => {
    const result = await getDaysWorked(venue, {
      department,
      staffMemberId: params.staffMemberId,
      weekStart: params.weekStart,
      asked: { role, userId },
    });
    return result.ok ? reply(result.daysWorked) : result;
  });
}
