import { handlerFor } from '#src/contracts/endpoint.js';
import { removeManagerContract } from './remove-manager-contract.js';
import type { RemoveManagerService } from './remove-manager-service.js';

export function removeManagerController(removeManager: RemoveManagerService) {
  return handlerFor(removeManagerContract, ({ venue, params }) =>
    removeManager({ venueId: venue.id, managerId: params.managerId }),
  );
}
