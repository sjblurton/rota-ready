import { endpoint, type EndpointGroup } from '#src/contracts/endpoint.js';
import type { Db } from '#src/lib/db.js';
import { addShiftNeedContract } from '#src/routes/shift-needs/add-shift-need/add-shift-need-contract.js';
import { addShiftNeedController } from '#src/routes/shift-needs/add-shift-need/add-shift-need-controller.js';
import { createAddShiftNeedService } from '#src/routes/shift-needs/add-shift-need/add-shift-need-service.js';
import { editShiftNeedContract } from '#src/routes/shift-needs/edit-shift-need/edit-shift-need-contract.js';
import { editShiftNeedController } from '#src/routes/shift-needs/edit-shift-need/edit-shift-need-controller.js';
import { createEditShiftNeedService } from '#src/routes/shift-needs/edit-shift-need/edit-shift-need-service.js';
import { listShiftNeedsContract } from '#src/routes/shift-needs/list-shift-needs/list-shift-needs-contract.js';
import { listShiftNeedsController } from '#src/routes/shift-needs/list-shift-needs/list-shift-needs-controller.js';
import { createListShiftNeedsService } from '#src/routes/shift-needs/list-shift-needs/list-shift-needs-service.js';
import { removeShiftNeedContract } from '#src/routes/shift-needs/remove-shift-need/remove-shift-need-contract.js';
import { removeShiftNeedController } from '#src/routes/shift-needs/remove-shift-need/remove-shift-need-controller.js';
import { createRemoveShiftNeedService } from '#src/routes/shift-needs/remove-shift-need/remove-shift-need-service.js';

export function shiftNeedEndpoints({ db }: { db: Db }): EndpointGroup {
  return {
    tag: 'Shift Needs',
    endpoints: [
      endpoint(listShiftNeedsContract, listShiftNeedsController(createListShiftNeedsService({ db }))),
      endpoint(addShiftNeedContract, addShiftNeedController(createAddShiftNeedService({ db }))),
      endpoint(editShiftNeedContract, editShiftNeedController(createEditShiftNeedService({ db }))),
      endpoint(removeShiftNeedContract, removeShiftNeedController(createRemoveShiftNeedService({ db }))),
    ],
  };
}
