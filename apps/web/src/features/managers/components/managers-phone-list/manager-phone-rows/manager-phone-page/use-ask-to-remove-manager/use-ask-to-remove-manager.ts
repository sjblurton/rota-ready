import { apiErrorCode, type Manager } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { askToConfirm } from '@/components/confirm-dialog/confirm-dialog';
import { useRemoveManager } from '@/features/managers/queries/manager-mutations/manager-mutations';
import { hasErrorCode } from '@/lib/api/api';

type UseAskToRemoveManagerArguments = {
  venueId: string;
  manager: Manager;
  onRemoved: () => void;
  focusAfterRemoving: () => HTMLElement | null;
};

function acceptAlreadyRemoved(error: Error) {
  if (!hasErrorCode(error, apiErrorCode.not_found)) {
    throw error;
  }
}

export function useAskToRemoveManager({
  venueId,
  manager,
  onRemoved,
  focusAfterRemoving,
}: UseAskToRemoveManagerArguments) {
  const { t } = useTranslation();
  const remove = useRemoveManager({ venueId, managerId: manager.id }, { onSuccess: onRemoved });

  return function askToRemove() {
    askToConfirm({
      actionKey: `remove-manager:${manager.id}`,
      title: t('managers.remove.title', { email: manager.email }),
      consequence: t('managers.remove.hint'),
      confirmLabel: t('managers.remove.submit'),
      kind: 'destructive',
      onConfirm: () => remove.mutateAsync().catch(acceptAlreadyRemoved),
      focusIfOpenerGone: focusAfterRemoving,
    });
  };
}
