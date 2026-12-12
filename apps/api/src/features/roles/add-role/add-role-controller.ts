import { newRoleSchema, roleSchema } from '@rota-ready/shared';
import { parseBody, sendError } from '#src/lib/http-errors.js';
import type { VenueRequestHandler } from '#src/features/venues/require-venue-member.js';
import type { AddRoleService } from './add-role-service.js';

export function addRoleController(addRole: AddRoleService): VenueRequestHandler<object> {
  return async (req, res) => {
    const newRole = parseBody(newRoleSchema, req.body, res);
    if (!newRole) return;
    const result = await addRole(res.locals.venue.id, newRole);
    if (!result.ok) {
      sendError(res, result.code);
      return;
    }
    res.status(201).json(roleSchema.parse(result.role));
  };
}
