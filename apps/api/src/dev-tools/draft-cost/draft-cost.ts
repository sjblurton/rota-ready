import type { TokensUsed } from '#src/lib/answer-model.js';

export const DRAFT_PRICES_PER_MILLION_TOKENS = {
  input: 2,
  output: 10,
  cacheRead: 0.1,
  cacheWrite: 2.5,
} as const;

const TOKENS_PER_PRICE_UNIT = 1_000_000;

export function costOfTokens(tokens: TokensUsed): number {
  return (
    (tokens.inputTokens * DRAFT_PRICES_PER_MILLION_TOKENS.input +
      tokens.outputTokens * DRAFT_PRICES_PER_MILLION_TOKENS.output +
      tokens.cacheReadTokens * DRAFT_PRICES_PER_MILLION_TOKENS.cacheRead +
      tokens.cacheWriteTokens * DRAFT_PRICES_PER_MILLION_TOKENS.cacheWrite) /
    TOKENS_PER_PRICE_UNIT
  );
}

export interface DraftRunTokens extends TokensUsed {
  startedAt: Date;
}

export function costPerDay(runs: DraftRunTokens[]): { day: string; drafts: number; cost: number }[] {
  const days = new Map<string, { drafts: number; cost: number }>();
  for (const run of runs) {
    const day = run.startedAt.toISOString().slice(0, 10);
    const total = days.get(day) ?? { drafts: 0, cost: 0 };
    days.set(day, { drafts: total.drafts + 1, cost: total.cost + costOfTokens(run) });
  }
  return [...days].map(([day, total]) => ({ day, ...total })).sort((a, b) => a.day.localeCompare(b.day));
}

export function dollars(amount: number): string {
  return `$${amount.toFixed(4)}`;
}
