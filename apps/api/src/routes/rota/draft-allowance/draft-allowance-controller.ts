import { handlerFor } from '#src/contracts/endpoint.js';
import { draftAllowanceContract } from './draft-allowance-contract.js';
import type { DraftAllowanceService } from './draft-allowance-service.js';

export function draftAllowanceController(draftAllowance: DraftAllowanceService) {
  return {
    inDepartment: handlerFor(draftAllowanceContract, ({ venue, department, params }) =>
      draftAllowance(venue, department, params.weekStart),
    ),
  };
}
