import type { DepartmentAccessLevel } from '@rota-ready/shared';
import type { Venue } from '#src/generated/prisma/client.js';
import type { Db } from '#src/lib/db.js';
import { addVenueManager } from '#src/modules/venues/venue-data.js';
import { createRecordSignInService } from '#src/routes/users/record-sign-in/record-sign-in-service.js';
import {
  createSeeder as createReadyMadeVenueSeeder,
  type SeedDepartment,
  type SeedOwner,
} from '#src/ready-made-venue/seeder.js';
import { operatorRecordsFor } from './operator-records.js';

export type { SeedDepartment, SeedOwner };

type CreateSeederArguments = { db: Db; staffLinkKey: Buffer };

export function createSeeder({ db, staffLinkKey }: CreateSeederArguments) {
  const recordSignInService = createRecordSignInService({ db });

  return {
    ...createReadyMadeVenueSeeder({ db, staffLinkKey }),

    async addManager(venue: Venue, manager: SeedOwner) {
      await recordSignInService({ userId: manager.id, email: manager.email });
      await addVenueManager(db, { userId: manager.id, venueId: venue.id });
    },

    async giveDepartmentAccess(manager: SeedOwner, department: SeedDepartment, level: DepartmentAccessLevel) {
      await db.departmentAccess.create({ data: { userId: manager.id, departmentId: department.id, level } });
    },

    async addOperatorRecords(venue: Venue, owner: SeedOwner, now: Date) {
      const { usageRecords, errorGroups } = operatorRecordsFor(venue, owner.id, now);
      await db.usageRecord.deleteMany({ where: { userId: owner.id } });
      await db.errorGroup.deleteMany({
        where: { OR: errorGroups.map(({ group: { source, message, screen } }) => ({ source, message, screen })) },
      });
      await db.usageRecord.createMany({ data: usageRecords });
      for (const { group, occurrences } of errorGroups) {
        await db.errorGroup.create({ data: { ...group, occurrences: { create: occurrences } } });
      }
    },
  };
}

type Seeder = ReturnType<typeof createSeeder>;

export type VenueSeed = (seeder: Seeder, owner: SeedOwner, today: string) => Promise<void>;
