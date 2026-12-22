import { createContext } from 'react';

export interface LeaveGuard {
  register: (hasChanges: () => boolean) => () => void;
  requestLeave: () => void;
}

export const LeaveGuardContext = createContext<LeaveGuard | null>(null);
