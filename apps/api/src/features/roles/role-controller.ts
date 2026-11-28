import { byRoleName, newRoleSchema, roleSchema } from '@rota-ready/shared';
import { parseBody, sendError } from '#src/lib/http-errors.js';
import type { VenueRequestHandler } from '#src/features/venues/require-venue-member.js';
import type { RoleService } from './role-service.js';

export function roleController(roles: RoleService) {
  const listRoles: VenueRequestHandler<object> = async (_req, res) => {
    const list = await roles.list(res.locals.venue.id);
    res.json(list.map((role) => roleSchema.parse(role)).sort(byRoleName));
  };

  const addRole: VenueRequestHandler<object> = async (req, res) => {
    const newRole = parseBody(newRoleSchema, req.body, res);
    if (!newRole) return;
    const result = await roles.add(res.locals.venue.id, newRole);
    if (!result.ok) return sendError(res, result.code);
    res.status(201).json(roleSchema.parse(result.role));
  };

  return { listRoles, addRole };
}
