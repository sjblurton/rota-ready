import { apiErrorCode, type ShiftTimesResponse } from '@rota-ready/shared';
import { ShiftResponse } from '#src/generated/prisma/client.js';
import type { Db } from '#src/lib/db.js';
import { refuse, type Refused } from '#src/lib/service-result.js';
import {
  answerShiftShownToStartingAfter,
  clearPreviousTimesShownTo,
  findPublishedShiftShownTo,
  findPublishedShiftShownToWithDetails,
  markDeclinedShiftSeen,
} from '#src/modules/shift-notifications/shift-notification-data.js';
import { shownToStaff, type ShownToStaff } from '#src/modules/shift-notifications/shift-notification.js';
import type { StaffLinkShift } from './staff-link-data.js';

type AnswerShownShiftArguments = {
  staffMemberId: string;
  shiftId: string;
  shown: ShiftTimesResponse;
  instant: Date;
  data: Parameters<typeof answerShiftShownToStartingAfter>[2];
};

export type AnsweredShift =
  Refused<'not_found' | 'shift_started' | 'shift_changed'> | { ok: true; shift: ShownToStaff<StaffLinkShift> };

export async function answerShownShift(
  db: Db,
  { staffMemberId, shiftId, shown, instant, data }: AnswerShownShiftArguments,
): Promise<AnsweredShift> {
  const answered = await db.$transaction(async (tx) => {
    const updated = await answerShiftShownToStartingAfter(tx, { staffMemberId, shiftId, shown, instant }, data);
    if (!updated) {
      return null;
    }
    await markDeclinedShiftSeen(tx, shiftId);
    if (data.response === ShiftResponse.confirmed) {
      await clearPreviousTimesShownTo(tx, { staffMemberId, shiftId });
    }
    return findPublishedShiftShownToWithDetails(tx, { staffMemberId, shiftId });
  });
  if (!answered) {
    const stored = await findPublishedShiftShownTo(db, { staffMemberId, shiftId });
    const shownNow = stored && shownToStaff(stored);
    if (!shownNow) {
      return refuse(apiErrorCode.not_found);
    }
    return refuse(shownNow.startsAt <= instant ? apiErrorCode.shift_started : apiErrorCode.shift_changed);
  }
  const shift = shownToStaff(answered);
  return shift ? { ok: true, shift } : refuse(apiErrorCode.not_found);
}
