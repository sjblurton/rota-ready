import { handlerFor } from '#src/contracts/endpoint.js';
import { getShortfallsContract } from './get-shortfalls-contract.js';
import type { GetShortfallsService } from './get-shortfalls-service.js';

export function getShortfallsController(getShortfalls: GetShortfallsService) {
  return {
    inDepartment: handlerFor(getShortfallsContract, ({ venue, department, params }) =>
      getShortfalls(venue, department, params.weekStart),
    ),
  };
}
