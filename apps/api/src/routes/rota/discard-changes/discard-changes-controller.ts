import { handlerFor } from '#src/contracts/endpoint.js';
import { discardChangesContract } from './discard-changes-contract.js';
import type { DiscardChangesService } from './discard-changes-service.js';

export function discardChangesController(discardChanges: DiscardChangesService) {
  return {
    inDepartment: handlerFor(discardChangesContract, ({ venue, userId, department, params, body }) =>
      discardChanges({ venue, userId, department, weekStart: params.weekStart, seen: body.seen }),
    ),
  };
}
