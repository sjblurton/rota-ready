import { moveRoleSchema, roleSchema } from '@rota-ready/shared';
import { parseBody, sendError } from '#src/lib/http-errors.js';
import { roleKeyOrReject, type RoleRequestHandler } from '#src/features/roles/role-key-param.js';
import type { MoveRoleService } from './move-role-service.js';

export function moveRoleController(moveRole: MoveRoleService): RoleRequestHandler {
  return async (req, res) => {
    const key = roleKeyOrReject(res, req.params.roleId);
    if (!key) return;
    const request = parseBody(moveRoleSchema, req.body, res);
    if (!request) return;
    const result = await moveRole(key, request);
    if (!result.ok) {
      sendError(res, result.code);
      return;
    }
    res.json(roleSchema.parse(result.role));
  };
}
