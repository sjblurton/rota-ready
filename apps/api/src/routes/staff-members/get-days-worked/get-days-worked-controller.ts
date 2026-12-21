import { handlerFor, reply } from '#src/contracts/endpoint.js';
import { getDaysWorkedContract } from './get-days-worked-contract.js';
import type { GetDaysWorkedService } from './get-days-worked-service.js';

export function getDaysWorkedController(getDaysWorked: GetDaysWorkedService) {
  return handlerFor(getDaysWorkedContract, async ({ venue, params }) => {
    const result = await getDaysWorked(venue, { id: params.staffMemberId, venueId: venue.id }, params.weekStart);
    return result.ok ? reply(result.daysWorked) : result;
  });
}
