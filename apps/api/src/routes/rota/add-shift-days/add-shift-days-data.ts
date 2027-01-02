import type { DbClient } from '#src/lib/db.js';
import { withShiftRole } from '#src/modules/shifts/shift-data.js';

type FindSameShiftArguments = {
  venueId: string;
  staffMemberId: string;
  startsAt: Date;
  endsAt: Date | undefined;
  untilClose: boolean;
  roleId: string;
  notes: string | null;
  departmentId?: string;
};

export function findSameShift(db: DbClient, { endsAt, ...shift }: FindSameShiftArguments) {
  return db.shift.findFirst({
    where: { ...shift, deletedAt: null, ...(endsAt && { endsAt }) },
    include: { ...withShiftRole, rota: { select: { status: true } } },
  });
}
