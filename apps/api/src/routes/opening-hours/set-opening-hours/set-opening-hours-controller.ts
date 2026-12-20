import { apiErrorCode, feature, planIncludes } from '@rota-ready/shared';
import { handlerFor, reply } from '#src/contracts/endpoint.js';
import { refuse } from '#src/lib/service-result.js';
import { setOpeningHoursContract } from './set-opening-hours-contract.js';
import type { SetOpeningHoursService } from './set-opening-hours-service.js';

export function setOpeningHoursController(setOpeningHours: SetOpeningHoursService) {
  return handlerFor(setOpeningHoursContract, async ({ venue, department, body }) => {
    if (body.shiftNeeds && !planIncludes(venue.plan, feature.shift_needs)) {
      return refuse(apiErrorCode.not_in_plan);
    }
    const result = await setOpeningHours(department, body);
    return result.ok ? reply(result.openingHours) : result;
  });
}
