import { Router } from 'express';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import { roleController } from './role-controller.js';
import { createRoleService } from './role-service.js';

export function roleRouter({ db, clock }: { db: Db; clock: Clock }): Router {
  const controller = roleController(createRoleService({ db, clock }));
  const router = Router();
  router.get('/', controller.listRoles);
  router.post('/', controller.addRole);
  router.patch('/:roleId', controller.renameRole);
  router.post('/:roleId/merge', controller.mergeRole);
  router.post('/:roleId/move', controller.moveRole);
  router.post('/:roleId/archive', controller.archiveRole);
  return router;
}
