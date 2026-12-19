import { endpoint, type EndpointGroup } from '#src/contracts/endpoint.js';
import type { Db } from '#src/lib/db.js';
import { listManagersContract } from '#src/routes/managers/list-managers/list-managers-contract.js';
import { listManagersController } from '#src/routes/managers/list-managers/list-managers-controller.js';
import { createListManagersService } from '#src/routes/managers/list-managers/list-managers-service.js';
import { removeManagerContract } from '#src/routes/managers/remove-manager/remove-manager-contract.js';
import { removeManagerController } from '#src/routes/managers/remove-manager/remove-manager-controller.js';
import { createRemoveManagerService } from '#src/routes/managers/remove-manager/remove-manager-service.js';
import { setManagerAccessContract } from '#src/routes/managers/set-manager-access/set-manager-access-contract.js';
import { setManagerAccessController } from '#src/routes/managers/set-manager-access/set-manager-access-controller.js';
import { createSetManagerAccessService } from '#src/routes/managers/set-manager-access/set-manager-access-service.js';

export function managerEndpoints({ db }: { db: Db }): EndpointGroup {
  return {
    tag: 'Managers',
    endpoints: [
      endpoint(listManagersContract, listManagersController(createListManagersService({ db }))),
      endpoint(setManagerAccessContract, setManagerAccessController(createSetManagerAccessService({ db }))),
      endpoint(removeManagerContract, removeManagerController(createRemoveManagerService({ db }))),
    ],
  };
}
