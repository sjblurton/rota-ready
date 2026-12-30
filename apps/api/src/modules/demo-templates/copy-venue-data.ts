import type { DbClient } from '#src/lib/db.js';

export async function readVenueRows(db: DbClient, venueId: string) {
  const inVenue = { venueId };
  const ofStaffMember = { staffMember: { venueId } };
  const ofSpecialDay = { specialDay: { venueId } };
  return {
    venue: await db.venue.findUniqueOrThrow({ where: { id: venueId } }),
    departments: await db.department.findMany({ where: inVenue }),
    roles: await db.role.findMany({ where: inVenue }),
    staffMembers: await db.staffMember.findMany({ where: inVenue }),
    staffMemberRoles: await db.staffMemberRole.findMany({ where: ofStaffMember }),
    rotas: await db.rota.findMany({ where: inVenue }),
    rotaRows: await db.rotaRow.findMany({ where: { rota: inVenue } }),
    shifts: await db.shift.findMany({ where: inVenue }),
    shiftRemovals: await db.shiftRemoval.findMany({ where: { shift: inVenue } }),
    openingPeriods: await db.openingPeriod.findMany({ where: inVenue }),
    shiftNeeds: await db.shiftNeed.findMany({ where: inVenue }),
    specialDays: await db.specialDay.findMany({ where: inVenue }),
    specialDayPeriods: await db.specialDayPeriod.findMany({ where: ofSpecialDay }),
    specialDayDepartments: await db.specialDayDepartment.findMany({ where: ofSpecialDay }),
    specialDayDepartmentPeriods: await db.specialDayDepartmentPeriod.findMany({
      where: { specialDayDepartment: ofSpecialDay },
    }),
    unavailableDates: await db.unavailableDate.findMany({ where: ofStaffMember }),
    unavailableEveryWeek: await db.unavailableEveryWeek.findMany({ where: ofStaffMember }),
  };
}

export type VenueRows = Awaited<ReturnType<typeof readVenueRows>>;
