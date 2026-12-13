import { handlerFor } from '#src/contracts/endpoint.js';
import { removeShiftNeedContract } from './remove-shift-need-contract.js';
import type { RemoveShiftNeedService } from './remove-shift-need-service.js';

export function removeShiftNeedController(removeShiftNeed: RemoveShiftNeedService) {
  return handlerFor(removeShiftNeedContract, ({ department, params }) =>
    removeShiftNeed({ id: params.shiftNeedId, department }),
  );
}
