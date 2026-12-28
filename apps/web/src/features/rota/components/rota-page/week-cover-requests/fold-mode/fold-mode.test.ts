import { describe, expect, it } from 'vitest';
import { foldModeAfter, foldModeOnToggle, type FoldMode } from './fold-mode';

function after(mode: FoldMode, ...counts: number[]) {
  let current = mode;
  for (const count of counts) {
    current = foldModeAfter(current, { count, isFirstLoad: false });
  }
  return current;
}

describe('when the Week loads with three requests', () => {
  it('folds them', () => {
    expect(after('nothing', 3)).toBe('closed');
  });
});

describe('when the other Departments are still loading', () => {
  it('shows nothing yet, so a list is never shown and then folded', () => {
    expect(foldModeAfter('nothing', { count: 2, isFirstLoad: true })).toBe('nothing');
  });
});

describe('when a third request arrives while two are listed', () => {
  it('keeps the list open', () => {
    expect(after('nothing', 2, 3)).toBe('open');
  });
});

describe('when requests are taken back from an open list', () => {
  it('stays open down to none', () => {
    expect(after('open', 2, 0)).toBe('open');
  });
});

describe('when requests are taken back from a closed list', () => {
  it('lists the two that are left', () => {
    expect(after('closed', 2)).toBe('plain');
  });
});

describe('when the Owner closes the list', () => {
  it.each([
    [3, 'closed'],
    [2, 'plain'],
    [0, 'nothing'],
  ] as const)('with %i left shows it %s', (count, mode) => {
    expect(foldModeOnToggle(false, count)).toBe(mode);
  });
});
