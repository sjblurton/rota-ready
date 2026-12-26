import { useContext } from 'react';
import { CountHoldsContext } from '@/lib/hold-open/hold-open';
import { LeaveGuardContext } from '@/lib/leave-guard-context/leave-guard-context';

type UseUnsavedChangesRefArguments = { hasChanges: boolean; isSaving: boolean };

export function useUnsavedChangesRef({ hasChanges, isSaving }: UseUnsavedChangesRefArguments) {
  const guard = useContext(LeaveGuardContext);
  const countHolds = useContext(CountHoldsContext);

  return (element: HTMLFormElement | null) => {
    if (!element) {
      return;
    }
    const unregister = guard?.register(() => hasChanges);
    const holdsOpen = isSaving ? countHolds : null;
    holdsOpen?.((holds) => holds + 1);
    return () => {
      unregister?.();
      holdsOpen?.((holds) => holds - 1);
    };
  };
}
