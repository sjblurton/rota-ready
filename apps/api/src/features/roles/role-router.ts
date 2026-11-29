import { Router } from 'express';
import type { Db } from '#src/lib/db.js';
import { roleController } from './role-controller.js';
import { createRoleService } from './role-service.js';

export function roleRouter({ db }: { db: Db }): Router {
  const controller = roleController(createRoleService({ db }));
  const router = Router();
  router.get('/', controller.listRoles);
  router.post('/', controller.addRole);
  router.patch('/:roleId', controller.renameRole);
  router.post('/:roleId/merge', controller.mergeRole);
  return router;
}
