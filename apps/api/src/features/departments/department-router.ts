import { Router } from 'express';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import { addDepartmentController } from '#src/features/departments/add-department/add-department-controller.js';
import { createAddDepartmentService } from '#src/features/departments/add-department/add-department-service.js';
import { archiveDepartmentController } from '#src/features/departments/archive-department/archive-department-controller.js';
import { createArchiveDepartmentService } from '#src/features/departments/archive-department/archive-department-service.js';
import { listDepartmentsController } from '#src/features/departments/list-departments/list-departments-controller.js';
import { createListDepartmentsService } from '#src/features/departments/list-departments/list-departments-service.js';
import { updateDepartmentController } from '#src/features/departments/update-department/update-department-controller.js';
import { createUpdateDepartmentService } from '#src/features/departments/update-department/update-department-service.js';

export function departmentRouter({ db, clock }: { db: Db; clock: Clock }): Router {
  const router = Router();
  router.get('/', listDepartmentsController(createListDepartmentsService({ db })));
  router.post('/', addDepartmentController(createAddDepartmentService({ db })));
  router.patch('/:departmentId', updateDepartmentController(createUpdateDepartmentService({ db, clock })));
  router.post('/:departmentId/archive', archiveDepartmentController(createArchiveDepartmentService({ db, clock })));
  return router;
}
