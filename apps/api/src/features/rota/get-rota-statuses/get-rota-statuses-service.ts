import { RotaStatus, type Venue } from '#src/generated/prisma/client.js';
import type { Db } from '#src/lib/db.js';
import { findActiveDepartments } from '#src/features/departments/department-data.js';
import { findRotasOfWeek } from '#src/features/rota/rota-data.js';

export function createGetRotaStatusesService({ db }: { db: Db }) {
  return async function getRotaStatuses(venue: Venue, weekStart: string) {
    const [departments, rotas] = await Promise.all([
      findActiveDepartments(db, venue.id),
      findRotasOfWeek(db, venue.id, weekStart),
    ]);
    return departments.map(({ id }) => ({
      departmentId: id,
      status: rotas.find(({ departmentId }) => departmentId === id)?.status ?? RotaStatus.draft,
    }));
  };
}

export type GetRotaStatusesService = ReturnType<typeof createGetRotaStatusesService>;
