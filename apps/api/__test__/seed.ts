import { departmentNameKey, roleNameKey } from '@rota-ready/shared';
import { randomUUID } from 'node:crypto';
import { type DepartmentAccessLevel, Plan } from '#src/generated/prisma/client.js';
import type { Db } from '#src/lib/db.js';
import { addVenueManager } from '#src/modules/venues/venue-data.js';

type CreateUserArguments = { id?: string; email?: string };

export function createUser(db: Db, { id = randomUUID(), email = `${id}@example.com` }: CreateUserArguments = {}) {
  return db.user.create({ data: { id, email } });
}

type CreateVenueForArguments = {
  name?: string;
  timeZone?: string;
  plan?: Plan;
  closeDownMinutes?: number;
  firstDepartment?: string;
};

export function createVenueFor(
  db: Db,
  userId: string,
  {
    name = 'The Crown',
    timeZone = 'Europe/London',
    plan = Plan.free,
    closeDownMinutes,
    firstDepartment = 'Main',
  }: CreateVenueForArguments = {},
) {
  return db.venue.create({
    data: {
      name,
      timeZone,
      plan,
      members: { create: { userId, role: 'owner' } },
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

type CreateManagerForArguments = { userId: string; venueId: string };

export function createManagerFor(db: Db, { userId, venueId }: CreateManagerForArguments) {
  return addVenueManager(db, { userId, venueId });
}

type GiveDepartmentAccessArguments = { userId: string; departmentId: string; level: DepartmentAccessLevel };

export function giveDepartmentAccess(db: Db, { userId, departmentId, level }: GiveDepartmentAccessArguments) {
  return db.departmentAccess.create({ data: { userId, departmentId, level } });
}

export function firstDepartmentOf(db: Db, venueId: string) {
  return db.department.findFirstOrThrow({
    where: { venueId },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
  });
}

export async function firstDepartmentPath(db: Db, venueId: string) {
  return `/api/venues/${venueId}/departments/${(await firstDepartmentOf(db, venueId)).id}`;
}

type CreateDepartmentArguments = { venueId: string; name: string; archivedAt?: Date; closeDownMinutes?: number };

export function createDepartment(db: Db, { venueId, name, archivedAt, closeDownMinutes }: CreateDepartmentArguments) {
  return db.department.create({
    data: {
      venueId,
      name,
      nameKey: departmentNameKey(name),
      ...(archivedAt && { archivedAt }),
      ...(closeDownMinutes !== undefined && { closeDownMinutes }),
    },
  });
}

export function moveVenueToFree(db: Db, venueId: string) {
  return db.venue.update({ where: { id: venueId }, data: { plan: Plan.free } });
}

export function moveVenueToPro(db: Db, venueId: string) {
  return db.venue.update({ where: { id: venueId }, data: { plan: Plan.pro } });
}

export function moveVenueToPreview(db: Db, venueId: string) {
  return db.venue.update({ where: { id: venueId }, data: { plan: Plan.preview } });
}

export interface SeedStaffMember {
  name: string;
  role: string;
  email: string | null;
  phone: string | null;
}

type CreateRoleArguments = { venueId: string; name: string; departmentId?: string };

export async function createRole(db: Db, { venueId, name, departmentId }: CreateRoleArguments) {
  const roleDepartmentId = departmentId ?? (await firstDepartmentOf(db, venueId)).id;
  return db.role.create({ data: { venueId, departmentId: roleDepartmentId, name, nameKey: roleNameKey(name) } });
}

type RoleForArguments = { venueId: string; name: string };

export async function roleFor(db: Db, { venueId, name }: RoleForArguments) {
  const nameKey = roleNameKey(name);
  return db.role.upsert({
    where: { venueId_nameKey: { venueId, nameKey } },
    create: { venueId, departmentId: (await firstDepartmentOf(db, venueId)).id, name, nameKey },
    update: {},
  });
}

type CreateShiftNeedArguments = { venueId: string; roleName: string };

export async function createShiftNeed(db: Db, { venueId, roleName }: CreateShiftNeedArguments) {
  const role = await roleFor(db, { venueId, name: roleName });
  return db.shiftNeed.create({ data: { venueId, roleId: role.id, weekday: 2, headcount: 1 } });
}

async function createStaffMemberWithUsualRole(
  db: Db,
  venueId: string,
  { role, ...details }: SeedStaffMember & { archivedAt?: Date },
) {
  const usualRole = await roleFor(db, { venueId, name: role });
  return db.staffMember.create({
    data: { ...details, venueId, usualRoleId: usualRole.id, roles: { create: { roleId: usualRole.id } } },
  });
}

export function createActiveStaffMember(db: Db, venueId: string, details: SeedStaffMember) {
  return createStaffMemberWithUsualRole(db, venueId, details);
}

export function createArchivedStaffMember(db: Db, venueId: string, details: Omit<SeedStaffMember, 'email'>) {
  return createStaffMemberWithUsualRole(db, venueId, {
    ...details,
    email: null,
    archivedAt: new Date('2026-01-01T00:00:00.000Z'),
  });
}

interface InDepartment {
  departmentId?: string | undefined;
}

async function departmentIdOf(db: Db, venueId: string, { departmentId }: InDepartment) {
  return departmentId ?? (await firstDepartmentOf(db, venueId)).id;
}

export async function createRotaFor(
  db: Db,
  { venueId, weekStart, departmentId }: { venueId: string; weekStart: string } & InDepartment,
) {
  return db.rota.create({
    data: {
      venueId,
      departmentId: await departmentIdOf(db, venueId, { departmentId }),
      weekStart: new Date(`${weekStart}T00:00:00Z`),
    },
  });
}

type ShiftRoleArguments = { venueId: string; staffMemberId: string; role?: string | undefined };

async function shiftRole(db: Db, { venueId, staffMemberId, role }: ShiftRoleArguments) {
  if (role) {
    return roleFor(db, { venueId, name: role });
  }
  const { usualRole } = await db.staffMember.findUniqueOrThrow({
    where: { id: staffMemberId },
    include: { usualRole: true },
  });
  return usualRole;
}

type CreateShiftArguments = {
  rota: { id: string; venueId: string; status?: string };
  staffMemberId: string;
  startsAt: string;
  endsAt: string;
  role?: string;
  untilClose?: boolean;
  notified?: boolean;
};

export async function createShift(
  db: Db,
  {
    rota,
    staffMemberId,
    startsAt,
    endsAt,
    role,
    untilClose = false,
    notified: told = rota.status === 'published',
  }: CreateShiftArguments,
) {
  const notified = told
    ? {
        notifiedStaffMemberId: staffMemberId,
        notifiedStartsAt: new Date(startsAt),
        notifiedEndsAt: new Date(endsAt),
        notifiedUntilClose: untilClose,
      }
    : {};
  const { id: roleId, departmentId } = await shiftRole(db, {
    venueId: rota.venueId,
    staffMemberId,
    role,
  });
  await db.rotaRow.createMany({ data: [{ rotaId: rota.id, staffMemberId }], skipDuplicates: true });
  return db.shift.create({
    data: {
      venueId: rota.venueId,
      rotaId: rota.id,
      departmentId,
      staffMemberId,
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
  { venueId, weekStart, departmentId }: { venueId: string; weekStart: string } & InDepartment,
) {
  return db.rota.create({
    data: {
      venueId,
      departmentId: await departmentIdOf(db, venueId, { departmentId }),
      weekStart: new Date(`${weekStart}T00:00:00Z`),
      status: 'published',
      publishedAt: new Date(`${weekStart}T00:00:00Z`),
    },
  });
}
