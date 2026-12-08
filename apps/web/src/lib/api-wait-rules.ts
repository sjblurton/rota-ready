const API_SLEEPS_AFTER_MS = 15 * 60_000;
const KEEP_AWAKE_AFTER_MS = 14 * 60_000;
const AWAKE_GIVE_UP_AFTER_MS = 10_000;
const MAYBE_ASLEEP_GIVE_UP_AFTER_MS = 90_000;
const STARTING_UP_AFTER_MS = 5_000;

export type WaitRules = {
  startingUpAfterMs: number | undefined;
  giveUpAfterMs: number;
};

type ApiWarmth = {
  apiSleeps: boolean;
  lastAnsweredAt: number | undefined;
  now: number;
};

type KeepAwake = {
  apiSleeps: boolean;
  lastCalledAt: number | undefined;
  now: number;
};

function isApiAwake({ apiSleeps, lastAnsweredAt, now }: ApiWarmth) {
  if (!apiSleeps) return true;
  return lastAnsweredAt !== undefined && now - lastAnsweredAt < API_SLEEPS_AFTER_MS;
}

export function waitRulesFor(warmth: ApiWarmth): WaitRules {
  if (isApiAwake(warmth)) return { startingUpAfterMs: undefined, giveUpAfterMs: AWAKE_GIVE_UP_AFTER_MS };
  return { startingUpAfterMs: STARTING_UP_AFTER_MS, giveUpAfterMs: MAYBE_ASLEEP_GIVE_UP_AFTER_MS };
}

export function keepAwakePingDelayMs({ apiSleeps, lastCalledAt, now }: KeepAwake) {
  if (!apiSleeps || lastCalledAt === undefined) return undefined;
  return Math.max(0, lastCalledAt + KEEP_AWAKE_AFTER_MS - now);
}
