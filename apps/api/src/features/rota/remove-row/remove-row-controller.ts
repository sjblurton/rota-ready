import { handlerFor } from '#src/contracts/endpoint.js';
import { removeRowContract } from './remove-row-contract.js';
import type { RemoveRowService } from './remove-row-service.js';

export function removeRowController(removeRow: RemoveRowService) {
  return {
    inDepartment: handlerFor(removeRowContract, ({ venue, department, params }) =>
      removeRow(venue, department, params.weekStart, params.staffMemberId),
    ),
  };
}
