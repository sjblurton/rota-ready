import { describe, expect, it } from 'vitest';
import { costOfTokens, costPerDay, dollars } from './draft-cost.js';

const A_MILLION = 1_000_000;

describe('costOfTokens', () => {
  it('prices a million of each kind of token at Claude Sonnet 5.5 rates', () => {
    expect(
      costOfTokens({
        inputTokens: A_MILLION,
        outputTokens: A_MILLION,
        cacheReadTokens: A_MILLION,
        cacheWriteTokens: A_MILLION,
      }),
    ).toBeCloseTo(14.6);
  });

  it('costs nothing for no tokens', () => {
    expect(costOfTokens({ inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 })).toBe(0);
  });
});

describe('costPerDay', () => {
  it('adds up the drafts of each UTC day, oldest day first', () => {
    const tokens = { inputTokens: A_MILLION, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 };
    expect(
      costPerDay([
        { ...tokens, startedAt: new Date('2026-12-14T09:00:00Z') },
        { ...tokens, startedAt: new Date('2026-12-13T23:00:00Z') },
        { ...tokens, startedAt: new Date('2026-12-14T17:00:00Z') },
      ]),
    ).toEqual([
      { day: '2026-12-13', drafts: 1, cost: 2 },
      { day: '2026-12-14', drafts: 2, cost: 4 },
    ]);
  });
});

describe('dollars', () => {
  it('shows four decimal places', () => {
    expect(dollars(0.02346)).toBe('$0.0235');
  });
});
