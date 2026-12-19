import { departmentNameKey, roleNameKey } from '@rota-ready/shared';
import { randomUUID } from 'node:crypto';
import { type DepartmentAccessLevel, Plan } from '#src/generated/prisma/client.js';
import type { Db } from '#src/lib/db.js';
import { addVenueManager } from '#src/modules/venues/venue-data.js';

export function createUser(
  db: Db,
  { id = randomUUID(), email = `${id}@example.com` }: { id?: string; email?: string } = {},
) {
  return db.user.create({ data: { id, email } });
}

export function createVenueFor(
  db: Db,
  user: { id: string },
  {
    name = 'The Crown',
    timeZone = 'Europe/London',
    plan = Plan.free,
    closeDownMinutes,
    firstDepartment = 'Main',
  }: { name?: string; timeZone?: string; plan?: Plan; closeDownMinutes?: number; firstDepartment?: string } = {},
) {
  return db.venue.create({
    data: {
      name,
      timeZone,
      plan,
      members: { create: { userId: user.id, role: 'owner' } },
      departments: {
        create: {
          name: firstDepartment,
          nameKey: departmentNameKey(firstDepartment),
          ...(closeDownMinutes !== undefined && { closeDownMinutes }),
        },
      },
    },
  });
}

export function createManagerFor(db: Db, user: { id: string }, venue: { id: string }) {
  return addVenueManager(db, { userId: user.id, venueId: venue.id });
}

export function giveDepartmentAccess(
  db: Db,
  { user, department, level }: { user: { id: string }; department: { id: string }; level: DepartmentAccessLevel },
) {
  return db.departmentAccess.create({ data: { userId: user.id, departmentId: department.id, level } });
}

export function firstDepartmentOf(db: Db, venue: { id: string }) {
  return db.department.findFirstOrThrow({
    where: { venueId: venue.id },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
  });
}

export async function firstDepartmentPath(db: Db, venue: { id: string }) {
  return `/api/venues/${venue.id}/departments/${(await firstDepartmentOf(db, venue)).id}`;
}

export function createDepartment(
  db: Db,
  {
    venue,
    name,
    archivedAt,
    closeDownMinutes,
  }: { venue: { id: string }; name: string; archivedAt?: Date; closeDownMinutes?: number },
) {
  return db.department.create({
    data: {
      venueId: venue.id,
      name,
      nameKey: departmentNameKey(name),
      ...(archivedAt && { archivedAt }),
      ...(closeDownMinutes !== undefined && { closeDownMinutes }),
    },
  });
}

export function moveVenueToFree(db: Db, venue: { id: string }) {
  return db.venue.update({ where: { id: venue.id }, data: { plan: Plan.free } });
}

export function moveVenueToPro(db: Db, venue: { id: string }) {
  return db.venue.update({ where: { id: venue.id }, data: { plan: Plan.pro } });
}

export function moveVenueToPreview(db: Db, venue: { id: string }) {
  return db.venue.update({ where: { id: venue.id }, data: { plan: Plan.preview } });
}

export interface SeedStaffMember {
  name: string;
  role: string;
  email: string | null;
  phone: string | null;
}

export async function createRole(
  db: Db,
  { venue, name, department }: { venue: { id: string }; name: string; department?: { id: string } },
) {
  const departmentId = (department ?? (await firstDepartmentOf(db, venue))).id;
  return db.role.create({ data: { venueId: venue.id, departmentId, name, nameKey: roleNameKey(name) } });
}

export async function roleFor(db: Db, venue: { id: string }, name: string) {
  const nameKey = roleNameKey(name);
  return db.role.upsert({
    where: { venueId_nameKey: { venueId: venue.id, nameKey } },
    create: { venueId: venue.id, departmentId: (await firstDepartmentOf(db, venue)).id, name, nameKey },
    update: {},
  });
}

export async function createShiftNeed(db: Db, venue: { id: string }, roleName: string) {
  const role = await roleFor(db, venue, roleName);
  return db.shiftNeed.create({ data: { venueId: venue.id, roleId: role.id, weekday: 2, headcount: 1 } });
}

async function createStaffMemberWithUsualRole(
  db: Db,
  venue: { id: string },
  { role, ...details }: SeedStaffMember & { archivedAt?: Date },
) {
  const usualRole = await roleFor(db, venue, role);
  return db.staffMember.create({
    data: { ...details, venueId: venue.id, usualRoleId: usualRole.id, roles: { create: { roleId: usualRole.id } } },
  });
}

export function createActiveStaffMember(db: Db, venue: { id: string }, details: SeedStaffMember) {
  return createStaffMemberWithUsualRole(db, venue, details);
}

export function createArchivedStaffMember(db: Db, venue: { id: string }, details: Omit<SeedStaffMember, 'email'>) {
  return createStaffMemberWithUsualRole(db, venue, {
    ...details,
    email: null,
    archivedAt: new Date('2026-01-01T00:00:00.000Z'),
  });
}

interface InDepartment {
  department?: { id: string } | undefined;
}

async function departmentIdOf(db: Db, venue: { id: string }, { department }: InDepartment) {
  return department?.id ?? (await firstDepartmentOf(db, venue)).id;
}

export async function createRotaFor(
  db: Db,
  { venue, weekStart, department }: { venue: { id: string }; weekStart: string } & InDepartment,
) {
  return db.rota.create({
    data: {
      venueId: venue.id,
      departmentId: await departmentIdOf(db, venue, { department }),
      weekStart: new Date(`${weekStart}T00:00:00Z`),
    },
  });
}

async function shiftRole(
  db: Db,
  { venueId, staffMemberId, role }: { venueId: string; staffMemberId: string; role?: string | undefined },
) {
  if (role) return roleFor(db, { id: venueId }, role);
  const { usualRole } = await db.staffMember.findUniqueOrThrow({
    where: { id: staffMemberId },
    include: { usualRole: true },
  });
  return usualRole;
}

export async function createShift(
  db: Db,
  {
    rota,
    staffMember,
    startsAt,
    endsAt,
    role,
    untilClose = false,
    notified: told = rota.status === 'published',
  }: {
    rota: { id: string; venueId: string; status?: string };
    staffMember: { id: string };
    startsAt: string;
    endsAt: string;
    role?: string;
    untilClose?: boolean;
    notified?: boolean;
  },
) {
  const notified = told
    ? {
        notifiedStaffMemberId: staffMember.id,
        notifiedStartsAt: new Date(startsAt),
        notifiedEndsAt: new Date(endsAt),
        notifiedUntilClose: untilClose,
      }
    : {};
  const { id: roleId, departmentId } = await shiftRole(db, {
    venueId: rota.venueId,
    staffMemberId: staffMember.id,
    role,
  });
  await db.rotaRow.createMany({ data: [{ rotaId: rota.id, staffMemberId: staffMember.id }], skipDuplicates: true });
  return db.shift.create({
    data: {
      venueId: rota.venueId,
      rotaId: rota.id,
      departmentId,
      staffMemberId: staffMember.id,
      startsAt: new Date(startsAt),
      endsAt: new Date(endsAt),
      untilClose,
      roleId,
      ...notified,
    },
  });
}

export async function createPublishedRotaFor(
  db: Db,
  { venue, weekStart, department }: { venue: { id: string }; weekStart: string } & InDepartment,
) {
  return db.rota.create({
    data: {
      venueId: venue.id,
      departmentId: await departmentIdOf(db, venue, { department }),
      weekStart: new Date(`${weekStart}T00:00:00Z`),
      status: 'published',
      publishedAt: new Date(`${weekStart}T00:00:00Z`),
    },
  });
}
