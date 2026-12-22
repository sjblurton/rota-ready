import { RotaStatus, ShiftResponse, type Prisma } from '#src/generated/prisma/client.js';
import type { ShiftTimesResponse } from '@rota-ready/shared';
import type { DbClient } from '#src/lib/db.js';
import { withShiftRole, type NotifiedShiftTimes } from '#src/modules/shifts/shift-data.js';
import { withRoleDepartmentAndRota } from '#src/modules/staff-links/staff-link-data.js';
import type { SentUpdate } from './shift-notification.js';

function notifiedColumns(notified: NotifiedShiftTimes | null) {
  return {
    notifiedStaffMemberId: notified?.staffMemberId ?? null,
    notifiedStartsAt: notified?.startsAt ?? null,
    notifiedEndsAt: notified?.endsAt ?? null,
    notifiedUntilClose: notified?.untilClose ?? false,
  };
}

function previousColumns(previous: NotifiedShiftTimes | null) {
  return {
    previousStaffMemberId: previous?.staffMemberId ?? null,
    previousStartsAt: previous?.startsAt ?? null,
    previousEndsAt: previous?.endsAt ?? null,
    previousUntilClose: previous?.untilClose ?? false,
  };
}

function publishedShiftNotShownTo(staffMemberId: string) {
  return {
    rota: { status: RotaStatus.published },
    OR: [{ notifiedStaffMemberId: null }, { notifiedStaffMemberId: { not: staffMemberId } }],
  };
}

export function markShiftsOfRotaNotified(db: DbClient, rotaId: string) {
  return db.$executeRaw`
    UPDATE shifts
    SET notified_staff_member_id = staff_member_id, notified_starts_at = starts_at, notified_ends_at = ends_at,
      notified_until_close = until_close
    WHERE rota_id = ${rotaId}::uuid
  `;
}

export function findNotifiedShiftsOfRota(db: DbClient, rotaId: string) {
  return db.shift.findMany({
    where: { rotaId, notifiedStaffMemberId: { not: null } },
    orderBy: [{ notifiedStartsAt: 'asc' }, { createdAt: 'asc' }],
  });
}

export function findLiveAndNotifiedShiftsOfRota(db: DbClient, rotaId: string) {
  return db.shift.findMany({
    where: { rotaId, OR: [{ deletedAt: null }, { notifiedStaffMemberId: { not: null } }] },
    orderBy: [{ startsAt: 'asc' }, { createdAt: 'asc' }],
    include: withShiftRole,
  });
}

export async function writeSentUpdate(
  db: DbClient,
  shiftId: string,
  { nowNotified, notifiedBefore, removal }: SentUpdate,
) {
  if (removal) {
    const { staffMemberId, startsAt, endsAt, untilClose } = removal;
    await db.shiftRemoval.upsert({
      where: { shiftId_staffMemberId: { shiftId, staffMemberId } },
      create: { shiftId, staffMemberId, startsAt, endsAt, untilClose },
      update: { startsAt, endsAt, untilClose },
    });
  }
  await db.shift.update({
    where: { id: shiftId },
    data: {
      ...previousColumns(notifiedBefore),
      ...notifiedColumns(nowNotified),
      ...(nowNotified && { response: ShiftResponse.pending, declineReason: null, respondedAt: null }),
    },
  });
}

type ShiftAtVersion = { id: string; heldVersion?: number | undefined };

function shiftAtVersion({ id, heldVersion }: ShiftAtVersion) {
  return { id, ...(heldVersion !== undefined && { version: heldVersion }) };
}

export async function hardDeleteShift(db: DbClient, shift: ShiftAtVersion) {
  const { count } = await db.shift.deleteMany({ where: shiftAtVersion(shift) });
  return count === 1;
}

type SoftDeleteShiftArguments = ShiftAtVersion & { deletedAt: Date };

export async function softDeleteShift(db: DbClient, { deletedAt, ...shift }: SoftDeleteShiftArguments) {
  const { count } = await db.shift.updateMany({ where: shiftAtVersion(shift), data: { deletedAt } });
  return count === 1;
}

export function findSentRemovalsStartingAfter(db: DbClient, staffMemberId: string, instant: Date) {
  return db.shiftRemoval.findMany({
    where: {
      staffMemberId,
      startsAt: { gt: instant },
      shift: publishedShiftNotShownTo(staffMemberId),
    },
  });
}

export function deleteRemovedShiftsOfVenues(db: DbClient, venue: Prisma.VenueWhereInput) {
  return db.shiftRemoval.deleteMany({ where: { staffMember: { venue } } });
}

type ClearPreviousTimesShownToArguments = { staffMemberId: string; shiftId: string };

