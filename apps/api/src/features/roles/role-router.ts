import { Router } from 'express';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import { addRoleController } from '#src/features/roles/add-role/add-role-controller.js';
import { createAddRoleService } from '#src/features/roles/add-role/add-role-service.js';
import { archiveRoleController } from '#src/features/roles/archive-role/archive-role-controller.js';
import { createArchiveRoleService } from '#src/features/roles/archive-role/archive-role-service.js';
import { listRolesController } from '#src/features/roles/list-roles/list-roles-controller.js';
import { createListRolesService } from '#src/features/roles/list-roles/list-roles-service.js';
import { mergeRoleController } from '#src/features/roles/merge-role/merge-role-controller.js';
import { createMergeRoleService } from '#src/features/roles/merge-role/merge-role-service.js';
import { moveRoleController } from '#src/features/roles/move-role/move-role-controller.js';
import { createMoveRoleService } from '#src/features/roles/move-role/move-role-service.js';
import { renameRoleController } from '#src/features/roles/rename-role/rename-role-controller.js';
import { createRenameRoleService } from '#src/features/roles/rename-role/rename-role-service.js';

export function roleRouter({ db, clock }: { db: Db; clock: Clock }): Router {
  const router = Router();
  router.get('/', listRolesController(createListRolesService({ db })));
  router.post('/', addRoleController(createAddRoleService({ db })));
  router.patch('/:roleId', renameRoleController(createRenameRoleService({ db })));
  router.post('/:roleId/merge', mergeRoleController(createMergeRoleService({ db })));
  router.post('/:roleId/move', moveRoleController(createMoveRoleService({ db })));
  router.post('/:roleId/archive', archiveRoleController(createArchiveRoleService({ db, clock })));
  return router;
}
