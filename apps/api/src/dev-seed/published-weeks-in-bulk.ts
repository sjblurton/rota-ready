import { randomUUID } from 'node:crypto';
import { RotaStatus, type Venue } from '#src/generated/prisma/client.js';
import type { Db } from '#src/lib/db.js';
import { localDateColumn } from '#src/lib/local-date-column.js';
import type { YearShift } from './year-of-weeks.js';

export interface PublishedWeekInBulk {
  weekStart: string;
  addedAt: Date;
  publishedAt: Date;
  shifts: YearShift[];
}

function idByName(rows: { id: string; name: string }[], kind: string) {
  const ids = new Map(rows.map(({ id, name }) => [name, id]));
  return (name: string) => {
    const id = ids.get(name);
    if (!id) throw new Error(`The Venue has no ${kind} named ${name}`);
    return id;
  };
}

export async function writePublishedWeeksInBulk(db: Db, venue: Venue, weeks: PublishedWeekInBulk[]) {
  const where = { venueId: venue.id };
  const [departments, roles, staff] = await Promise.all([
    db.department.findMany({ where, select: { id: true, name: true } }),
    db.role.findMany({ where, select: { id: true, name: true } }),
    db.staffMember.findMany({ where, select: { id: true, name: true } }),
  ]);
  const departmentIdOf = idByName(departments, 'Department');
  const roleIdOf = idByName(roles, 'Role');
  const staffMemberIdOf = idByName(staff, 'Staff Member');

  const rotaIds = new Map<string, string>();
  const rotaKey = (weekStart: string, departmentId: string) => `${weekStart} ${departmentId}`;
  const rotas = weeks.flatMap(({ weekStart, publishedAt }) =>
    departments.map((department) => {
      const id = randomUUID();
      rotaIds.set(rotaKey(weekStart, department.id), id);
      return {
        id,
        venueId: venue.id,
        departmentId: department.id,
        weekStart: localDateColumn(weekStart),
        status: RotaStatus.published,
        publishedAt,
        createdAt: publishedAt,
      };
    }),
  );
  const rotaIdOf = (weekStart: string, departmentId: string) => {
    const id = rotaIds.get(rotaKey(weekStart, departmentId));
    if (!id) throw new Error(`No Rota for ${weekStart}`);
    return id;
  };
  const shifts = weeks.flatMap(({ weekStart, addedAt, shifts: shiftsOfWeek }) =>
    shiftsOfWeek.map(({ name, role, department, startsAt, endsAt, untilClose }) => {
      const departmentId = departmentIdOf(department);
      const staffMemberId = staffMemberIdOf(name);
      return {
        venueId: venue.id,
        rotaId: rotaIdOf(weekStart, departmentId),
        departmentId,
        staffMemberId,
        roleId: roleIdOf(role),
        startsAt,
        endsAt,
        untilClose,
        notifiedStaffMemberId: staffMemberId,
        notifiedStartsAt: startsAt,
        notifiedEndsAt: endsAt,
        notifiedUntilClose: untilClose,
        createdAt: addedAt,
      };
    }),
  );

  await db.$transaction([
    db.rota.createMany({ data: rotas }),
    db.rotaRow.createMany({ data: shifts.map(({ rotaId, staffMemberId }) => ({ rotaId, staffMemberId })), skipDuplicates: true }),
    db.shift.createMany({ data: shifts }),
  ]);
}
