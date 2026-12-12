import { roleSchema } from '@rota-ready/shared';
import type { VenueRequestHandler } from '#src/features/venues/require-venue-member.js';
import type { ListRolesService } from './list-roles-service.js';

export function listRolesController(listRoles: ListRolesService): VenueRequestHandler<object> {
  return async (_req, res) => {
    const list = await listRoles(res.locals.venue.id);
    res.json(list.map((role) => roleSchema.parse(role)));
  };
}
