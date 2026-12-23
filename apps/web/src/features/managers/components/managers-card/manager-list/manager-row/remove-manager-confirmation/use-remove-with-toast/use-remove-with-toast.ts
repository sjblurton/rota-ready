import { useTranslation } from 'react-i18next';
import { useRemoveManager } from '@/features/managers/queries/manager-mutations/manager-mutations';
import type { ManagerRef } from '@/features/managers/queries/manager-queries/manager-queries';
import { toastApiError } from '@/lib/api-error-toast/api-error-toast';

export function useRemoveWithToast(managerRef: ManagerRef, { onSuccess }: { onSuccess: () => void }) {
  const { t } = useTranslation();

  function sayNotRemoved(error: Error) {
    toastApiError(t, error);
  }

  return useRemoveManager(managerRef, { onSuccess, onFailed: sayNotRemoved });
}
