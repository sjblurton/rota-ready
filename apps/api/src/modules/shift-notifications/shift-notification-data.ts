import { RotaStatus, type Prisma } from '#src/generated/prisma/client.js';
import type { DbClient } from '#src/lib/db.js';
import type { NotifiedShiftTimes } from '#src/modules/shifts/shift-data.js';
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

function publishedShiftNoLongerWith(staffMemberId: string) {
  return {
    rota: { status: RotaStatus.published },
    OR: [{ deletedAt: { not: null } }, { staffMemberId: { not: staffMemberId } }],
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
    data: { ...previousColumns(notifiedBefore), ...notifiedColumns(nowNotified) },
  });
}

export function hardDeleteShift(db: DbClient, id: string) {
  return db.shift.delete({ where: { id } });
}

export function softDeleteShift(db: DbClient, id: string, deletedAt: Date) {
  return db.shift.update({ where: { id }, data: { deletedAt } });
}

export function findRemovedShiftsStartingAfter(db: DbClient, staffMemberId: string, instant: Date) {
  return db.shift.findMany({
    where: {
      ...publishedShiftNoLongerWith(staffMemberId),
      notifiedStaffMemberId: staffMemberId,
      notifiedStartsAt: { gt: instant },
    },
  });
}

export function findSentRemovalsStartingAfter(db: DbClient, staffMemberId: string, instant: Date) {
  return db.shiftRemoval.findMany({
    where: {
      staffMemberId,
      startsAt: { gt: instant },
      shift: publishedShiftNoLongerWith(staffMemberId),
    },
  });
}

export function deleteRemovedShiftsOfVenues(db: DbClient, venue: Prisma.VenueWhereInput) {
  return db.shiftRemoval.deleteMany({ where: { staffMember: { venue } } });
}

export function clearPreviousTimesShownTo(db: DbClient, staffMemberId: string, shiftId: string) {
  return db.shift.updateMany({
    where: { id: shiftId, previousStaffMemberId: staffMemberId },
    data: previousColumns(null),
  });
}
