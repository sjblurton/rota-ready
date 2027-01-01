import { rotaStatus } from '@rota-ready/shared';
import type { Venue } from '#src/generated/prisma/client.js';
import type { Db } from '#src/lib/db.js';
import { findActiveDepartments } from '#src/modules/departments/department-data.js';
import { findRotasOfWeek } from '#src/modules/rotas/rota-data.js';

export function createGetRotaStatusesService({ db }: { db: Db }) {
  return async function getRotaStatuses(venue: Venue, weekStart: string) {
    const [departments, rotas] = await Promise.all([
      findActiveDepartments(db, venue.id),
      findRotasOfWeek(db, { venueId: venue.id, weekStart }),
    ]);
    return departments.map(({ id }) => ({
      departmentId: id,
      status: rotas.find(({ departmentId }) => departmentId === id)?.status ?? rotaStatus.draft,
    }));
  };
}

export type GetRotaStatusesService = ReturnType<typeof createGetRotaStatusesService>;
