import { createContext, useContext } from 'react';

type PickedDays = { dates: string[]; isSeveralNow: () => boolean };

export const PickedDaysContext = createContext<PickedDays>({ dates: [], isSeveralNow: () => false });

export function useIsAddingSeveralDays() {
  return useContext(PickedDaysContext).dates.length > 1;
}

export function useIsAddingSeveralDaysNow() {
  return useContext(PickedDaysContext).isSeveralNow;
}

export function usePickedDates(formDate: string) {
  const { dates } = useContext(PickedDaysContext);
  return dates.length > 0 ? dates : [formDate];
}
