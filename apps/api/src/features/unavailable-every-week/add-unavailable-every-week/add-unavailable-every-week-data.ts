import type { UnavailableEveryWeek, UnavailableEveryWeekRequest } from '@rota-ready/shared';
import type { DbClient } from '#src/lib/db.js';
import { timeOfDay } from '#src/features/opening-hours/opening-hours-data.js';
import {
  unavailableEveryWeekColumns,
  unavailableEveryWeekOf,
} from '#src/features/unavailable-every-week/unavailable-every-week-data.js';

export async function createUnavailableEveryWeek(
  db: DbClient,
  staffMemberId: string,
  { days, startsAt, endsAt }: UnavailableEveryWeekRequest,
): Promise<UnavailableEveryWeek> {
  return unavailableEveryWeekOf(
    await db.unavailableEveryWeek.create({
      data: {
        staffMemberId,
        days,
        startsAt: startsAt && timeOfDay(startsAt),
        endsAt: endsAt && timeOfDay(endsAt),
      },
      select: unavailableEveryWeekColumns,
    }),
  );
}
