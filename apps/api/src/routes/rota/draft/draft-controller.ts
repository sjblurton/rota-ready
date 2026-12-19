import { handlerFor } from '#src/contracts/endpoint.js';
import { draftContract } from './draft-contract.js';
import type { DraftService } from './draft-service.js';

export function draftController(draft: DraftService) {
  return {
    inDepartment: handlerFor(draftContract, ({ venue, userId, department, params, body }) =>
      draft({ venue, userId, department, weekStart: params.weekStart, request: body }),
    ),
  };
}
