import { createContext, useContext, type RefObject } from 'react';
import type { DraftWithAiControls } from '@/features/rota/components/rota-page/use-draft-with-ai/use-draft-with-ai';

interface RotaDraft {
  controls: DraftWithAiControls;
  open: (returnFocusTo: HTMLElement | null) => void;
  panel: RefObject<HTMLDivElement | null>;
  moreButton: RefObject<HTMLButtonElement | null>;
}

export const RotaDraftContext = createContext<RotaDraft | null>(null);

export function useRotaDraft() {
  const rotaDraft = useContext(RotaDraftContext);
  if (!rotaDraft) {
    throw new Error('useRotaDraft needs a RotaDraftContext');
  }
  return rotaDraft;
}
