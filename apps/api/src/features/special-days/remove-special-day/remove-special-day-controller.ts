import { sendError } from '#src/lib/http-errors.js';
import {
  specialDayKeyOrReject,
  type SpecialDayRequestHandler,
} from '#src/features/special-days/special-day-key-param.js';
import type { RemoveSpecialDayService } from './remove-special-day-service.js';

export function removeSpecialDayController(removeSpecialDay: RemoveSpecialDayService): SpecialDayRequestHandler {
  return async (req, res) => {
    const key = specialDayKeyOrReject(res, req.params.specialDayId);
    if (!key) return;
    const result = await removeSpecialDay(key);
    if (!result.ok) return sendError(res, result.code);
    res.status(204).end();
  };
}
