import { createContext, useContext } from 'react';

export const PickedDaysContext = createContext<string[]>([]);

export function useIsAddingSeveralDays() {
  return useContext(PickedDaysContext).length > 1;
}

export function usePickedDates(formDate: string) {
  const picked = useContext(PickedDaysContext);
  return picked.length > 0 ? picked : [formDate];
}
