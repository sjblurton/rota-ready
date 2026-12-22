import { useRef, useState } from 'react';
import type { LeaveGuard } from '@/lib/leave-guard-context/leave-guard-context';

export function useLeaveGuard({ onLeave }: { onLeave: () => void }) {
  const checks = useRef(new Set<() => boolean>());
  const [isAsking, setIsAsking] = useState(false);

  function register(hasChanges: () => boolean) {
    checks.current.add(hasChanges);
    return () => {
      checks.current.delete(hasChanges);
    };
  }

  function requestLeave() {
    if ([...checks.current].some((hasChanges) => hasChanges())) {
      setIsAsking(true);
      return;
    }
    onLeave();
  }

  function keepEditing() {
    setIsAsking(false);
  }

  function discard() {
    setIsAsking(false);
    onLeave();
  }

  const guard: LeaveGuard = { register, requestLeave };

  return { guard, isAsking, keepEditing, discard };
}
