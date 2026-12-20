import { apiErrorCode, type DraftAllowance } from '@rota-ready/shared';
import type { Venue } from '#src/generated/prisma/client.js';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import { reply } from '#src/contracts/endpoint.js';
import { refuse } from '#src/lib/service-result.js';
import type { DraftAvailability } from '#src/modules/draft/draft-availability.js';
import type { DraftSettings } from '#src/modules/draft/draft-settings.js';
import { calendarMonthOf, countDraftsOfVenueBetween, hasDraftCover } from '#src/modules/draft/draft-limits.js';
import type { RotaDepartment } from '#src/modules/rotas/rota-data.js';

export interface DraftAllowanceServiceDependencies {
  db: Db;
  clock: Clock;
  isAvailableFor: DraftAvailability;
  draftSettings: DraftSettings;
}

export function createDraftAllowanceService({
  db,
  clock,
  isAvailableFor,
  draftSettings,
}: DraftAllowanceServiceDependencies) {
  return async function draftAllowance(venue: Venue, department: RotaDepartment, weekStart: string) {
    if (!isAvailableFor(venue)) {
      return refuse(apiErrorCode.draft_unavailable);
    }
    const { from, to } = calendarMonthOf(clock.now(), venue.timeZone);
    const [drafted, hasCover] = await Promise.all([
      countDraftsOfVenueBetween(db, { venueId: venue.id, from, to }),
      hasDraftCover(db, department, weekStart),
    ]);
    const allowance: DraftAllowance = {
      draftsLeft: Math.max(0, draftSettings.draftsPerMonth - drafted),
      draftsPerMonth: draftSettings.draftsPerMonth,
      needsCover: !hasCover,
    };
    return reply(allowance);
  };
}

export type DraftAllowanceService = ReturnType<typeof createDraftAllowanceService>;
