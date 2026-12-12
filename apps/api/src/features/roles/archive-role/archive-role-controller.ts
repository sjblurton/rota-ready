import { sendError } from '#src/lib/http-errors.js';
import { roleKeyOrReject, type RoleRequestHandler } from '#src/features/roles/role-key-param.js';
import type { ArchiveRoleService } from './archive-role-service.js';

export function archiveRoleController(archiveRole: ArchiveRoleService): RoleRequestHandler {
  return async (req, res) => {
    const key = roleKeyOrReject(res, req.params.roleId);
    if (!key) return;
    const result = await archiveRole(key);
    if (!result.ok) {
      sendError(res, result.code);
      return;
    }
    res.status(204).end();
  };
}
