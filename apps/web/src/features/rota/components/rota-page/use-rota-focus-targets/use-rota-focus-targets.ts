import { createContext, useContext } from 'react';
import type { ElementReferences } from '@/lib/use-element-references/use-element-references';

export const RotaFocusTargetsContext = createContext<ElementReferences | null>(null);

export function useRotaFocusTargets() {
  const targets = useContext(RotaFocusTargetsContext);
  if (!targets) {
    throw new Error('useRotaFocusTargets needs a RotaFocusTargetsContext');
  }
  return targets;
}
