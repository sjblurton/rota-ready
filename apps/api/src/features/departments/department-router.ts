import { endpoint, type EndpointGroup } from '#src/contracts/endpoint.js';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import { addDepartmentContract } from '#src/features/departments/add-department/add-department-contract.js';
import { addDepartmentController } from '#src/features/departments/add-department/add-department-controller.js';
import { createAddDepartmentService } from '#src/features/departments/add-department/add-department-service.js';
import { archiveDepartmentContract } from '#src/features/departments/archive-department/archive-department-contract.js';
import { archiveDepartmentController } from '#src/features/departments/archive-department/archive-department-controller.js';
import { createArchiveDepartmentService } from '#src/features/departments/archive-department/archive-department-service.js';
import { listDepartmentsContract } from '#src/features/departments/list-departments/list-departments-contract.js';
import { listDepartmentsController } from '#src/features/departments/list-departments/list-departments-controller.js';
import { createListDepartmentsService } from '#src/features/departments/list-departments/list-departments-service.js';
import { updateDepartmentContract } from '#src/features/departments/update-department/update-department-contract.js';
import { updateDepartmentController } from '#src/features/departments/update-department/update-department-controller.js';
import { createUpdateDepartmentService } from '#src/features/departments/update-department/update-department-service.js';

export function departmentEndpoints({ db, clock }: { db: Db; clock: Clock }): EndpointGroup {
  return {
    tag: 'Departments',
    endpoints: [
      endpoint(listDepartmentsContract, listDepartmentsController(createListDepartmentsService({ db }))),
      endpoint(addDepartmentContract, addDepartmentController(createAddDepartmentService({ db }))),
      endpoint(updateDepartmentContract, updateDepartmentController(createUpdateDepartmentService({ db, clock }))),
      endpoint(archiveDepartmentContract, archiveDepartmentController(createArchiveDepartmentService({ db, clock }))),
    ],
  };
}
