import type { CoverRequestBody } from '@rota-ready/shared';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import { answerShownShift, type AnsweredShift } from '#src/modules/staff-links/answer-shown-shift.js';
import type { LinkedStaffMember } from '#src/modules/staff-links/staff-link-service.js';

type CreateSetCoverRequestServiceArguments = { db: Db; clock: Clock };

export function createSetCoverRequestService({ db, clock }: CreateSetCoverRequestServiceArguments) {
  return async function setCoverRequest(
    staffMember: LinkedStaffMember,
    shiftId: string,
    request: CoverRequestBody,
  ): Promise<AnsweredShift> {
    const now = clock.now();
    return answerShownShift(db, {
      staffMemberId: staffMember.id,
      shiftId,
      shown: request.shown,
      instant: now,
      data: {
        coverAskedAt: request.asking ? now : null,
        coverReason: request.asking ? request.reason : null,
        declineReason: null,
      },
    });
  };
}

export type SetCoverRequestService = ReturnType<typeof createSetCoverRequestService>;
