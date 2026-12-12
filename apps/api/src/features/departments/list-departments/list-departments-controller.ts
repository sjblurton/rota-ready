import { departmentSchema } from '@rota-ready/shared';
import type { VenueRequestHandler } from '#src/features/venues/require-venue-member.js';
import type { ListDepartmentsService } from './list-departments-service.js';

export function listDepartmentsController(listDepartments: ListDepartmentsService): VenueRequestHandler<object> {
  return async (_req, res) => {
    const list = await listDepartments(res.locals.venue.id);
    res.json(list.map((department) => departmentSchema.parse(department)));
  };
}
