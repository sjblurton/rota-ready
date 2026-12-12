import { shiftNeedRequestSchema, shiftNeedSchema } from '@rota-ready/shared';
import { parseBody, sendError } from '#src/lib/http-errors.js';
import { shiftNeedKeyOrReject, type ShiftNeedRequestHandler } from '#src/features/shift-needs/shift-need-key-param.js';
import type { EditShiftNeedService } from './edit-shift-need-service.js';

export function editShiftNeedController(editShiftNeed: EditShiftNeedService): ShiftNeedRequestHandler {
  return async (req, res) => {
    const key = shiftNeedKeyOrReject(res, req.params.shiftNeedId);
    if (!key) return;
    const request = parseBody(shiftNeedRequestSchema, req.body, res);
    if (!request) return;
    const result = await editShiftNeed(key, request);
    if (!result.ok) {
      sendError(res, result.code);
      return;
    }
    res.json(shiftNeedSchema.parse(result.shiftNeed));
  };
}
