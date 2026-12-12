import { renameRoleSchema, roleSchema } from '@rota-ready/shared';
import { parseBody, sendError } from '#src/lib/http-errors.js';
import { roleKeyOrReject, type RoleRequestHandler } from '#src/features/roles/role-key-param.js';
import type { RenameRoleService } from './rename-role-service.js';

export function renameRoleController(renameRole: RenameRoleService): RoleRequestHandler {
  return async (req, res) => {
    const key = roleKeyOrReject(res, req.params.roleId);
    if (!key) return;
    const request = parseBody(renameRoleSchema, req.body, res);
    if (!request) return;
    const result = await renameRole(key, request);
    if (!result.ok) {
      sendError(res, result.code);
      return;
    }
    res.json(roleSchema.parse(result.role));
  };
}
