import { USAGE_LONG_WINDOW_DAYS, type OperatorVenue } from '@rota-ready/shared';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import { countRecordsByVenueSince, findLastActiveByVenue, findVenuesWithPlan } from './list-venues-data.js';

const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

type CreateListVenuesServiceArguments = { db: Db; clock: Clock };

export function createListVenuesService({ db, clock }: CreateListVenuesServiceArguments) {
  return async function listVenues(): Promise<OperatorVenue[]> {
    const since = new Date(clock.now().getTime() - USAGE_LONG_WINDOW_DAYS * MILLISECONDS_PER_DAY);
    const [venues, lastActive, counts] = await Promise.all([
      findVenuesWithPlan(db),
      findLastActiveByVenue(db),
      countRecordsByVenueSince(db, since),
    ]);
    return venues
      .map(({ id, name, plan }) => ({
        id,
        name,
        plan,
        lastActiveAt: lastActive.get(id)?.toISOString() ?? null,
        eventsLast30Days: counts.get(id) ?? 0,
      }))
      .toSorted((a, b) => (b.lastActiveAt ?? '').localeCompare(a.lastActiveAt ?? '') || a.name.localeCompare(b.name));
  };
}

export type ListVenuesService = ReturnType<typeof createListVenuesService>;
