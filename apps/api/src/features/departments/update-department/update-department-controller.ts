import { departmentSchema, updateDepartmentSchema } from '@rota-ready/shared';
import { parseBody, sendError } from '#src/lib/http-errors.js';
import {
  departmentKeyOrReject,
  type DepartmentKeyRequestHandler,
} from '#src/features/departments/department-key-param.js';
import type { UpdateDepartmentService } from './update-department-service.js';

export function updateDepartmentController(updateDepartment: UpdateDepartmentService): DepartmentKeyRequestHandler {
  return async (req, res) => {
    const key = departmentKeyOrReject(res, req.params.departmentId);
    if (!key) return;
    const request = parseBody(updateDepartmentSchema, req.body, res);
    if (!request) return;
    const result = await updateDepartment(key, request);
    if (!result.ok) {
      sendError(res, result.code);
      return;
    }
    res.json(departmentSchema.parse(result.department));
  };
}
