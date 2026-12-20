import { endpoint, type EndpointGroup } from '#src/contracts/endpoint.js';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import { addRoleContract } from '#src/routes/roles/add-role/add-role-contract.js';
import { addRoleController } from '#src/routes/roles/add-role/add-role-controller.js';
import { createAddRoleService } from '#src/routes/roles/add-role/add-role-service.js';
import { archiveRoleContract } from '#src/routes/roles/archive-role/archive-role-contract.js';
import { archiveRoleController } from '#src/routes/roles/archive-role/archive-role-controller.js';
import { createArchiveRoleService } from '#src/routes/roles/archive-role/archive-role-service.js';
import { listRolesContract } from '#src/routes/roles/list-roles/list-roles-contract.js';
import { listRolesController } from '#src/routes/roles/list-roles/list-roles-controller.js';
import { createListRolesService } from '#src/routes/roles/list-roles/list-roles-service.js';
import { mergeRoleContract } from '#src/routes/roles/merge-role/merge-role-contract.js';
import { mergeRoleController } from '#src/routes/roles/merge-role/merge-role-controller.js';
import { createMergeRoleService } from '#src/routes/roles/merge-role/merge-role-service.js';
import { moveRoleContract } from '#src/routes/roles/move-role/move-role-contract.js';
import { moveRoleController } from '#src/routes/roles/move-role/move-role-controller.js';
import { createMoveRoleService } from '#src/routes/roles/move-role/move-role-service.js';
import { renameRoleContract } from '#src/routes/roles/rename-role/rename-role-contract.js';
import { renameRoleController } from '#src/routes/roles/rename-role/rename-role-controller.js';
import { createRenameRoleService } from '#src/routes/roles/rename-role/rename-role-service.js';

type RoleEndpointsArguments = { db: Db; clock: Clock };

export function roleEndpoints({ db, clock }: RoleEndpointsArguments): EndpointGroup {
  return {
    tag: 'Roles',
    endpoints: [
      endpoint(listRolesContract, listRolesController(createListRolesService({ db }))),
      endpoint(addRoleContract, addRoleController(createAddRoleService({ db }))),
      endpoint(renameRoleContract, renameRoleController(createRenameRoleService({ db }))),
      endpoint(mergeRoleContract, mergeRoleController(createMergeRoleService({ db }))),
      endpoint(moveRoleContract, moveRoleController(createMoveRoleService({ db }))),
      endpoint(archiveRoleContract, archiveRoleController(createArchiveRoleService({ db, clock }))),
    ],
  };
}
