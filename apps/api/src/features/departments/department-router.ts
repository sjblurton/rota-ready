import { Router } from 'express';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import { departmentController } from './department-controller.js';
import { createDepartmentService } from './department-service.js';

export function departmentRouter({ db, clock }: { db: Db; clock: Clock }): Router {
  const controller = departmentController(createDepartmentService({ db, clock }));
  const router = Router();
  router.get('/', controller.listDepartments);
  router.post('/', controller.addDepartment);
  router.patch('/:departmentId', controller.updateDepartment);
  router.post('/:departmentId/archive', controller.archiveDepartment);
  return router;
}
