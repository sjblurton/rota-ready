import type { ConfirmShownShiftsRequest } from '@rota-ready/shared';
import { ShiftResponse } from '#src/generated/prisma/client.js';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import { shareVenueUntilCommit } from '#src/modules/venues/venue-data.js';
import { lockRotasUntilCommit } from '#src/modules/rotas/rota-data.js';
import {
  answerShiftShownToStartingAfter,
  clearPreviousTimesShownTo,
  findRotaIdsOfShiftsShownTo,
} from '#src/modules/shift-notifications/shift-notification-data.js';

type CreateConfirmShownShiftsServiceArguments = { db: Db; clock: Clock };

type ConfirmShownShiftsArguments = {
  staffMemberId: string;
  venueId: string;
  shifts: ConfirmShownShiftsRequest['shifts'];
};

function inIdOrder(shifts: ConfirmShownShiftsRequest['shifts']) {
  const byId = new Map(shifts.map((shift) => [shift.shiftId, shift]));
  return [...byId.values()].toSorted((a, b) => a.shiftId.localeCompare(b.shiftId));
}

export function createConfirmShownShiftsService({ db, clock }: CreateConfirmShownShiftsServiceArguments) {
  return async function confirmShownShifts({ staffMemberId, venueId, shifts }: ConfirmShownShiftsArguments) {
    const now = clock.now();
    const ordered = inIdOrder(shifts);
    return db.$transaction(async (tx) => {
      const rotaIds = await findRotaIdsOfShiftsShownTo(tx, {
        staffMemberId,
        shiftIds: ordered.map(({ shiftId }) => shiftId),
      });
      await lockRotasUntilCommit(tx, rotaIds);
      await shareVenueUntilCommit(tx, venueId);
      const confirmedShiftIds: string[] = [];
      for (const { shiftId, shown } of ordered) {
        const confirmed = await answerShiftShownToStartingAfter(
          tx,
          { staffMemberId, shiftId, shown, instant: now, onlyPending: true },
          { response: ShiftResponse.confirmed, declineReason: null, respondedAt: now },
        );
        if (!confirmed) {
          continue;
        }
        await clearPreviousTimesShownTo(tx, { staffMemberId, shiftId });
        confirmedShiftIds.push(shiftId);
      }
      return confirmedShiftIds;
    });
  };
}

export type ConfirmShownShiftsService = ReturnType<typeof createConfirmShownShiftsService>;
