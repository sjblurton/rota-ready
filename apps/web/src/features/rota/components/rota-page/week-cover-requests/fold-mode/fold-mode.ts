const FOLDED_FROM = 3;

export type FoldMode = 'nothing' | 'plain' | 'closed' | 'open';

interface Shown {
  count: number;
  isFirstLoad: boolean;
}

export function foldModeAfter(mode: FoldMode, { count, isFirstLoad }: Shown): FoldMode {
  if (mode === 'open' || (mode === 'nothing' && isFirstLoad)) {
    return mode;
  }
  if (count >= FOLDED_FROM) {
    return mode === 'plain' ? 'open' : 'closed';
  }
  return count > 0 ? 'plain' : 'nothing';
}

export function foldModeOnToggle(isOpen: boolean, count: number): FoldMode {
  if (isOpen) {
    return 'open';
  }
  return foldModeAfter('closed', { count, isFirstLoad: false });
}
