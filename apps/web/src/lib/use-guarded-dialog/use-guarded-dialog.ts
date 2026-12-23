import { useState } from 'react';
import { useLeaveGuard } from '@/lib/use-leave-guard/use-leave-guard';

export function useGuardedDialog() {
  const [isOpen, setIsOpen] = useState(false);
  const leaveGuard = useLeaveGuard({ onLeave: close });

  function close() {
    setIsOpen(false);
  }

  function changeOpen(isNextOpen: boolean) {
    if (isNextOpen) {
      setIsOpen(true);
      return;
    }
    leaveGuard.requestLeave();
  }

  return { isOpen, changeOpen, close, leaveGuard };
}
