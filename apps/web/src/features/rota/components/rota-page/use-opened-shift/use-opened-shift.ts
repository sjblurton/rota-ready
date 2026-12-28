import { createContext, useContext } from 'react';

export interface OpenedShift {
  departmentId: string;
  shiftId: string;
}

interface OpenedShiftValue {
  opened: OpenedShift | null;
  setOpened: (opened: OpenedShift | null) => void;
}

export const OpenedShiftContext = createContext<OpenedShiftValue | null>(null);

export function useOpenedShift() {
  const value = useContext(OpenedShiftContext);
  if (!value) {
    throw new Error('useOpenedShift needs an OpenedShiftContext');
  }
  return value;
}
