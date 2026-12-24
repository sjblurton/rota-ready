import type { ShiftResponseRequest } from '@rota-ready/shared';
import { ShiftResponse } from '#src/generated/prisma/client.js';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import { findPublishedShiftShownTo } from '#src/modules/shift-notifications/shift-notification-data.js';
import { answerShownShift, type AnsweredShift } from '#src/modules/staff-links/answer-shown-shift.js';
import type { LinkedStaffMember } from '#src/modules/staff-links/staff-link-service.js';
import { liveMatchesNotified } from '#src/modules/shift-notifications/shift-notification.js';

const NEVER_SHOWN = { startsAt: '1970-01-01T00:00:00.000Z', endsAt: '1970-01-01T00:00:00.000Z', untilClose: false };

type CreateRespondToShiftServiceArguments = { db: Db; clock: Clock };

type ShownBeforeDeployArguments = { staffMemberId: string; shiftId: string };

function answerOf(request: ShiftResponseRequest, now: Date) {
  if (request.response === ShiftResponse.declined) {
    return { coverAskedAt: now, coverReason: request.declineReason, declineReason: null };
  }
  return { response: request.response, declineReason: null, respondedAt: now, coverAskedAt: null, coverReason: null };
}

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
  ): Promise<AnsweredShift> {
    const now = clock.now();
    const shown = request.shown ?? (await shownBeforeDeploy({ staffMemberId: staffMember.id, shiftId }));
    return answerShownShift(db, {
      staffMemberId: staffMember.id,
      shiftId,
      shown: shown ?? NEVER_SHOWN,
      instant: now,
      data: answerOf(request, now),
    });
  };
}

export type RespondToShiftService = ReturnType<typeof createRespondToShiftService>;
