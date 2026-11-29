import { roleNameKey } from '@rota-ready/shared';
import { randomUUID } from 'node:crypto';
import { Plan } from '#src/generated/prisma/client.js';
import type { Db } from '#src/lib/db.js';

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
  }: { name?: string; timeZone?: string; plan?: Plan; closeDownMinutes?: number } = {},
) {
  return db.venue.create({
    data: {
      name,
      timeZone,
      plan,
      ...(closeDownMinutes !== undefined && { closeDownMinutes }),
      members: { create: { userId: user.id, role: 'owner' } },
    },
  });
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
  email: string;
  phone: string | null;
}

export function createRole(db: Db, venue: { id: string }, name: string) {
  return db.role.create({ data: { venueId: venue.id, name, nameKey: roleNameKey(name) } });
}

export function roleFor(db: Db, venue: { id: string }, name: string) {
  const nameKey = roleNameKey(name);
  return db.role.upsert({
    where: { venueId_nameKey: { venueId: venue.id, nameKey } },
    create: { venueId: venue.id, name, nameKey },
    update: {},
  });
}

async function createStaffMemberWithUsualRole(
  db: Db,
  venue: { id: string },
  { role, ...details }: Omit<SeedStaffMember, 'email'> & { email: string | null; archivedAt?: Date },
) {
  const usualRole = await roleFor(db, venue, role);
  return db.staffMember.create({
    data: { ...details, venueId: venue.id, usualRoleId: usualRole.id, roles: { create: { roleId: usualRole.id } } },
  });
}

export function createActiveStaffMember(db: Db, venue: { id: string }, details: SeedStaffMember) {
  return createStaffMemberWithUsualRole(db, venue, details);
}

export function createArchivedStaffMember(
  db: Db,
  venue: { id: string },
  details: Omit<SeedStaffMember, 'email'>,
) {
  return createStaffMemberWithUsualRole(db, venue, {
    ...details,
    email: null,
    archivedAt: new Date('2026-01-01T00:00:00.000Z'),
  });
}

export function createRotaFor(db: Db, venue: { id: string }, weekStart: string) {
  return db.rota.create({
    data: { venueId: venue.id, weekStart: new Date(`${weekStart}T00:00:00Z`) },
  });
}

async function shiftRoleId(db: Db, venueId: string, staffMemberId: string, role?: string) {
  if (role) return (await roleFor(db, { id: venueId }, role)).id;
  return (await db.staffMember.findUniqueOrThrow({ where: { id: staffMemberId } })).usualRoleId;
}

export async function createShift(
  db: Db,
  rota: { id: string; venueId: string },
  staffMember: { id: string },
  {
    startsAt,
    endsAt,
    role,
    untilClose = false,
  }: { startsAt: string; endsAt: string; role?: string; untilClose?: boolean },
) {
  return db.shift.create({
    data: {
      venueId: rota.venueId,
      rotaId: rota.id,
      staffMemberId: staffMember.id,
      startsAt: new Date(startsAt),
      endsAt: new Date(endsAt),
      untilClose,
      roleId: await shiftRoleId(db, rota.venueId, staffMember.id, role),
    },
  });
}

export function createPublishedRotaFor(db: Db, venue: { id: string }, weekStart: string) {
  return db.rota.create({
    data: {
      venueId: venue.id,
      weekStart: new Date(`${weekStart}T00:00:00Z`),
      status: 'published',
      publishedAt: new Date(`${weekStart}T00:00:00Z`),
    },
  });
}
