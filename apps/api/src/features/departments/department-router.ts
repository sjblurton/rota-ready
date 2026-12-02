import { Router } from 'express';
import type { Db } from '#src/lib/db.js';
import { departmentController } from './department-controller.js';
import { createDepartmentService } from './department-service.js';

export function departmentRouter({ db }: { db: Db }): Router {
  const controller = departmentController(createDepartmentService({ db }));
  const router = Router();
  router.get('/', controller.listDepartments);
  router.post('/', controller.addDepartment);
  router.patch('/:departmentId', controller.renameDepartment);
  return router;
}
