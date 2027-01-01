import { endpoint, type EndpointGroup } from '#src/contracts/endpoint.js';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import { addDepartmentContract } from '#src/routes/departments/add-department/add-department-contract.js';
import { addDepartmentController } from '#src/routes/departments/add-department/add-department-controller.js';
import { createAddDepartmentService } from '#src/routes/departments/add-department/add-department-service.js';
import { archiveDepartmentContract } from '#src/routes/departments/archive-department/archive-department-contract.js';
import { archiveDepartmentController } from '#src/routes/departments/archive-department/archive-department-controller.js';
import { createArchiveDepartmentService } from '#src/routes/departments/archive-department/archive-department-service.js';
import { listDepartmentsContract } from '#src/routes/departments/list-departments/list-departments-contract.js';
import { createDepartmentAccessService } from '#src/modules/department-access/department-access-service.js';
import { listDepartmentsController } from '#src/routes/departments/list-departments/list-departments-controller.js';
import { createListDepartmentsService } from '#src/routes/departments/list-departments/list-departments-service.js';
import { updateDepartmentContract } from '#src/routes/departments/update-department/update-department-contract.js';
import { updateDepartmentController } from '#src/routes/departments/update-department/update-department-controller.js';
import { createUpdateDepartmentService } from '#src/routes/departments/update-department/update-department-service.js';

type DepartmentEndpointsArguments = { db: Db; clock: Clock };

export function departmentEndpoints({ db, clock }: DepartmentEndpointsArguments): EndpointGroup {
  return {
    tag: 'Departments',
    endpoints: [
      endpoint(
        listDepartmentsContract,
        listDepartmentsController(createListDepartmentsService({ db }), createDepartmentAccessService({ db })),
      ),
      endpoint(addDepartmentContract, addDepartmentController(createAddDepartmentService({ db }))),
      endpoint(updateDepartmentContract, updateDepartmentController(createUpdateDepartmentService({ db, clock }))),
      endpoint(archiveDepartmentContract, archiveDepartmentController(createArchiveDepartmentService({ db, clock }))),
    ],
  };
}
