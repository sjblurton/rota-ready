import { createContext, useContext, useRef } from 'react';

type HoldSwipingOff = (element: HTMLElement | null) => (() => void) | undefined;

export const SwipingOffContext = createContext<HoldSwipingOff | null>(null);

export function useSwipingOffHolds() {
  const holds = useRef(0);

  function holdSwipingOff(element: HTMLElement | null) {
    if (!element) {
      return;
    }
    holds.current += 1;
    return () => {
      holds.current -= 1;
    };
  }

  return { holds, holdSwipingOff };
}

export function useHoldSwipingOff() {
  const holdSwipingOff = useContext(SwipingOffContext);
  if (!holdSwipingOff) {
    throw new Error('useHoldSwipingOff needs a SwipingOffContext');
  }
  return holdSwipingOff;
}
