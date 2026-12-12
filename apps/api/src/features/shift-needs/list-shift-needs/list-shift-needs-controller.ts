import { shiftNeedSchema } from '@rota-ready/shared';
import type { DepartmentRequestHandler } from '#src/features/departments/require-department.js';
import type { ListShiftNeedsService } from './list-shift-needs-service.js';

export function listShiftNeedsController(listShiftNeeds: ListShiftNeedsService): DepartmentRequestHandler<object> {
  return async (_req, res) => {
    const list = await listShiftNeeds(res.locals.department);
    res.json(list.map((shiftNeed) => shiftNeedSchema.parse(shiftNeed)));
  };
}
