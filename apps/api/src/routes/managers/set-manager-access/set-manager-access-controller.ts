import { handlerFor } from '#src/contracts/endpoint.js';
import { setManagerAccessContract } from './set-manager-access-contract.js';
import type { SetManagerAccessService } from './set-manager-access-service.js';

export function setManagerAccessController(setManagerAccess: SetManagerAccessService) {
  return handlerFor(setManagerAccessContract, ({ venue, params, body }) =>
    setManagerAccess({ venue, managerId: params.managerId, departmentId: params.departmentId }, body),
  );
}
