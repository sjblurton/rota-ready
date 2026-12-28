import { useState } from 'react';
import { foldModeAfter, foldModeOnToggle, type FoldMode } from '../fold-mode/fold-mode';

interface UseFoldModeArguments {
  count: number;
  isFirstLoad: boolean;
}

export function useFoldMode({ count, isFirstLoad }: UseFoldModeArguments) {
  const [mode, setMode] = useState<FoldMode>('nothing');
  const current = foldModeAfter(mode, { count, isFirstLoad });
  if (current !== mode) {
    setMode(current);
  }

  function changeOpen(isOpen: boolean) {
    setMode(foldModeOnToggle(isOpen, count));
  }

  return { mode: current, changeOpen };
}
