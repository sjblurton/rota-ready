import type { Department } from '@rota-ready/shared';
import type { Prisma } from '#src/generated/prisma/client.js';
import type { Db } from '#src/lib/db.js';
import { lockVenueUntilCommit } from '#src/modules/venues/venue-data.js';
import { findDepartmentOfVenue, findFirstActiveDepartment } from './department-data.js';

export type SavedDepartment = { ok: true; department: Department };

export function withVenueLocked<Result>(
  db: Db,
  venueId: string,
  work: (tx: Prisma.TransactionClient) => Promise<Result>,
): Promise<Result> {
  return db.$transaction(async (tx) => {
    await lockVenueUntilCommit(tx, venueId);
    return work(tx);
  });
}

type DepartmentOfArguments = { venueId: string; id: string };

export function createDepartmentService({ db }: { db: Db }) {
  return {
    departmentOf({ venueId, id }: DepartmentOfArguments) {
      return findDepartmentOfVenue(db, { venueId, id });
    },

    async firstDepartmentOf(venueId: string) {
      return { ...(await findFirstActiveDepartment(db, venueId)), venueId };
    },
  };
}

export type DepartmentService = ReturnType<typeof createDepartmentService>;
