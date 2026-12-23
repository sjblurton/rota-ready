import { createContext, useContext, type RefObject } from 'react';

export const DaySheetHeadingContext = createContext<RefObject<HTMLHeadingElement | null> | null>(null);

export function useDaySheetHeading() {
  return useContext(DaySheetHeadingContext);
}
