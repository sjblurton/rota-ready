import { handlerFor, reply } from '#src/contracts/endpoint.js';
import { addShiftNeedContract } from './add-shift-need-contract.js';
import type { AddShiftNeedService } from './add-shift-need-service.js';

export function addShiftNeedController(addShiftNeed: AddShiftNeedService) {
  return handlerFor(addShiftNeedContract, async ({ department, body }) => {
    const result = await addShiftNeed(department, body);
    return result.ok ? reply(result.shiftNeed) : result;
  });
}
