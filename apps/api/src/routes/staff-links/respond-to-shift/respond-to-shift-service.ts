import { apiErrorCode, type ShiftResponseRequest } from '@rota-ready/shared';
import { ShiftResponse } from '#src/generated/prisma/client.js';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import { refuse, type Refused } from '#src/lib/service-result.js';
import {
  answerShiftShownToStartingAfter,
  clearPreviousTimesShownTo,
  findPublishedShiftShownTo,
} from '#src/modules/shift-notifications/shift-notification-data.js';
import type { StaffLinkShift } from '#src/modules/staff-links/staff-link-data.js';
import type { LinkedStaffMember } from '#src/modules/staff-links/staff-link-service.js';
import { shownToStaff } from '#src/modules/shift-notifications/shift-notification.js';
import { findShift } from './respond-to-shift-data.js';

export function createRespondToShiftService({ db, clock }: { db: Db; clock: Clock }) {
  return async function respondToShift(
    staffMember: LinkedStaffMember,
    shiftId: string,
    request: ShiftResponseRequest,
  ): Promise<{ ok: true; shift: StaffLinkShift } | Refused<'not_found' | 'shift_started' | 'shift_changed'>> {
    const now = clock.now();
    const answered = await db.$transaction(async (tx) => {
      const updated = await answerShiftShownToStartingAfter(
        tx,
        { staffMemberId: staffMember.id, shiftId, shown: request.shown, instant: now },
        {
          response: request.response,
          declineReason: request.response === ShiftResponse.declined ? request.declineReason : null,
          respondedAt: now,
        },
      );
      if (updated) await clearPreviousTimesShownTo(tx, staffMember.id, shiftId);
      return updated;
    });
    if (!answered) {
      const stored = await findPublishedShiftShownTo(db, staffMember.id, shiftId);
      const shownNow = stored && shownToStaff(stored);
      if (!shownNow) return refuse(apiErrorCode.not_found);
      return refuse(shownNow.startsAt <= now ? apiErrorCode.shift_started : apiErrorCode.shift_changed);
    }
    const shift = shownToStaff(await findShift(db, shiftId));
    return shift ? { ok: true, shift } : refuse(apiErrorCode.not_found);
  };
}

export type RespondToShiftService = ReturnType<typeof createRespondToShiftService>;
