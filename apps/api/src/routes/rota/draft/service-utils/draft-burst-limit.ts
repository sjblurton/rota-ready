import type { Clock } from '#src/lib/clock.js';
import type { DraftSettings } from '#src/modules/draft/draft-settings.js';

const TEN_MINUTES_MS = 10 * 60 * 1000;

export function createDraftBurstLimit(
  clock: Clock,
  { draftsPerTenMinutes }: Pick<DraftSettings, 'draftsPerTenMinutes'>,
) {
  const draftedAtByUser = new Map<string, number[]>();

  return {
    tryToDraft(userId: string): boolean {
      const now = clock.now().getTime();
      const recent = (draftedAtByUser.get(userId) ?? []).filter((draftedAt) => now - draftedAt < TEN_MINUTES_MS);
      const isWithinLimit = recent.length < draftsPerTenMinutes;
      if (isWithinLimit) {
        recent.push(now);
      }
      draftedAtByUser.set(userId, recent);
      return isWithinLimit;
    },
  };
}
