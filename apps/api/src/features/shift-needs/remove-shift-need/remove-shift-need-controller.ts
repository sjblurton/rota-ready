import { sendError } from '#src/lib/http-errors.js';
import { shiftNeedKeyOrReject, type ShiftNeedRequestHandler } from '#src/features/shift-needs/shift-need-key-param.js';
import type { RemoveShiftNeedService } from './remove-shift-need-service.js';

export function removeShiftNeedController(removeShiftNeed: RemoveShiftNeedService): ShiftNeedRequestHandler {
  return async (req, res) => {
    const key = shiftNeedKeyOrReject(res, req.params.shiftNeedId);
    if (!key) return;
    const result = await removeShiftNeed(key);
    if (!result.ok) {
      sendError(res, result.code);
      return;
    }
    res.status(204).end();
  };
}
