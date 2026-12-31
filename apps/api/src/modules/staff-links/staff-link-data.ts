import type { Prisma } from '#src/generated/prisma/client.js';
import type { DbClient } from '#src/lib/db.js';
import { withShiftRole } from '#src/modules/shifts/shift-data.js';

export const withRoleDepartmentAndRota = {
  ...withShiftRole,
  department: { select: { name: true } },
  rota: { select: { status: true } },
} satisfies Prisma.ShiftInclude;

export type StaffLinkShift = Prisma.ShiftGetPayload<{ include: typeof withRoleDepartmentAndRota }>;

export function findStaffMemberByTokenHash(db: DbClient, staffLinkTokenHash: string) {
  return db.staffMember.findUnique({ where: { staffLinkTokenHash }, include: { venue: true } });
}

type DepartmentsWorkedByArguments = { venueId: string; staffMemberId: string };

export function departmentsWorkedBy({ venueId, staffMemberId }: DepartmentsWorkedByArguments) {
  return {
    venueId,
    archivedAt: null,
    roles: { some: { archivedAt: null, staffMembers: { some: { staffMemberId } } } },
  } satisfies Prisma.DepartmentWhereInput;
}
