import { createContext, useContext } from 'react';
import type { DraftState } from '@/features/rota/components/rota-page/use-draft-with-ai/use-draft-with-ai';

interface PhoneDraft {
  state: DraftState;
  open: (returnFocusTo: HTMLElement | null) => void;
}

export const PhoneDraftContext = createContext<PhoneDraft | null>(null);

export function usePhoneDraft() {
  const phoneDraft = useContext(PhoneDraftContext);
  if (!phoneDraft) {
    throw new Error('usePhoneDraft needs a PhoneDraftContext');
  }
  return phoneDraft;
}
