import type { Shift } from '@rota-ready/shared';
import { useState } from 'react';

export function useSeenShift(shift: Shift, opening: number) {
  const [held, setHeld] = useState({ opening, shift });
  if (held.opening !== opening) {
    setHeld({ opening, shift });
  }

  function takeTheirs(theirs: Shift) {
    setHeld({ opening, shift: theirs });
  }

  return { seen: held.shift, takeTheirs };
}
