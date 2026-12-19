import { handlerFor } from '#src/contracts/endpoint.js';
import { removeRowContract } from './remove-row-contract.js';
import type { RemoveRowService } from './remove-row-service.js';

export function removeRowController(removeRow: RemoveRowService) {
  return {
    inDepartment: handlerFor(removeRowContract, ({ venue, userId, department, params }) =>
      removeRow({ venue, userId, department, weekStart: params.weekStart, staffMemberId: params.staffMemberId }),
    ),
  };
}
