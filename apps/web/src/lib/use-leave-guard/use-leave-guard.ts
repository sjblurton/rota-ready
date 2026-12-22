import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { askToConfirm } from '@/components/confirm-dialog/confirm-dialog';
import type { LeaveGuard } from '@/lib/leave-guard-context/leave-guard-context';

export function useLeaveGuard({ onLeave }: { onLeave: () => void }): LeaveGuard {
  const { t } = useTranslation();
  const checks = useRef(new Set<() => boolean>());

  function register(hasChanges: () => boolean) {
    checks.current.add(hasChanges);
    return () => {
      checks.current.delete(hasChanges);
    };
  }

  function requestLeave() {
    if ([...checks.current].every((hasChanges) => !hasChanges())) {
      onLeave();
      return;
    }
    askToConfirm({
      actionKey: 'leave-without-saving',
      title: t('leaveGuard.title'),
      consequence: t('leaveGuard.description'),
      confirmLabel: t('leaveGuard.discard'),
      isDestructive: true,
      onConfirm: () => {
        onLeave();
        return Promise.resolve();
      },
    });
  }

  return { register, requestLeave };
}
