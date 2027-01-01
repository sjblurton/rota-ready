import type { Shift } from '@rota-ready/shared';
import { useState } from 'react';

export function useSeenShifts(shownShifts: Shift[]) {
  const [seenShifts, setSeenShifts] = useState<Shift[]>([]);
  return { seenShifts, seeShownShifts: () => setSeenShifts(shownShifts) };
}
