import { useTranslation } from 'react-i18next';
import { ConfirmDialog } from '@/components/confirm-dialog/confirm-dialog';

interface LeaveGuardDialogProps {
  open: boolean;
  onKeepEditing: () => void;
  onDiscard: () => void;
}

export function LeaveGuardDialog({ open, onKeepEditing, onDiscard }: LeaveGuardDialogProps) {
  const { t } = useTranslation();

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={(isOpen) => !isOpen && onKeepEditing()}
      title={t('leaveGuard.title')}
      description={t('leaveGuard.description')}
      cancelLabel={t('leaveGuard.keepEditing')}
      confirmLabel={t('leaveGuard.discard')}
      isDestructive
      onConfirm={onDiscard}
    />
  );
}
