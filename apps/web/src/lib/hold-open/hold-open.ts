import { createContext, useState, type Dispatch, type SetStateAction } from 'react';

export const IsHeldOpenContext = createContext(false);

export const CountHoldsContext = createContext<Dispatch<SetStateAction<number>> | null>(null);

export function useHoldOpen() {
  const [holds, countHolds] = useState(0);
  return { isHeld: holds > 0, countHolds };
}
