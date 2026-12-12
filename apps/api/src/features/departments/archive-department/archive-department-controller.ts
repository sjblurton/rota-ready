import { sendError } from '#src/lib/http-errors.js';
import {
  departmentKeyOrReject,
  type DepartmentKeyRequestHandler,
} from '#src/features/departments/department-key-param.js';
import type { ArchiveDepartmentService } from './archive-department-service.js';

export function archiveDepartmentController(archiveDepartment: ArchiveDepartmentService): DepartmentKeyRequestHandler {
  return async (req, res) => {
    const key = departmentKeyOrReject(res, req.params.departmentId);
    if (!key) return;
    const result = await archiveDepartment(key);
    if (!result.ok) {
      sendError(res, result.code);
      return;
    }
    res.status(204).end();
  };
}
