import type { Db } from '#src/lib/db.js';
import { findAPublishedRota } from './get-published-week-data.js';

export function createGetPublishedWeekService({ db }: { db: Db }) {
  return async function getPublishedWeek(venueId: string) {
    return { hasPublishedWeek: (await findAPublishedRota(db, venueId)) !== null };
  };
}

export type GetPublishedWeekService = ReturnType<typeof createGetPublishedWeekService>;
