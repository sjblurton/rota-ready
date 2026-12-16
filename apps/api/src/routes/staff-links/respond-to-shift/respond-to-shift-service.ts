import { apiErrorCode, type ShiftResponseRequest } from '@rota-ready/shared';
import { ShiftResponse } from '#src/generated/prisma/client.js';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import { refuse, type Refused } from '#src/lib/service-result.js';
import { clearPreviousTimesShownTo } from '#src/modules/shift-notifications/shift-notification-data.js';
import type { StaffLinkShift } from '#src/modules/staff-links/staff-link-data.js';
import type { LinkedStaffMember } from '#src/modules/staff-links/staff-link-service.js';
import { publishedShiftExists } from '#src/modules/shifts/shift-data.js';
import { answerPublishedShiftStartingAfter, findShift } from './respond-to-shift-data.js';

export function createRespondToShiftService({ db, clock }: { db: Db; clock: Clock }) {
  return async function respondToShift(
    staffMember: LinkedStaffMember,
    shiftId: string,
    request: ShiftResponseRequest,
  ): Promise<{ ok: true; shift: StaffLinkShift } | Refused<'not_found' | 'shift_started'>> {
    const now = clock.now();
    const answered = await db.$transaction(async (tx) => {
      const updated = await answerPublishedShiftStartingAfter(
        tx,
        { staffMemberId: staffMember.id, shiftId, instant: now },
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
      const exists = await publishedShiftExists(db, staffMember.id, shiftId);
      return refuse(exists ? apiErrorCode.shift_started : apiErrorCode.not_found);
    }
    return { ok: true, shift: await findShift(db, shiftId) };
  };
}

export type RespondToShiftService = ReturnType<typeof createRespondToShiftService>;
