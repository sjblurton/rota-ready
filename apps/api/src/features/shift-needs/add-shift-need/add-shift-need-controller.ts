import { shiftNeedRequestSchema, shiftNeedSchema } from '@rota-ready/shared';
import { parseBody, sendError } from '#src/lib/http-errors.js';
import type { DepartmentRequestHandler } from '#src/features/departments/require-department.js';
import type { AddShiftNeedService } from './add-shift-need-service.js';

export function addShiftNeedController(addShiftNeed: AddShiftNeedService): DepartmentRequestHandler<object> {
  return async (req, res) => {
    const request = parseBody(shiftNeedRequestSchema, req.body, res);
    if (!request) return;
    const result = await addShiftNeed(res.locals.department, request);
    if (!result.ok) {
      sendError(res, result.code);
      return;
    }
    res.status(201).json(shiftNeedSchema.parse(result.shiftNeed));
  };
}
