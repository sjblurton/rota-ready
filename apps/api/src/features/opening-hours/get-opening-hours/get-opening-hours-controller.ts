import { handlerFor, reply } from '#src/contracts/endpoint.js';
import { getOpeningHoursContract } from './get-opening-hours-contract.js';
import type { GetOpeningHoursService } from './get-opening-hours-service.js';

export function getOpeningHoursController(getOpeningHours: GetOpeningHoursService) {
  return handlerFor(getOpeningHoursContract, async ({ department }) => reply(await getOpeningHours(department)));
}