export function clearPreviousTimesShownTo(
  db: DbClient,
  { staffMemberId, shiftId }: ClearPreviousTimesShownToArguments,
) {
  return db.shift.updateMany({
    where: { id: shiftId, previousStaffMemberId: staffMemberId },
    data: previousColumns(null),
  });
}

type PublishedShiftShownToArguments = { staffMemberId: string; shiftId: string };

function publishedShiftShownTo({ staffMemberId, shiftId }: PublishedShiftShownToArguments) {
  return { id: shiftId, notifiedStaffMemberId: staffMemberId, rota: { status: RotaStatus.published } };
}

type FindPublishedShiftShownToArguments = { staffMemberId: string; shiftId: string };

export function findPublishedShiftShownTo(
  db: DbClient,
  { staffMemberId, shiftId }: FindPublishedShiftShownToArguments,
) {
  return db.shift.findFirst({ where: publishedShiftShownTo({ staffMemberId, shiftId }) });
}

type FindPublishedShiftShownToWithDetailsArguments = { staffMemberId: string; shiftId: string };

export function findPublishedShiftShownToWithDetails(
  db: DbClient,
  { staffMemberId, shiftId }: FindPublishedShiftShownToWithDetailsArguments,
) {
  return db.shift.findFirst({
    where: publishedShiftShownTo({ staffMemberId, shiftId }),
    include: withRoleDepartmentAndRota,
  });
}

export function findShiftsShownToEndingAfter(db: DbClient, staffMemberId: string, instant: Date) {
  return db.shift.findMany({
    where: {
      notifiedStaffMemberId: staffMemberId,
      rota: { status: RotaStatus.published },
      OR: [
        { notifiedEndsAt: { gt: instant } },
        { notifiedUntilClose: true, untilClose: true, endsAt: { gt: instant } },
      ],
    },
    orderBy: [{ notifiedStartsAt: 'asc' }, { createdAt: 'asc' }],
    include: withRoleDepartmentAndRota,
  });
}

type AnswerShiftShownToStartingAfterArguments = {
  staffMemberId: string;
  shiftId: string;
  shown: ShiftTimesResponse;
  instant: Date;
  onlyPending?: boolean;
};

export async function answerShiftShownToStartingAfter(
  db: DbClient,
  {
    staffMemberId,
    shiftId,
    shown: { startsAt, endsAt, untilClose },
    instant,
    onlyPending,
  }: AnswerShiftShownToStartingAfterArguments,
  data: Pick<Prisma.ShiftUpdateManyMutationInput, 'response' | 'declineReason' | 'respondedAt'>,
) {
  const { count } = await db.shift.updateMany({
    where: {
      ...publishedShiftShownTo({ staffMemberId, shiftId }),
      ...(onlyPending && { response: ShiftResponse.pending }),
      notifiedStartsAt: { equals: new Date(startsAt), gt: instant },
      notifiedUntilClose: untilClose,
      ...(!untilClose && { notifiedEndsAt: new Date(endsAt) }),
    },
    data,
  });
  return count === 1;
}

export function findShiftsOfPublishedRotasOfDepartment(db: DbClient, departmentId: string) {
  return db.shift.findMany({ where: { departmentId, rota: { status: RotaStatus.published } } });
}

type FindRotaIdsOfShiftsShownToArguments = { staffMemberId: string; shiftIds: string[] };

export async function findRotaIdsOfShiftsShownTo(
  db: DbClient,
  { staffMemberId, shiftIds }: FindRotaIdsOfShiftsShownToArguments,
) {
  const shifts = await db.shift.findMany({
    where: { id: { in: shiftIds }, notifiedStaffMemberId: staffMemberId, rota: { status: RotaStatus.published } },
    select: { rotaId: true },
  });
  return [...new Set(shifts.map(({ rotaId }) => rotaId))];
}

type FindStartsOfShiftsLastToldToArguments = {
  staffMemberId: string;
  venueId: string;
  startingBetween: { from: Date; to: Date };
};

export async function findStartsOfShiftsLastToldTo(
  db: DbClient,
  { staffMemberId, venueId, startingBetween }: FindStartsOfShiftsLastToldToArguments,
) {
  const shifts = await db.shift.findMany({
    where: {
      notifiedStaffMemberId: staffMemberId,
      venueId,
      response: { not: ShiftResponse.declined },
      rota: { status: RotaStatus.published },
      notifiedStartsAt: { gte: startingBetween.from, lt: startingBetween.to },
    },
    select: { notifiedStartsAt: true },
  });
  return shifts.flatMap(({ notifiedStartsAt }) => notifiedStartsAt ?? []);
}
