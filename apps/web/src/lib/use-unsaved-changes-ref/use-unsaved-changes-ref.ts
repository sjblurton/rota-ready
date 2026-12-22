import { useContext } from 'react';
import { LeaveGuardContext } from '@/lib/leave-guard-context/leave-guard-context';

export function useUnsavedChangesRef(hasChanges: boolean) {
  const guard = useContext(LeaveGuardContext);

  return (element: HTMLFormElement | null) => {
    if (!element || !guard) {
      return;
    }
    return guard.register(() => hasChanges);
  };
}
