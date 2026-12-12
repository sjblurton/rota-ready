import { specialDayRequestSchema, specialDaySchema } from '@rota-ready/shared';
import { parseBody, sendError } from '#src/lib/http-errors.js';
import {
  specialDayKeyOrReject,
  type SpecialDayRequestHandler,
} from '#src/features/special-days/special-day-key-param.js';
import type { EditSpecialDayService } from './edit-special-day-service.js';

export function editSpecialDayController(editSpecialDay: EditSpecialDayService): SpecialDayRequestHandler {
  return async (req, res) => {
    const key = specialDayKeyOrReject(res, req.params.specialDayId);
    if (!key) return;
    const request = parseBody(specialDayRequestSchema, req.body, res);
    if (!request) return;
    const result = await editSpecialDay(key, request);
    if (!result.ok) {
      sendError(res, result.code);
      return;
    }
    res.json(specialDaySchema.parse(result.specialDay));
  };
}
