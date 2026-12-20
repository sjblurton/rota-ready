import { apiErrorCode, type ShiftResponseRequest } from '@rota-ready/shared';
import { ShiftResponse } from '#src/generated/prisma/client.js';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import { refuse, type Refused } from '#src/lib/service-result.js';
import {
  answerShiftShownToStartingAfter,
  clearPreviousTimesShownTo,
  findPublishedShiftShownTo,
  findPublishedShiftShownToWithDetails,
} from '#src/modules/shift-notifications/shift-notification-data.js';
import type { StaffLinkShift } from '#src/modules/staff-links/staff-link-data.js';
import type { LinkedStaffMember } from '#src/modules/staff-links/staff-link-service.js';
import {
  liveMatchesNotified,
  shownToStaff,
  type ShownToStaff,
} from '#src/modules/shift-notifications/shift-notification.js';

const NEVER_SHOWN = { startsAt: '1970-01-01T00:00:00.000Z', endsAt: '1970-01-01T00:00:00.000Z', untilClose: false };

type CreateRespondToShiftServiceArguments = { db: Db; clock: Clock };

type ShownBeforeDeployArguments = { staffMemberId: string; shiftId: string };

export function createRespondToShiftService({ db, clock }: CreateRespondToShiftServiceArguments) {
  async function shownBeforeDeploy({ staffMemberId, shiftId }: ShownBeforeDeployArguments) {
    const stored = await findPublishedShiftShownTo(db, { staffMemberId, shiftId });
    const times = stored && liveMatchesNotified(stored);
    if (!times) {
      return null;
    }
    return { startsAt: times.startsAt.toISOString(), endsAt: times.endsAt.toISOString(), untilClose: times.untilClose };
  }

  return async function respondToShift(
    staffMember: LinkedStaffMember,
    shiftId: string,
    request: ShiftResponseRequest,
  ): Promise<
    Refused<'not_found' | 'shift_started' | 'shift_changed'> | { ok: true; shift: ShownToStaff<StaffLinkShift> }
  > {
    const now = clock.now();
    const shown = request.shown ?? (await shownBeforeDeploy({ staffMemberId: staffMember.id, shiftId }));
    const answered = await db.$transaction(async (tx) => {
      const updated = await answerShiftShownToStartingAfter(
        tx,
        { staffMemberId: staffMember.id, shiftId, shown: shown ?? NEVER_SHOWN, instant: now },
        {
          response: request.response,
          declineReason: request.response === ShiftResponse.declined ? request.declineReason : null,
          respondedAt: now,
        },
      );
      if (!updated) {
        return null;
      }
      await clearPreviousTimesShownTo(tx, { staffMemberId: staffMember.id, shiftId });
      return findPublishedShiftShownToWithDetails(tx, { staffMemberId: staffMember.id, shiftId });
    });
    if (!answered) {
      const stored = await findPublishedShiftShownTo(db, { staffMemberId: staffMember.id, shiftId });
      const shownNow = stored && shownToStaff(stored);
      if (!shownNow) {
        return refuse(apiErrorCode.not_found);
      }
      return refuse(shownNow.startsAt <= now ? apiErrorCode.shift_started : apiErrorCode.shift_changed);
    }
    const shift = shownToStaff(answered);
    return shift ? { ok: true, shift } : refuse(apiErrorCode.not_found);
  };
}

export type RespondToShiftService = ReturnType<typeof createRespondToShiftService>;
