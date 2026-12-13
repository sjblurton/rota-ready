import { handlerFor, reply } from '#src/contracts/endpoint.js';
import { editShiftNeedContract } from './edit-shift-need-contract.js';
import type { EditShiftNeedService } from './edit-shift-need-service.js';

export function editShiftNeedController(editShiftNeed: EditShiftNeedService) {
  return handlerFor(editShiftNeedContract, async ({ department, params, body }) => {
    const result = await editShiftNeed({ id: params.shiftNeedId, department }, body);
    return result.ok ? reply(result.shiftNeed) : result;
  });
}
