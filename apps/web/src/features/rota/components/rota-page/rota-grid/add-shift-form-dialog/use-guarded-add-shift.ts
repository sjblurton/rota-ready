import { useLeaveGuard } from '@/lib/use-leave-guard/use-leave-guard';

export function useGuardedAddShift(onOpenChange: (isOpen: boolean) => void) {
  const leaveGuard = useLeaveGuard({ onLeave: close });

  function close() {
    onOpenChange(false);
  }

  function changeOpen(isNextOpen: boolean) {
    if (!isNextOpen) {
      leaveGuard.requestLeave();
      return;
    }
    onOpenChange(true);
  }

  return { changeOpen, close, leaveGuard };
}
