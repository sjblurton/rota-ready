import { endpoint, type EndpointGroup } from '#src/contracts/endpoint.js';
import type { Db } from '#src/lib/db.js';
import { createDepartmentService } from '#src/features/departments/department-service.js';
import { addShiftNeedContract } from '#src/features/shift-needs/add-shift-need/add-shift-need-contract.js';
import { addShiftNeedController } from '#src/features/shift-needs/add-shift-need/add-shift-need-controller.js';
import { createAddShiftNeedService } from '#src/features/shift-needs/add-shift-need/add-shift-need-service.js';
import { editShiftNeedContract } from '#src/features/shift-needs/edit-shift-need/edit-shift-need-contract.js';
import { editShiftNeedController } from '#src/features/shift-needs/edit-shift-need/edit-shift-need-controller.js';
import { createEditShiftNeedService } from '#src/features/shift-needs/edit-shift-need/edit-shift-need-service.js';
import { listShiftNeedsContract } from '#src/features/shift-needs/list-shift-needs/list-shift-needs-contract.js';
import { listShiftNeedsController } from '#src/features/shift-needs/list-shift-needs/list-shift-needs-controller.js';
import { createListShiftNeedsService } from '#src/features/shift-needs/list-shift-needs/list-shift-needs-service.js';
import { removeShiftNeedContract } from '#src/features/shift-needs/remove-shift-need/remove-shift-need-contract.js';
import { removeShiftNeedController } from '#src/features/shift-needs/remove-shift-need/remove-shift-need-controller.js';
import { createRemoveShiftNeedService } from '#src/features/shift-needs/remove-shift-need/remove-shift-need-service.js';

export function shiftNeedEndpoints({ db }: { db: Db }): EndpointGroup {
  const departments = createDepartmentService({ db });
  return {
    tag: 'Shift Needs',
    endpoints: [
      endpoint(listShiftNeedsContract, listShiftNeedsController(createListShiftNeedsService({ db }), departments)),
      endpoint(addShiftNeedContract, addShiftNeedController(createAddShiftNeedService({ db }), departments)),
      endpoint(editShiftNeedContract, editShiftNeedController(createEditShiftNeedService({ db }), departments)),
      endpoint(removeShiftNeedContract, removeShiftNeedController(createRemoveShiftNeedService({ db }), departments)),
    ],
  };
}
