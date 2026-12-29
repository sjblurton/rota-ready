import { createContext, useContext, type RefObject } from 'react';

export const SheetHeadingContext = createContext<RefObject<HTMLHeadingElement | null> | null>(null);

export function useSheetHeading() {
  return useContext(SheetHeadingContext);
}
