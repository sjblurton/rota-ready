import { apiErrorCode, type ShiftTimesResponse } from '@rota-ready/shared';
import { ShiftResponse } from '#src/generated/prisma/client.js';
import type { Db } from '#src/lib/db.js';
import { refuse, type Refused } from '#src/lib/service-result.js';
import {
  answerShiftShownToStartingAfter,
  clearPreviousTimesShownTo,
  findPublishedShiftShownTo,
  findPublishedShiftShownToWithDetails,
} from '#src/modules/shift-notifications/shift-notification-data.js';
import { shownToStaff, type ShownToStaff } from '#src/modules/shift-notifications/shift-notification.js';
import type { StaffLinkShift } from './staff-link-data.js';

type AnswerShownShiftArguments = {
  staffMemberId: string;
  shiftId: string;
  shown: ShiftTimesResponse;
  instant: Date;
  coverRequest: { reason: string | null } | null;
};

export type AnsweredShift =
  Refused<'not_found' | 'shift_started' | 'shift_changed'> | { ok: true; shift: ShownToStaff<StaffLinkShift> };

type RefusalForArguments = { staffMemberId: string; shiftId: string; instant: Date };

async function refusalFor(db: Db, { staffMemberId, shiftId, instant }: RefusalForArguments) {
  const stored = await findPublishedShiftShownTo(db, { staffMemberId, shiftId });
  const shownNow = stored && shownToStaff(stored);
  if (!shownNow) {
    return refuse(apiErrorCode.not_found);
  }
  return refuse(shownNow.startsAt <= instant ? apiErrorCode.shift_started : apiErrorCode.shift_changed);
}

export async function answerShownShift(
  db: Db,
  { staffMemberId, shiftId, shown, instant, coverRequest }: AnswerShownShiftArguments,
): Promise<AnsweredShift> {
  const answer = {
    response: ShiftResponse.confirmed,
    respondedAt: instant,
    coverAskedAt: coverRequest && instant,
    coverReason: coverRequest && coverRequest.reason,
  };
  const answered = await db.$transaction(async (tx) => {
    const updated = await answerShiftShownToStartingAfter(tx, { staffMemberId, shiftId, shown, instant }, answer);
    if (!updated) {
      return null;
    }
    await clearPreviousTimesShownTo(tx, { staffMemberId, shiftId });
    return findPublishedShiftShownToWithDetails(tx, { staffMemberId, shiftId });
  });
  if (!answered) {
    return refusalFor(db, { staffMemberId, shiftId, instant });
  }
  const shift = shownToStaff(answered);
  return shift ? { ok: true, shift } : refuse(apiErrorCode.not_found);
}
