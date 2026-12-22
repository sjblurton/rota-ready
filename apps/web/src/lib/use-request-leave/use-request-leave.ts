import { useContext } from 'react';
import { LeaveGuardContext } from '@/lib/leave-guard-context/leave-guard-context';

export function useRequestLeave(leave: () => void) {
  const guard = useContext(LeaveGuardContext);
  return guard ? guard.requestLeave : leave;
}
